import { env } from '../config/env.js';
import { prisma } from '../models/prisma.js';
import {
  centsToDecimalString,
  decimalToCents,
  parseAmountToCents,
} from '../utils/money.js';

const VALID_DIRECTIONS = new Set(['LENT', 'BORROWED']);
const ADDIS_OFFSET_MS = 3 * 60 * 60 * 1000;

function createHttpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

export function getAddisTodayStart(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: env.appTimezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  const year = Number(parts.find((p) => p.type === 'year')?.value);
  const month = Number(parts.find((p) => p.type === 'month')?.value);
  const day = Number(parts.find((p) => p.type === 'day')?.value);
  return new Date(Date.UTC(year, month - 1, day, 0, 0, 0) - ADDIS_OFFSET_MS);
}

export function computeLoanStatus(loan, todayStart = getAddisTodayStart()) {
  const principalCents = decimalToCents(loan.principalAmount);
  const repaidCents = decimalToCents(loan.repaidAmount);

  if (repaidCents >= principalCents) return 'REPAID';
  if (loan.dueDate && new Date(loan.dueDate) < todayStart) return 'OVERDUE';
  if (repaidCents > 0) return 'PARTIALLY_REPAID';
  return 'PENDING';
}

function serializeLoan(loan, todayStart = getAddisTodayStart()) {
  const principalCents = decimalToCents(loan.principalAmount);
  const repaidCents = decimalToCents(loan.repaidAmount);
  const remainingCents = Math.max(principalCents - repaidCents, 0);
  const status = computeLoanStatus(loan, todayStart);

  return {
    ...loan,
    principalAmount: centsToDecimalString(principalCents),
    repaidAmount: centsToDecimalString(repaidCents),
    remainingAmount: centsToDecimalString(remainingCents),
    status,
    repayments: (loan.repayments ?? []).map((r) => ({
      ...r,
      amount: centsToDecimalString(decimalToCents(r.amount)),
    })),
  };
}

export async function listLoans(userId, { direction } = {}) {
  if (direction && !VALID_DIRECTIONS.has(direction)) {
    throw createHttpError(400, 'Loan direction must be LENT or BORROWED.');
  }

  const loans = await prisma.loan.findMany({
    where: {
      userId,
      ...(direction ? { direction } : {}),
    },
    include: {
      account: { select: { id: true, name: true, type: true } },
      repayments: {
        include: {
          account: { select: { id: true, name: true, type: true } },
        },
        orderBy: [{ repaidAt: 'desc' }, { createdAt: 'desc' }],
      },
    },
    orderBy: [{ dueDate: 'asc' }, { loanDate: 'desc' }],
  });

  const todayStart = getAddisTodayStart();
  const upcomingCutoff = new Date(todayStart.getTime() + 14 * 24 * 60 * 60 * 1000);
  const serialized = loans.map((l) => serializeLoan(l, todayStart));

  let totalLentOutstandingCents = 0;
  let totalBorrowedOutstandingCents = 0;
  const overdueLoans = [];
  const upcomingRepayments = [];

  for (const item of serialized) {
    const remainingCents = decimalToCents(item.remainingAmount);
    if (item.direction === 'LENT') {
      totalLentOutstandingCents += remainingCents;
    } else {
      totalBorrowedOutstandingCents += remainingCents;
    }

    if (item.status === 'OVERDUE') {
      overdueLoans.push(item);
    } else if (
      item.status !== 'REPAID' &&
      item.dueDate &&
      new Date(item.dueDate) >= todayStart &&
      new Date(item.dueDate) <= upcomingCutoff
    ) {
      upcomingRepayments.push(item);
    }
  }

  return {
    loans: serialized,
    summary: {
      totalLentOutstanding: centsToDecimalString(totalLentOutstandingCents),
      totalBorrowedOutstanding: centsToDecimalString(totalBorrowedOutstandingCents),
      overdueCount: overdueLoans.length,
      upcomingCount: upcomingRepayments.length,
    },
    overdueLoans,
    upcomingRepayments,
  };
}

