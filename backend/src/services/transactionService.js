import { prisma } from '../models/prisma.js';
import {
  centsToDecimalString,
  decimalToCents,
  parseAmountToCents,
} from '../utils/money.js';
import { computeAccountBalanceCents } from './accountService.js';

const PHASE4_TRANSACTION_TYPES = new Set(['INCOME', 'EXPENSE', 'TRANSFER']);
const ALL_TRANSACTION_TYPES = new Set([
  'INCOME',
  'EXPENSE',
  'TRANSFER',
  'SAVINGS_DEPOSIT',
  'SAVINGS_WITHDRAWAL',
  'LOAN_GIVEN',
  'LOAN_REPAYMENT_RECEIVED',
  'LOAN_BORROWED',
  'DEBT_REPAYMENT_PAID',
  'BANK_DEPOSIT',
  'BANK_WITHDRAWAL',
]);

function createHttpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function parseOptionalDate(value, fieldName) {
  if (!value) return undefined;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw createHttpError(400, `${fieldName} must be a valid date.`);
  }
  return parsed;
}

function serializeTransaction(tx) {
  return {
    ...tx,
    amount: centsToDecimalString(decimalToCents(tx.amount)),
  };
}

const TX_INCLUDE = {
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
  category: { select: { id: true, name: true, type: true, color: true } },
};

export async function listTransactions(userId, filters = {}) {
  const {
    type,
    accountId,
    categoryId,
    from,
    to,
    search,
    limit = 50,
    offset = 0,
  } = filters;

  if (type && !ALL_TRANSACTION_TYPES.has(type)) {
    throw createHttpError(400, 'Invalid transaction type filter.');
  }

  const fromDate = parseOptionalDate(from, 'Start date');
  const toDate = parseOptionalDate(to, 'End date');

  const where = {
    userId,
    ...(type ? { type } : {}),
    ...(categoryId ? { categoryId } : {}),
    ...(accountId
      ? {
          OR: [{ accountId }, { transferAccountId: accountId }],
        }
      : {}),
    ...(fromDate || toDate
      ? {
          occurredAt: {
            ...(fromDate ? { gte: fromDate } : {}),
            ...(toDate ? { lte: toDate } : {}),
          },
        }
      : {}),
    ...(search && typeof search === 'string' && search.trim()
      ? {
          OR: [
            {
              description: {
                contains: search.trim(),
                mode: 'insensitive',
              },
            },
            {
              referenceNumber: {
                contains: search.trim(),
                mode: 'insensitive',
              },
            },
          ],
        }
      : {}),
  };

  const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 200);
  const safeOffset = Math.max(Number(offset) || 0, 0);

  const [rows, totalCount, summaryGroups] = await Promise.all([
    prisma.transaction.findMany({
      where,
      include: TX_INCLUDE,
      orderBy: [{ occurredAt: 'desc' }, { createdAt: 'desc' }],
      take: safeLimit,
      skip: safeOffset,
    }),
    prisma.transaction.count({ where }),
    prisma.transaction.groupBy({
      by: ['type'],
      where: {
        ...where,
        type: { in: ['INCOME', 'EXPENSE'] },
      },
      _sum: { amount: true },
    }),
  ]);

  let incomeCents = 0;
  let expenseCents = 0;

  for (const group of summaryGroups) {
    if (group.type === 'INCOME') {
      incomeCents += decimalToCents(group._sum.amount);
    } else if (group.type === 'EXPENSE') {
      expenseCents += decimalToCents(group._sum.amount);
    }
  }

  return {
    transactions: rows.map(serializeTransaction),
    totalCount,
    summary: {
      totalIncome: centsToDecimalString(incomeCents),
      totalExpense: centsToDecimalString(expenseCents),
      netCashFlow: centsToDecimalString(incomeCents - expenseCents),
    },
  };
}

