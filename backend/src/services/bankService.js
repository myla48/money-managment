import { ETHIOPIAN_BANKS } from '../constants/ethiopianBanks.js';
import { prisma } from '../models/prisma.js';
import {
  centsToDecimalString,
  decimalToCents,
  parseAmountToCents,
} from '../utils/money.js';
import {
  computeAccountBalanceCents,
  createAccount,
  listAccountsWithBalances,
} from './accountService.js';

function createHttpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

const PRESET_SET = new Set(ETHIOPIAN_BANKS.map((n) => n.toLowerCase()));

export async function listBanksWithAccounts(
  userId,
  { includeArchived = false, search = '' } = {},
) {
  const [banks, accountsOverview] = await Promise.all([
    prisma.bank.findMany({
      where: {
        userId,
        ...(includeArchived ? {} : { isArchived: false }),
      },
      orderBy: [{ isArchived: 'asc' }, { name: 'asc' }],
    }),
    listAccountsWithBalances(userId, { includeArchived }),
  ]);

  const accountsByBank = new Map();
  for (const acc of accountsOverview.accounts) {
    if (!acc.bankId) continue;
    const list = accountsByBank.get(acc.bankId) ?? [];
    list.push(acc);
    accountsByBank.set(acc.bankId, list);
  }

  const trimmedSearch = typeof search === 'string' ? search.trim().toLowerCase() : '';

  const enrichedBanks = banks
    .map((bank) => {
      const bankAccounts = accountsByBank.get(bank.id) ?? [];
      let totalCents = 0;
      let savingsCents = 0;
      let everydayCents = 0;

      for (const acc of bankAccounts) {
        if (acc.isArchived) continue;
        const cents = decimalToCents(acc.balance);
        totalCents += cents;
        if (acc.isSavingsAccount) {
          savingsCents += cents;
        } else {
          everydayCents += cents;
        }
      }

      return {
        ...bank,
        accountCount: bankAccounts.length,
        totalBalance: centsToDecimalString(totalCents),
        everydayBalance: centsToDecimalString(everydayCents),
        savingsBalance: centsToDecimalString(savingsCents),
        accounts: bankAccounts,
      };
    })
    .filter((bank) => {
      if (!trimmedSearch) return true;
      if (bank.name.toLowerCase().includes(trimmedSearch)) return true;
      return bank.accounts.some(
        (acc) =>
          acc.name.toLowerCase().includes(trimmedSearch) ||
          (acc.branchName && acc.branchName.toLowerCase().includes(trimmedSearch)),
      );
    });

  return {
    banks: enrichedBanks,
    summary: {
      bankCount: banks.filter((b) => !b.isArchived).length,
      bankBalance: accountsOverview.bankBalance,
      cashBalance: accountsOverview.cashBalance,
      savingsBalance: accountsOverview.savingsBalance,
      availableBalance: accountsOverview.availableBalance,
      totalMoney: accountsOverview.totalMoney,
    },
  };
}

export async function createBank(userId, { name, isCustom, notes }) {
  const trimmedName = typeof name === 'string' ? name.trim() : '';
  if (!trimmedName || trimmedName.length < 2) {
    throw createHttpError(400, 'Bank name must be at least 2 characters.');
  }

  const existing = await prisma.bank.findFirst({
    where: {
      userId,
      name: { equals: trimmedName, mode: 'insensitive' },
    },
    select: { id: true },
  });
  if (existing) {
    throw createHttpError(409, 'This bank is already in your list.');
  }

  const created = await prisma.bank.create({
    data: {
      userId,
      name: trimmedName,
      isCustom:
        isCustom !== undefined
          ? Boolean(isCustom)
          : !PRESET_SET.has(trimmedName.toLowerCase()),
      notes: typeof notes === 'string' && notes.trim() ? notes.trim() : null,
    },
  });

  return {
    ...created,
    accountCount: 0,
    totalBalance: '0.00',
    everydayBalance: '0.00',
    savingsBalance: '0.00',
    accounts: [],
  };
}

export async function updateBank(userId, bankId, updates) {
  const existing = await prisma.bank.findFirst({
    where: { id: bankId, userId },
  });
  if (!existing) {
    throw createHttpError(404, 'Bank not found.');
  }

  const data = {};

  if (updates.name !== undefined) {
    const trimmedName = typeof updates.name === 'string' ? updates.name.trim() : '';
    if (!trimmedName || trimmedName.length < 2) {
      throw createHttpError(400, 'Bank name must be at least 2 characters.');
    }
    const dup = await prisma.bank.findFirst({
      where: {
        userId,
        name: { equals: trimmedName, mode: 'insensitive' },
        id: { not: bankId },
      },
      select: { id: true },
    });
    if (dup) {
      throw createHttpError(409, 'Another bank with this name already exists.');
    }
    data.name = trimmedName;
    data.isCustom = !PRESET_SET.has(trimmedName.toLowerCase());
  }

  if (updates.notes !== undefined) {
    data.notes =
      typeof updates.notes === 'string' && updates.notes.trim()
        ? updates.notes.trim()
        : null;
  }

  if (updates.isArchived !== undefined) {
    data.isArchived = Boolean(updates.isArchived);
  }

  const updated = await prisma.bank.update({
    where: { id: bankId },
    data,
  });

  const { banks } = await listBanksWithAccounts(userId, { includeArchived: true });
  return banks.find((b) => b.id === updated.id);
}

