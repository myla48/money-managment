import { prisma } from '../models/prisma.js';
import {
  centsToDecimalString,
  decimalToCents,
  parseAmountToCents,
} from '../utils/money.js';

export const VALID_ACCOUNT_TYPES = new Set([
  'CASH',
  'BANK',
  'MOBILE_MONEY',
  'SAVINGS',
  'OTHER',
]);

export const VALID_BANK_ACCOUNT_TYPES = new Set([
  'SAVINGS',
  'CURRENT',
  'CHECKING',
  'FIXED_DEPOSIT',
  'OTHER',
]);

const INFLOW_TYPES = new Set([
  'INCOME',
  'BANK_DEPOSIT',
  'SAVINGS_WITHDRAWAL',
  'LOAN_REPAYMENT_RECEIVED',
  'LOAN_BORROWED',
]);

const OUTFLOW_TYPES = new Set([
  'EXPENSE',
  'BANK_WITHDRAWAL',
  'TRANSFER',
  'SAVINGS_DEPOSIT',
  'LOAN_GIVEN',
  'DEBT_REPAYMENT_PAID',
]);

function createHttpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

/**
 * Stores only masked last 4 digits so full account numbers are never stored in plaintext.
 */
export function maskAccountNumber(raw) {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.replace(/[^a-zA-Z0-9]/g, '');
  if (!cleaned) return null;
  if (cleaned.length <= 4) {
    return '*'.repeat(cleaned.length);
  }
  return `****${cleaned.slice(-4)}`;
}

export function isSavingsAccountRecord(account) {
  return (
    account.type === 'SAVINGS' ||
    account.bankAccountType === 'SAVINGS' ||
    account.bankAccountType === 'FIXED_DEPOSIT'
  );
}

/**
 * Computes a single account's exact balance in integer santim (cents)
 * using the provided Prisma client or active transaction client.
 */
export async function computeAccountBalanceCents(db, userId, accountId, initialBalance) {
  const [outgoingGroups, incomingTransferAgg] = await Promise.all([
    db.transaction.groupBy({
      by: ['type'],
      where: { userId, accountId },
      _sum: { amount: true },
    }),
    db.transaction.aggregate({
      where: {
        userId,
        type: 'TRANSFER',
        transferAccountId: accountId,
      },
      _sum: { amount: true },
    }),
  ]);

  let balanceCents = decimalToCents(initialBalance);

  for (const group of outgoingGroups) {
    const amountCents = decimalToCents(group._sum.amount);
    if (INFLOW_TYPES.has(group.type)) {
      balanceCents += amountCents;
    } else if (OUTFLOW_TYPES.has(group.type)) {
      balanceCents -= amountCents;
    }
  }

  balanceCents += decimalToCents(incomingTransferAgg._sum.amount);
  return balanceCents;
}

/**
 * Computes each account's current balance consistently from:
 * initialBalance + INCOME + BANK_DEPOSIT + TRANSFER(in) + SAVINGS_WITHDRAWAL + LOAN_REPAYMENT_RECEIVED + LOAN_BORROWED
 *                - EXPENSE - BANK_WITHDRAWAL - TRANSFER(out) - SAVINGS_DEPOSIT - LOAN_GIVEN - DEBT_REPAYMENT_PAID
 */