export async function createTransaction(userId, payload) {
  const {
    type,
    amount,
    accountId,
    transferAccountId,
    categoryId,
    description,
    referenceNumber,
    occurredAt,
  } = payload ?? {};

  if (!PHASE4_TRANSACTION_TYPES.has(type)) {
    throw createHttpError(
      400,
      'Transaction type must be INCOME, EXPENSE, or TRANSFER.',
    );
  }

  const amountCents = parseAmountToCents(amount, {
    allowZero: false,
    fieldName: 'Amount',
  });

  if (!accountId || typeof accountId !== 'string') {
    throw createHttpError(400, 'Account is required.');
  }

  const parsedDate = occurredAt
    ? parseOptionalDate(occurredAt, 'Transaction date')
    : new Date();

  const trimmedDescription =
    typeof description === 'string' && description.trim()
      ? description.trim()
      : null;

  const trimmedRef =
    typeof referenceNumber === 'string' && referenceNumber.trim()
      ? referenceNumber.trim()
      : null;

  const created = await prisma.$transaction(async (tx) => {
    const sourceAccount = await tx.account.findFirst({
      where: { id: accountId, userId },
      select: {
        id: true,
        name: true,
        isArchived: true,
        initialBalance: true,
        allowOverdraft: true,
      },
    });

    if (!sourceAccount) {
      throw createHttpError(404, 'Account not found.');
    }
    if (sourceAccount.isArchived) {
      throw createHttpError(
        400,
        'Cannot record transactions on an archived account.',
      );
    }

    if (trimmedRef) {
      const dupRef = await tx.transaction.findFirst({
        where: { userId, accountId: sourceAccount.id, referenceNumber: trimmedRef },
        select: { id: true },
      });
      if (dupRef) {
        throw createHttpError(
          409,
          `A transaction with reference "${trimmedRef}" already exists on this account.`,
        );
      }
    }

    let resolvedCategoryId = null;
    let resolvedTransferAccountId = null;

    if (type === 'TRANSFER') {
      if (!transferAccountId || typeof transferAccountId !== 'string') {
        throw createHttpError(400, 'Destination account is required for transfers.');
      }
      if (transferAccountId === accountId) {
        throw createHttpError(
          400,
          'Source and destination accounts must be different.',
        );
      }

      const destAccount = await tx.account.findFirst({
        where: { id: transferAccountId, userId },
        select: { id: true, isArchived: true },
      });
      if (!destAccount) {
        throw createHttpError(404, 'Destination account not found.');
      }
      if (destAccount.isArchived) {
        throw createHttpError(400, 'Cannot transfer to an archived account.');
      }

      if (!sourceAccount.allowOverdraft) {
        const balanceCents = await computeAccountBalanceCents(
          tx,
          userId,
          sourceAccount.id,
          sourceAccount.initialBalance,
        );
        if (amountCents > balanceCents) {
          throw createHttpError(
            400,
            `Insufficient balance in ${sourceAccount.name}. Available: ${centsToDecimalString(balanceCents)} ETB.`,
          );
        }
      }

      resolvedTransferAccountId = destAccount.id;
    } else {
      if (!categoryId || typeof categoryId !== 'string') {
        throw createHttpError(
          400,
          'Category is required for income and expense entries.',
        );
      }

      const category = await tx.category.findFirst({
        where: { id: categoryId, userId },
        select: { id: true, type: true },
      });

      if (!category) {
        throw createHttpError(404, 'Category not found.');
      }
      if (category.type !== type) {
        throw createHttpError(
          400,
          `Selected category must be of type ${type}.`,
        );
      }

      resolvedCategoryId = category.id;
    }

    return tx.transaction.create({
      data: {
        userId,
        accountId: sourceAccount.id,
        transferAccountId: resolvedTransferAccountId,
        categoryId: resolvedCategoryId,
        type,
        amount: centsToDecimalString(amountCents),
        description: trimmedDescription,
        referenceNumber: trimmedRef,
        occurredAt: parsedDate,
      },
      include: TX_INCLUDE,
    });
  });

  return serializeTransaction(created);
}

export async function deleteTransaction(userId, transactionId) {
  const existing = await prisma.transaction.findFirst({
    where: { id: transactionId, userId },
    select: { id: true, type: true },
  });

  if (!existing) {
    throw createHttpError(404, 'Transaction not found.');
  }

  if (
    existing.type === 'SAVINGS_DEPOSIT' ||
    existing.type === 'SAVINGS_WITHDRAWAL'
  ) {
    throw createHttpError(
      409,
      'Savings transactions must be managed from the Savings page.',
    );
  }

  if (
    existing.type === 'LOAN_GIVEN' ||
    existing.type === 'LOAN_REPAYMENT_RECEIVED' ||
    existing.type === 'LOAN_BORROWED' ||
    existing.type === 'DEBT_REPAYMENT_PAID'
  ) {
    throw createHttpError(
      409,
      'Loan and debt transactions must be managed from the Loans & Debts page.',
    );
  }

  await prisma.transaction.delete({ where: { id: transactionId } });
}