export async function deleteBank(userId, bankId) {
  const existing = await prisma.bank.findFirst({
    where: { id: bankId, userId },
    select: { id: true },
  });
  if (!existing) {
    throw createHttpError(404, 'Bank not found.');
  }

  const accountCount = await prisma.account.count({
    where: { userId, bankId },
  });

  if (accountCount > 0) {
    throw createHttpError(
      409,
      'Cannot delete a bank that still has accounts. Delete or archive its accounts, or archive the bank instead.',
    );
  }

  await prisma.bank.delete({ where: { id: bankId } });
}

export async function addAccountToBank(userId, bankId, payload) {
  return createAccount(userId, {
    ...payload,
    bankId,
  });
}

function parseDateOrNow(value, fieldName) {
  if (!value) return new Date();
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw createHttpError(400, `${fieldName} must be a valid date.`);
  }
  return parsed;
}

export async function depositToBankAccount(
  userId,
  { bankId, accountId, amount, occurredAt, description, referenceNumber },
) {
  if (!accountId || typeof accountId !== 'string') {
    throw createHttpError(400, 'Destination account is required.');
  }

  const amountCents = parseAmountToCents(amount, {
    allowZero: false,
    fieldName: 'Deposit amount',
  });

  const parsedDate = parseDateOrNow(occurredAt, 'Deposit date');
  const trimmedRef =
    typeof referenceNumber === 'string' && referenceNumber.trim()
      ? referenceNumber.trim()
      : null;
  const trimmedDesc =
    typeof description === 'string' && description.trim()
      ? description.trim()
      : 'Bank deposit';

  const result = await prisma.$transaction(async (tx) => {
    const account = await tx.account.findFirst({
      where: {
        id: accountId,
        userId,
        ...(bankId ? { bankId } : {}),
      },
      include: { bank: { select: { id: true, name: true } } },
    });

    if (!account) {
      throw createHttpError(404, 'Destination bank account not found.');
    }
    if (account.isArchived) {
      throw createHttpError(400, 'Cannot deposit into an archived account.');
    }

    if (trimmedRef) {
      const dupRef = await tx.transaction.findFirst({
        where: { userId, accountId: account.id, referenceNumber: trimmedRef },
        select: { id: true },
      });
      if (dupRef) {
        throw createHttpError(
          409,
          `A transaction with reference "${trimmedRef}" already exists on this account.`,
        );
      }
    }

    const transaction = await tx.transaction.create({
      data: {
        userId,
        accountId: account.id,
        type: 'BANK_DEPOSIT',
        amount: centsToDecimalString(amountCents),
        description: trimmedDesc,
        referenceNumber: trimmedRef,
        occurredAt: parsedDate,
      },
      include: {
        account: {
          select: {
            id: true,
            name: true,
            type: true,
            bank: { select: { id: true, name: true } },
          },
        },
      },
    });

    const newBalanceCents = await computeAccountBalanceCents(
      tx,
      userId,
      account.id,
      account.initialBalance,
    );

    return {
      transaction: {
        ...transaction,
        amount: centsToDecimalString(amountCents),
      },
      newBalance: centsToDecimalString(newBalanceCents),
    };
  });

  return result;
}