export async function createLoan(userId, payload) {
  const {
    direction,
    personName,
    phoneNumber,
    amount,
    purpose,
    loanDate,
    dueDate,
    accountId,
    notes,
  } = payload ?? {};

  if (!VALID_DIRECTIONS.has(direction)) {
    throw createHttpError(400, 'Direction must be LENT or BORROWED.');
  }

  const trimmedName = typeof personName === 'string' ? personName.trim() : '';
  if (!trimmedName || trimmedName.length < 2) {
    throw createHttpError(400, "Person's full name must be at least 2 characters.");
  }

  const amountCents = parseAmountToCents(amount, {
    allowZero: false,
    fieldName: 'Amount',
  });

  if (!accountId || typeof accountId !== 'string') {
    throw createHttpError(400, 'Account is required.');
  }

  const parsedLoanDate = loanDate ? new Date(loanDate) : new Date();
  if (Number.isNaN(parsedLoanDate.getTime())) {
    throw createHttpError(400, 'Loan date must be a valid date.');
  }

  let parsedDueDate = null;
  if (dueDate) {
    parsedDueDate = new Date(dueDate);
    if (Number.isNaN(parsedDueDate.getTime())) {
      throw createHttpError(400, 'Expected repayment date must be a valid date.');
    }
  }

  const account = await prisma.account.findFirst({
    where: { id: accountId, userId },
    select: { id: true, isArchived: true },
  });

  if (!account) {
    throw createHttpError(404, 'Account not found.');
  }
  if (account.isArchived) {
    throw createHttpError(400, 'Cannot use an archived account.');
  }

  const txType = direction === 'LENT' ? 'LOAN_GIVEN' : 'LOAN_BORROWED';
  const trimmedPurpose =
    typeof purpose === 'string' && purpose.trim() ? purpose.trim() : null;
  const txDescription =
    direction === 'LENT'
      ? `Lent to ${trimmedName}${trimmedPurpose ? ` (${trimmedPurpose})` : ''}`
      : `Borrowed from ${trimmedName}${trimmedPurpose ? ` (${trimmedPurpose})` : ''}`;

  const created = await prisma.$transaction(async (tx) => {
    const loan = await tx.loan.create({
      data: {
        userId,
        accountId: account.id,
        direction,
        personName: trimmedName,
        phoneNumber:
          typeof phoneNumber === 'string' && phoneNumber.trim()
            ? phoneNumber.trim()
            : null,
        principalAmount: centsToDecimalString(amountCents),
        repaidAmount: '0.00',
        purpose: trimmedPurpose,
        loanDate: parsedLoanDate,
        dueDate: parsedDueDate,
        notes: typeof notes === 'string' && notes.trim() ? notes.trim() : null,
      },
      include: {
        account: { select: { id: true, name: true, type: true } },
        repayments: true,
      },
    });

    await tx.transaction.create({
      data: {
        userId,
        accountId: account.id,
        loanId: loan.id,
        type: txType,
        amount: centsToDecimalString(amountCents),
        description: txDescription,
        occurredAt: parsedLoanDate,
      },
    });

    return loan;
  });

  return serializeLoan(created);
}

export async function recordLoanRepayment(userId, loanId, payload) {
  const { accountId, amount, repaidAt, notes } = payload ?? {};

  if (!accountId || typeof accountId !== 'string') {
    throw createHttpError(400, 'Account is required.');
  }

  const amountCents = parseAmountToCents(amount, {
    allowZero: false,
    fieldName: 'Repayment amount',
  });

  const parsedRepaidAt = repaidAt ? new Date(repaidAt) : new Date();
  if (Number.isNaN(parsedRepaidAt.getTime())) {
    throw createHttpError(400, 'Repayment date must be a valid date.');
  }

  const [loan, account] = await Promise.all([
    prisma.loan.findFirst({ where: { id: loanId, userId } }),
    prisma.account.findFirst({
      where: { id: accountId, userId },
      select: { id: true, isArchived: true },
    }),
  ]);

  if (!loan) {
    throw createHttpError(404, 'Loan record not found.');
  }
  if (!account) {
    throw createHttpError(404, 'Account not found.');
  }
  if (account.isArchived) {
    throw createHttpError(400, 'Cannot use an archived account.');
  }

  const principalCents = decimalToCents(loan.principalAmount);
  const repaidCents = decimalToCents(loan.repaidAmount);
  const remainingCents = principalCents - repaidCents;

  if (remainingCents <= 0) {
    throw createHttpError(400, 'This loan is already fully repaid.');
  }
  if (amountCents > remainingCents) {
    throw createHttpError(
      400,
      `Repayment exceeds the remaining balance (${centsToDecimalString(remainingCents)} ETB).`,
    );
  }

  const nextRepaidCents = repaidCents + amountCents;
  const txType =
    loan.direction === 'LENT'
      ? 'LOAN_REPAYMENT_RECEIVED'
      : 'DEBT_REPAYMENT_PAID';
  const txDescription =
    loan.direction === 'LENT'
      ? `Repayment received from ${loan.personName}`
      : `Debt repayment paid to ${loan.personName}`;

  const updated = await prisma.$transaction(async (tx) => {
    const txRecord = await tx.transaction.create({
      data: {
        userId,
        accountId: account.id,
        loanId: loan.id,
        type: txType,
        amount: centsToDecimalString(amountCents),
        description:
          typeof notes === 'string' && notes.trim()
            ? `${txDescription} — ${notes.trim()}`
            : txDescription,
        occurredAt: parsedRepaidAt,
      },
    });

    await tx.loanRepayment.create({
      data: {
        userId,
        loanId: loan.id,
        accountId: account.id,
        transactionId: txRecord.id,
        amount: centsToDecimalString(amountCents),
        repaidAt: parsedRepaidAt,
        notes: typeof notes === 'string' && notes.trim() ? notes.trim() : null,
      },
    });

    return tx.loan.update({
      where: { id: loan.id },
      data: { repaidAmount: centsToDecimalString(nextRepaidCents) },
      include: {
        account: { select: { id: true, name: true, type: true } },
        repayments: {
          include: {
            account: { select: { id: true, name: true, type: true } },
          },
          orderBy: [{ repaidAt: 'desc' }, { createdAt: 'desc' }],
        },
      },
    });
  });

  return serializeLoan(updated);
}

export async function deleteLoan(userId, loanId) {
  const existing = await prisma.loan.findFirst({
    where: { id: loanId, userId },
    select: { id: true },
  });

  if (!existing) {
    throw createHttpError(404, 'Loan record not found.');
  }

  await prisma.$transaction(async (tx) => {
    await tx.transaction.deleteMany({
      where: { userId, loanId },
    });
    await tx.loan.delete({
      where: { id: loanId },
    });
  });
}
