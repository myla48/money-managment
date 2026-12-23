import { prisma } from '../models/prisma.js';
import {
  centsToDecimalString,
  decimalToCents,
  parseAmountToCents,
} from '../utils/money.js';

const VALID_ACCOUNT_TYPES = new Set([
  'CASH',
  'BANK',
  'MOBILE_MONEY',
  'SAVINGS',
  'OTHER',
]);

function createHttpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

/**
 * Computes each account's current balance consistently from:
 * initialBalance + INCOME + TRANSFER(in) + SAVINGS_WITHDRAWAL - EXPENSE - TRANSFER(out) - SAVINGS_DEPOSIT
 */
export async function listAccountsWithBalances(userId, { includeArchived = false } = {}) {
  const accounts = await prisma.account.findMany({
    where: {
      userId,
      ...(includeArchived ? {} : { isArchived: false }),
    },
    orderBy: [{ isArchived: 'asc' }, { createdAt: 'asc' }],
  });

  if (accounts.length === 0) {
    return {
      accounts: [],
      availableBalance: '0.00',
      savingsBalance: '0.00',
      totalMoney: '0.00',
      totalBalance: '0.00',
    };
  }

  const accountIds = accounts.map((a) => a.id);

  const [outgoingGroups, incomingTransferGroups] = await Promise.all([
    prisma.transaction.groupBy({
      by: ['accountId', 'type'],
      where: {
        userId,
        accountId: { in: accountIds },
      },
      _sum: { amount: true },
    }),
    prisma.transaction.groupBy({
      by: ['transferAccountId'],
      where: {
        userId,
        type: 'TRANSFER',
        transferAccountId: { in: accountIds },
      },
      _sum: { amount: true },
    }),
  ]);

  const deltaByAccountId = new Map();
  for (const id of accountIds) {
    deltaByAccountId.set(id, 0);
  }

  for (const group of outgoingGroups) {
    const amountCents = decimalToCents(group._sum.amount);
    const current = deltaByAccountId.get(group.accountId) ?? 0;

    if (
      group.type === 'INCOME' ||
      group.type === 'SAVINGS_WITHDRAWAL' ||
      group.type === 'LOAN_REPAYMENT_RECEIVED' ||
      group.type === 'LOAN_BORROWED'
    ) {
      deltaByAccountId.set(group.accountId, current + amountCents);
    } else if (
      group.type === 'EXPENSE' ||
      group.type === 'TRANSFER' ||
      group.type === 'SAVINGS_DEPOSIT' ||
      group.type === 'LOAN_GIVEN' ||
      group.type === 'DEBT_REPAYMENT_PAID'
    ) {
      deltaByAccountId.set(group.accountId, current - amountCents);
    }
  }

  for (const group of incomingTransferGroups) {
    if (!group.transferAccountId) continue;
    const amountCents = decimalToCents(group._sum.amount);
    const current = deltaByAccountId.get(group.transferAccountId) ?? 0;
    deltaByAccountId.set(group.transferAccountId, current + amountCents);
  }

  let availableActiveCents = 0;
  let savingsActiveCents = 0;

  const enriched = accounts.map((account) => {
    const initialCents = decimalToCents(account.initialBalance);
    const deltaCents = deltaByAccountId.get(account.id) ?? 0;
    const balanceCents = initialCents + deltaCents;

    if (!account.isArchived) {
      if (account.type === 'SAVINGS') {
        savingsActiveCents += balanceCents;
      } else {
        availableActiveCents += balanceCents;
      }
    }

    return {
      ...account,
      isSavingsAccount: account.type === 'SAVINGS',
      initialBalance: centsToDecimalString(initialCents),
      balance: centsToDecimalString(balanceCents),
    };
  });

  const totalActiveCents = availableActiveCents + savingsActiveCents;

  return {
    accounts: enriched,
    availableBalance: centsToDecimalString(availableActiveCents),
    savingsBalance: centsToDecimalString(savingsActiveCents),
    totalMoney: centsToDecimalString(totalActiveCents),
    totalBalance: centsToDecimalString(totalActiveCents),
  };
}