export async function withdrawFromBankAccount(
  userId,
  { bankId, accountId, amount, occurredAt, description, categoryId, referenceNumber },
) {
  if (!accountId || typeof accountId !== 'string') {
    throw createHttpError(400, 'Account is required.');
  }

  const amountCents = parseAmountToCents(amount, {
    allowZero: false,
    fieldName: 'Withdrawal amount',
  });

  const parsedDate = parseDateOrNow(occurredAt, 'Withdrawal date');
  const trimmedRef =
    typeof referenceNumber === 'string' && referenceNumber.trim()
      ? referenceNumber.trim()
      : null;
  const trimmedDesc =
    typeof description === 'string' && description.trim()
      ? description.trim()
      : 'Bank withdrawal';

  const result = await prisma.$transaction(async (tx) => {
    const account = await tx.account.findFirst({
      where: {
        id: accountId,
        userId,
        ...(bankId ? { bankId } : {}),
      },
      include: { bank: { select: { id: true, name: true } } },
    });

    if (!account) {
      throw createHttpError(404, 'Bank account not found.');
    }
    if (account.isArchived) {
      throw createHttpError(400, 'Cannot withdraw from an archived account.');
    }

    if (trimmedRef) {
      const dupRef = await tx.transaction.findFirst({
        where: { userId, accountId: account.id, referenceNumber: trimmedRef },
        select: { id: true },
      });
      if (dupRef) {
        throw createHttpError(
          409,
          `A transaction with reference "${trimmedRef}" already exists on this account.`,
        );
      }
    }

    const currentBalanceCents = await computeAccountBalanceCents(
      tx,
      userId,
      account.id,
      account.initialBalance,
    );

    if (!account.allowOverdraft && amountCents > currentBalanceCents) {
      throw createHttpError(
        400,
        `Insufficient balance in ${account.name}. Available: ${centsToDecimalString(currentBalanceCents)} ETB.`,
      );
    }

    let txType = 'BANK_WITHDRAWAL';
    let resolvedCategoryId = null;

    if (categoryId) {
      const category = await tx.category.findFirst({
        where: { id: categoryId, userId },
        select: { id: true, type: true },
      });
      if (!category) {
        throw createHttpError(404, 'Category not found.');
      }
      if (category.type !== 'EXPENSE') {
        throw createHttpError(400, 'Withdrawal category must be an EXPENSE category.');
      }
      txType = 'EXPENSE';
      resolvedCategoryId = category.id;
    }

    const transaction = await tx.transaction.create({
      data: {
        userId,
        accountId: account.id,
        categoryId: resolvedCategoryId,
        type: txType,
        amount: centsToDecimalString(amountCents),
        description: trimmedDesc,
        referenceNumber: trimmedRef,
        occurredAt: parsedDate,
      },
      include: {
        account: {
          select: {
            id: true,
            name: true,
            type: true,
            bank: { select: { id: true, name: true } },
          },
        },
        category: { select: { id: true, name: true, type: true } },
      },
    });

    const newBalanceCents = currentBalanceCents - amountCents;

    return {
      transaction: {
        ...transaction,
        amount: centsToDecimalString(amountCents),
      },
      newBalance: centsToDecimalString(newBalanceCents),
    };
  });

  return result;
}

export async function transferBetweenAccounts(
  userId,
  { fromAccountId, toAccountId, amount, occurredAt, description, referenceNumber },
) {
  if (!fromAccountId || !toAccountId) {
    throw createHttpError(
      400,
      'Source and destination accounts are required.',
    );
  }
  if (fromAccountId === toAccountId) {
    throw createHttpError(
      400,
      'Source and destination accounts must be different.',
    );
  }

  const amountCents = parseAmountToCents(amount, {
    allowZero: false,
    fieldName: 'Transfer amount',
  });

  const parsedDate = parseDateOrNow(occurredAt, 'Transfer date');
  const trimmedRef =
    typeof referenceNumber === 'string' && referenceNumber.trim()
      ? referenceNumber.trim()
      : null;

  const result = await prisma.$transaction(async (tx) => {
    const [source, dest] = await Promise.all([
      tx.account.findFirst({
        where: { id: fromAccountId, userId },
        include: { bank: { select: { id: true, name: true } } },
      }),
      tx.account.findFirst({
        where: { id: toAccountId, userId },
        include: { bank: { select: { id: true, name: true } } },
      }),
    ]);

    if (!source) {
      throw createHttpError(404, 'Source account not found.');
    }
    if (!dest) {
      throw createHttpError(404, 'Destination account not found.');
    }
    if (source.isArchived || dest.isArchived) {
      throw createHttpError(400, 'Cannot transfer involving an archived account.');
    }

    if (trimmedRef) {
      const dupRef = await tx.transaction.findFirst({
        where: { userId, accountId: source.id, referenceNumber: trimmedRef },
        select: { id: true },
      });
      if (dupRef) {
        throw createHttpError(
          409,
          `A transaction with reference "${trimmedRef}" already exists on this account.`,
        );
      }
    }

    const sourceBalanceCents = await computeAccountBalanceCents(
      tx,
      userId,
      source.id,
      source.initialBalance,
    );

    if (!source.allowOverdraft && amountCents > sourceBalanceCents) {
      throw createHttpError(
        400,
        `Insufficient balance in ${source.name}. Available: ${centsToDecimalString(sourceBalanceCents)} ETB.`,
      );
    }

    const destBalanceCents = await computeAccountBalanceCents(
      tx,
      userId,
      dest.id,
      dest.initialBalance,
    );

    const defaultDesc = `Transfer from ${source.name} to ${dest.name}`;
    const transaction = await tx.transaction.create({
      data: {
        userId,
        accountId: source.id,
        transferAccountId: dest.id,
        type: 'TRANSFER',
        amount: centsToDecimalString(amountCents),
        description:
          typeof description === 'string' && description.trim()
            ? description.trim()
            : defaultDesc,
        referenceNumber: trimmedRef,
        occurredAt: parsedDate,
      },
      include: {
        account: {
          select: {
            id: true,
            name: true,
            type: true,
            bank: { select: { id: true, name: true } },
          },
        },
        transferAccount: {
          select: {
            id: true,
            name: true,
            type: true,
            bank: { select: { id: true, name: true } },
          },
        },
      },
    });

    return {
      transaction: {
        ...transaction,
        amount: centsToDecimalString(amountCents),
      },
      fromBalance: centsToDecimalString(sourceBalanceCents - amountCents),
      toBalance: centsToDecimalString(destBalanceCents + amountCents),
    };
  });

  return result;
}