export async function listAccountsWithBalances(
  userId,
  { includeArchived = false } = {},
) {
  const accounts = await prisma.account.findMany({
    where: {
      userId,
      ...(includeArchived ? {} : { isArchived: false }),
    },
    include: {
      bank: {
        select: { id: true, name: true, isCustom: true, isArchived: true },
      },
    },
    orderBy: [{ isArchived: 'asc' }, { createdAt: 'asc' }],
  });

  if (accounts.length === 0) {
    return {
      accounts: [],
      availableBalance: '0.00',
      savingsBalance: '0.00',
      bankBalance: '0.00',
      cashBalance: '0.00',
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

    if (INFLOW_TYPES.has(group.type)) {
      deltaByAccountId.set(group.accountId, current + amountCents);
    } else if (OUTFLOW_TYPES.has(group.type)) {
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
  let bankActiveCents = 0;
  let cashActiveCents = 0;

  const enriched = accounts.map((account) => {
    const initialCents = decimalToCents(account.initialBalance);
    const deltaCents = deltaByAccountId.get(account.id) ?? 0;
    const balanceCents = initialCents + deltaCents;
    const isSavings = isSavingsAccountRecord(account);

    if (!account.isArchived) {
      if (isSavings) {
        savingsActiveCents += balanceCents;
      } else {
        availableActiveCents += balanceCents;
      }

      if (account.bankId || account.type === 'BANK') {
        bankActiveCents += balanceCents;
      }

      if (account.type === 'CASH') {
        cashActiveCents += balanceCents;
      }
    }

    return {
      ...account,
      isSavingsAccount: isSavings,
      initialBalance: centsToDecimalString(initialCents),
      balance: centsToDecimalString(balanceCents),
    };
  });

  const totalActiveCents = availableActiveCents + savingsActiveCents;

  return {
    accounts: enriched,
    availableBalance: centsToDecimalString(availableActiveCents),
    savingsBalance: centsToDecimalString(savingsActiveCents),
    bankBalance: centsToDecimalString(bankActiveCents),
    cashBalance: centsToDecimalString(cashActiveCents),
    totalMoney: centsToDecimalString(totalActiveCents),
    totalBalance: centsToDecimalString(totalActiveCents),
  };
}

export async function ensureUniqueAccountName(
  db,
  userId,
  name,
  bankId = null,
  excludeId = null,
) {
  const existing = await db.account.findFirst({
    where: {
      userId,
      bankId: bankId ?? null,
      name: { equals: name, mode: 'insensitive' },
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
    select: { id: true },
  });

  if (existing) {
    throw createHttpError(
      409,
      bankId
        ? 'An account with this name already exists in this bank.'
        : 'An account with this name already exists.',
    );
  }
}

export async function createAccount(
  userId,
  {
    name,
    type = 'CASH',
    initialBalance = '0',
    currency = 'ETB',
    bankId = null,
    bankAccountType = null,
    accountNumber = null,
    branchName = null,
    description = null,
    allowOverdraft = false,
  },
) {
  const trimmedName = typeof name === 'string' ? name.trim() : '';
  if (!trimmedName || trimmedName.length < 2) {
    throw createHttpError(400, 'Account name must be at least 2 characters.');
  }

  let resolvedBankId = null;
  let resolvedBankAccountType = null;
  let resolvedType = type;

  if (bankId) {
    const bank = await prisma.bank.findFirst({
      where: { id: bankId, userId },
      select: { id: true, isArchived: true },
    });
    if (!bank) {
      throw createHttpError(404, 'Bank not found.');
    }
    if (bank.isArchived) {
      throw createHttpError(400, 'Cannot add an account to an archived bank.');
    }
    resolvedBankId = bank.id;

    const requestedBankType = bankAccountType || (type === 'SAVINGS' ? 'SAVINGS' : 'CURRENT');
    if (!VALID_BANK_ACCOUNT_TYPES.has(requestedBankType)) {
      throw createHttpError(400, 'Invalid bank account type.');
    }
    resolvedBankAccountType = requestedBankType;
    resolvedType =
      requestedBankType === 'SAVINGS' || requestedBankType === 'FIXED_DEPOSIT'
        ? 'SAVINGS'
        : 'BANK';
  } else if (!VALID_ACCOUNT_TYPES.has(resolvedType)) {
    throw createHttpError(400, 'Invalid account type.');
  }

  const initialCents = parseAmountToCents(initialBalance, {
    allowZero: true,
    fieldName: 'Initial balance',
  });

  await ensureUniqueAccountName(prisma, userId, trimmedName, resolvedBankId);

  const normalizedCurrency =
    typeof currency === 'string' && currency.trim()
      ? currency.trim().toUpperCase().slice(0, 6)
      : 'ETB';

  const created = await prisma.account.create({
    data: {
      userId,
      bankId: resolvedBankId,
      name: trimmedName,
      type: resolvedType,
      bankAccountType: resolvedBankAccountType,
      accountNumberMasked: maskAccountNumber(accountNumber),
      branchName:
        typeof branchName === 'string' && branchName.trim()
          ? branchName.trim()
          : null,
      description:
        typeof description === 'string' && description.trim()
          ? description.trim()
          : null,
      allowOverdraft: Boolean(allowOverdraft),
      initialBalance: centsToDecimalString(initialCents),
      currency: normalizedCurrency,
    },
    include: {
      bank: {
        select: { id: true, name: true, isCustom: true, isArchived: true },
      },
    },
  });

  return {
    ...created,
    isSavingsAccount: isSavingsAccountRecord(created),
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
  const nextBankId =
    updates.bankId !== undefined ? updates.bankId || null : existing.bankId;

  if (updates.bankId !== undefined && nextBankId) {
    const bank = await prisma.bank.findFirst({
      where: { id: nextBankId, userId },
      select: { id: true, isArchived: true },
    });
    if (!bank) {
      throw createHttpError(404, 'Bank not found.');
    }
    data.bankId = bank.id;
  } else if (updates.bankId === null || updates.bankId === '') {
    data.bankId = null;
  }

  if (updates.name !== undefined) {
    const trimmedName = typeof updates.name === 'string' ? updates.name.trim() : '';
    if (!trimmedName || trimmedName.length < 2) {
      throw createHttpError(400, 'Account name must be at least 2 characters.');
    }
    await ensureUniqueAccountName(prisma, userId, trimmedName, nextBankId, accountId);
    data.name = trimmedName;
  }

  if (updates.bankAccountType !== undefined && updates.bankAccountType !== null) {
    if (!VALID_BANK_ACCOUNT_TYPES.has(updates.bankAccountType)) {
      throw createHttpError(400, 'Invalid bank account type.');
    }
    data.bankAccountType = updates.bankAccountType;
    if (nextBankId) {
      data.type =
        updates.bankAccountType === 'SAVINGS' ||
        updates.bankAccountType === 'FIXED_DEPOSIT'
          ? 'SAVINGS'
          : 'BANK';
    }
  } else if (updates.type !== undefined) {
    if (!VALID_ACCOUNT_TYPES.has(updates.type)) {
      throw createHttpError(400, 'Invalid account type.');
    }
    data.type = updates.type;
  }

  if (updates.accountNumber !== undefined) {
    data.accountNumberMasked =
      typeof updates.accountNumber === 'string' && updates.accountNumber.trim()
        ? maskAccountNumber(updates.accountNumber)
        : null;
  }

  if (updates.branchName !== undefined) {
    data.branchName =
      typeof updates.branchName === 'string' && updates.branchName.trim()
        ? updates.branchName.trim()
        : null;
  }

  if (updates.description !== undefined) {
    data.description =
      typeof updates.description === 'string' && updates.description.trim()
        ? updates.description.trim()
        : null;
  }

  if (updates.allowOverdraft !== undefined) {
    data.allowOverdraft = Boolean(updates.allowOverdraft);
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
      bankId: null,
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