export async function createAccount(userId, { name, type = 'CASH', initialBalance = '0' }) {
  const trimmedName = typeof name === 'string' ? name.trim() : '';
  if (!trimmedName || trimmedName.length < 2) {
    throw createHttpError(400, 'Account name must be at least 2 characters.');
  }

  if (!VALID_ACCOUNT_TYPES.has(type)) {
    throw createHttpError(400, 'Invalid account type.');
  }

  const initialCents = parseAmountToCents(initialBalance, {
    allowZero: true,
    fieldName: 'Initial balance',
  });

  const existing = await prisma.account.findUnique({
    where: { userId_name: { userId, name: trimmedName } },
    select: { id: true },
  });
  if (existing) {
    throw createHttpError(409, 'An account with this name already exists.');
  }

  const created = await prisma.account.create({
    data: {
      userId,
      name: trimmedName,
      type,
      initialBalance: centsToDecimalString(initialCents),
      currency: 'ETB',
    },
  });

  return {
    ...created,
    initialBalance: centsToDecimalString(initialCents),
    balance: centsToDecimalString(initialCents),
  };
}

export async function updateAccount(userId, accountId, updates) {
  const existing = await prisma.account.findFirst({
    where: { id: accountId, userId },
  });
  if (!existing) {
    throw createHttpError(404, 'Account not found.');
  }

  const data = {};

  if (updates.name !== undefined) {
    const trimmedName = typeof updates.name === 'string' ? updates.name.trim() : '';
    if (!trimmedName || trimmedName.length < 2) {
      throw createHttpError(400, 'Account name must be at least 2 characters.');
    }
    if (trimmedName !== existing.name) {
      const dup = await prisma.account.findUnique({
        where: { userId_name: { userId, name: trimmedName } },
        select: { id: true },
      });
      if (dup) {
        throw createHttpError(409, 'An account with this name already exists.');
      }
    }
    data.name = trimmedName;
  }

  if (updates.type !== undefined) {
    if (!VALID_ACCOUNT_TYPES.has(updates.type)) {
      throw createHttpError(400, 'Invalid account type.');
    }
    data.type = updates.type;
  }

  if (updates.isArchived !== undefined) {
    data.isArchived = Boolean(updates.isArchived);
  }

  const updated = await prisma.account.update({
    where: { id: accountId },
    data,
  });

  const { accounts } = await listAccountsWithBalances(userId, { includeArchived: true });
  return accounts.find((a) => a.id === updated.id);
}

export async function deleteAccount(userId, accountId) {
  const existing = await prisma.account.findFirst({
    where: { id: accountId, userId },
    select: { id: true },
  });
  if (!existing) {
    throw createHttpError(404, 'Account not found.');
  }

  const txCount = await prisma.transaction.count({
    where: {
      userId,
      OR: [{ accountId }, { transferAccountId: accountId }],
    },
  });

  if (txCount > 0) {
    throw createHttpError(
      409,
      'Cannot delete an account with existing transactions. Archive it instead.',
    );
  }

  await prisma.account.delete({ where: { id: accountId } });
}

export async function setupInitialAccounts(userId, items) {
  if (!Array.isArray(items) || items.length === 0) {
    throw createHttpError(400, 'Please add at least one account to set up.');
  }

  const seenNames = new Set();
  const prepared = items.map((item, idx) => {
    const trimmedName = typeof item?.name === 'string' ? item.name.trim() : '';
    if (!trimmedName || trimmedName.length < 2) {
      throw createHttpError(
        400,
        `Account #${idx + 1} name must be at least 2 characters.`,
      );
    }

    const lower = trimmedName.toLowerCase();
    if (seenNames.has(lower)) {
      throw createHttpError(
        400,
        `Duplicate account name "${trimmedName}" in setup list.`,
      );
    }
    seenNames.add(lower);

    const type = item?.type || 'CASH';
    if (!VALID_ACCOUNT_TYPES.has(type)) {
      throw createHttpError(400, `Invalid account type for "${trimmedName}".`);
    }

    const initialCents = parseAmountToCents(item?.initialBalance ?? '0', {
      allowZero: true,
      fieldName: `${trimmedName} opening balance`,
    });

    return {
      userId,
      name: trimmedName,
      type,
      initialBalance: centsToDecimalString(initialCents),
      currency: 'ETB',
    };
  });

  const existingAccounts = await prisma.account.findMany({
    where: {
      userId,
      name: { in: prepared.map((p) => p.name) },
    },
    select: { name: true },
  });

  if (existingAccounts.length > 0) {
    throw createHttpError(
      409,
      `Account "${existingAccounts[0].name}" already exists.`,
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.account.createMany({ data: prepared });
  });

  return listAccountsWithBalances(userId);
}
