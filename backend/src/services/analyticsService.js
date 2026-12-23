import { env } from '../config/env.js';
import { prisma } from '../models/prisma.js';
import { centsToDecimalString, decimalToCents } from '../utils/money.js';
import { listLoans } from './loanService.js';

const ADDIS_OFFSET_MS = 3 * 60 * 60 * 1000;
const MONTH_PARAM_REGEX = /^(\d{4})-(\d{2})$/;

function createHttpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

/**
 * Returns the current { year, month } in Africa/Addis_Ababa (1-indexed month).
 */
export function getCurrentAddisYearMonth(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: env.appTimezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  const year = Number(parts.find((p) => p.type === 'year')?.value);
  const month = Number(parts.find((p) => p.type === 'month')?.value);
  const day = Number(parts.find((p) => p.type === 'day')?.value);
  return { year, month, day };
}

/**
 * Computes UTC Date bounds [start, end) corresponding to a calendar month
 * in Africa/Addis_Ababa (UTC+03:00, no DST).
 */
export function getAddisMonthBounds(year, month, maxDay = null) {
  const start = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0) - ADDIS_OFFSET_MS);
  const nextMonthStart = new Date(
    Date.UTC(year, month, 1, 0, 0, 0) - ADDIS_OFFSET_MS,
  );
  if (!maxDay) {
    return { start, end: nextMonthStart };
  }
  const clampedEnd = new Date(
    Date.UTC(year, month - 1, maxDay + 1, 0, 0, 0) - ADDIS_OFFSET_MS,
  );
  return {
    start,
    end: clampedEnd < nextMonthStart ? clampedEnd : nextMonthStart,
  };
}

function shiftYearMonth(year, month, deltaMonths) {
  const total = year * 12 + (month - 1) + deltaMonths;
  const shiftedYear = Math.floor(total / 12);
  const shiftedMonth = (total % 12 + 12) % 12 + 1;
  return { year: shiftedYear, month: shiftedMonth };
}

function formatMonthKey(year, month) {
  return `${year}-${String(month).padStart(2, '0')}`;
}

function formatMonthLabel(year, month) {
  const date = new Date(Date.UTC(year, month - 1, 15));
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

function summarizeMonthTransactions(transactions) {
  let incomeCents = 0;
  let expenseCents = 0;
  let savingsDepositCents = 0;
  let savingsWithdrawalCents = 0;

  for (const tx of transactions) {
    const cents = decimalToCents(tx.amount);
    if (tx.type === 'INCOME') incomeCents += cents;
    else if (tx.type === 'EXPENSE') expenseCents += cents;
    else if (tx.type === 'SAVINGS_DEPOSIT') savingsDepositCents += cents;
    else if (tx.type === 'SAVINGS_WITHDRAWAL') savingsWithdrawalCents += cents;
  }

  return {
    incomeCents,
    expenseCents,
    netCashFlowCents: incomeCents - expenseCents,
    savingsDepositCents,
    savingsWithdrawalCents,
    netSavingsCents: savingsDepositCents - savingsWithdrawalCents,
  };
}

function buildDelta(currentCents, previousCents) {
  const diff = currentCents - previousCents;
  const percentChange =
    previousCents === 0
      ? currentCents === 0
        ? 0
        : null
      : Math.round((diff / Math.abs(previousCents)) * 1000) / 10;

  return {
    amount: centsToDecimalString(diff),
    percentChange,
  };
}

function generateInsights({
  monthLabel,
  prevLabel,
  current,
  previous,
  categoryBreakdown,
}) {
  const insights = [];

  if (
    current.incomeCents === 0 &&
    current.expenseCents === 0 &&
    current.savingsDepositCents === 0
  ) {
    insights.push({
      type: 'info',
      title: `No activity recorded for ${monthLabel}`,
      detail:
        'Add manual income, expenses, or savings deposits to unlock month-over-month comparisons and spending insights.',
    });
    return insights;
  }

  if (current.expenseCents > current.incomeCents && current.incomeCents > 0) {
    const deficit = centsToDecimalString(current.expenseCents - current.incomeCents);
    insights.push({
      type: 'warning',
      title: 'Expenses exceeded income',
      detail: `Your expenses were ${deficit} ETB higher than your income in ${monthLabel}.`,
    });
  } else if (current.incomeCents > 0 && current.netCashFlowCents > 0) {
    const surplus = centsToDecimalString(current.netCashFlowCents);
    insights.push({
      type: 'positive',
      title: 'Positive monthly cash flow',
      detail: `You kept a net surplus of ${surplus} ETB in ${monthLabel} before savings allocations.`,
    });
  }

  if (previous.expenseCents > 0) {
    const diff = current.expenseCents - previous.expenseCents;
    const pct = Math.abs(
      Math.round((diff / previous.expenseCents) * 1000) / 10,
    );
    if (diff > 0 && pct >= 10) {
      insights.push({
        type: 'warning',
        title: `Spending rose ${pct}% vs ${prevLabel}`,
        detail: `Total expenses increased by ${centsToDecimalString(diff)} ETB compared to ${prevLabel}.`,
      });
    } else if (diff < 0 && pct >= 5) {
      insights.push({
        type: 'positive',
        title: `Spending dropped ${pct}% vs ${prevLabel}`,
        detail: `You spent ${centsToDecimalString(Math.abs(diff))} ETB less than in ${prevLabel}.`,
      });
    }
  }

  if (categoryBreakdown.length > 0 && current.expenseCents > 0) {
    const top = categoryBreakdown[0];
    insights.push({
      type: 'info',
      title: `Top expense category: ${top.categoryName}`,
      detail: `${top.categoryName} accounted for ${top.sharePercent}% (${top.currentAmount} ETB) of your ${monthLabel} spending.`,
    });
  }

  if (current.incomeCents > 0 && current.savingsDepositCents > 0) {
    const savingsRate =
      Math.round((current.savingsDepositCents / current.incomeCents) * 1000) / 10;
    insights.push({
      type: savingsRate >= 20 ? 'positive' : 'info',
      title: `Savings rate: ${savingsRate}% of income`,
      detail: `You allocated ${centsToDecimalString(current.savingsDepositCents)} ETB into savings goals in ${monthLabel}.`,
    });
  }

  return insights;
}

export async function getAnalyticsOverview(userId, monthParam) {
  const today = getCurrentAddisYearMonth();
  let target = { year: today.year, month: today.month };

  if (monthParam) {
    const match = MONTH_PARAM_REGEX.exec(String(monthParam).trim());
    if (!match) {
      throw createHttpError(400, 'Month parameter must use YYYY-MM format.');
    }
    const year = Number(match[1]);
    const month = Number(match[2]);
    if (month < 1 || month > 12) {
      throw createHttpError(400, 'Month must be between 01 and 12.');
    }
    target = { year, month };
  }

  const isCurrentMonth =
    target.year === today.year && target.month === today.month;
  const elapsedDays = isCurrentMonth ? today.day : null;

  const prev = shiftYearMonth(target.year, target.month, -1);
  const sixMonthsStart = shiftYearMonth(target.year, target.month, -5);

  const windowStart = getAddisMonthBounds(sixMonthsStart.year, sixMonthsStart.month).start;
  const windowEnd = getAddisMonthBounds(target.year, target.month).end;

  const [transactions, loanOverview] = await Promise.all([
    prisma.transaction.findMany({
      where: {
        userId,
        occurredAt: { gte: windowStart, lt: windowEnd },
        type: {
          in: [
            'INCOME',
            'EXPENSE',
            'SAVINGS_DEPOSIT',
            'SAVINGS_WITHDRAWAL',
            'LOAN_REPAYMENT_RECEIVED',
            'DEBT_REPAYMENT_PAID',
          ],
        },
      },
      include: {
        account: { select: { id: true, name: true } },
        category: { select: { id: true, name: true, color: true } },
      },
      orderBy: { occurredAt: 'asc' },
    }),
    listLoans(userId),
  ]);

  const currentBounds = getAddisMonthBounds(target.year, target.month, elapsedDays);
  const prevBounds = getAddisMonthBounds(prev.year, prev.month, elapsedDays);

  const currentTxs = transactions.filter(
    (t) => t.occurredAt >= currentBounds.start && t.occurredAt < currentBounds.end,
  );
  const prevTxs = transactions.filter(
    (t) => t.occurredAt >= prevBounds.start && t.occurredAt < prevBounds.end,
  );

  const currentSummary = summarizeMonthTransactions(currentTxs);
  const prevSummary = summarizeMonthTransactions(prevTxs);

  // Category breakdown for expenses (current vs previous month)
  const categoryMap = new Map();

  for (const tx of currentTxs) {
    if (tx.type !== 'EXPENSE') continue;
    const key = tx.category?.id ?? 'uncategorized';
    const existing = categoryMap.get(key) ?? {
      categoryId: tx.category?.id ?? null,
      categoryName: tx.category?.name ?? 'Uncategorized',
      color: tx.category?.color ?? '#64748b',
      currentCents: 0,
      previousCents: 0,
    };
    existing.currentCents += decimalToCents(tx.amount);
    categoryMap.set(key, existing);
  }

  for (const tx of prevTxs) {
    if (tx.type !== 'EXPENSE') continue;
    const key = tx.category?.id ?? 'uncategorized';
    const existing = categoryMap.get(key) ?? {
      categoryId: tx.category?.id ?? null,
      categoryName: tx.category?.name ?? 'Uncategorized',
      color: tx.category?.color ?? '#64748b',
      currentCents: 0,
      previousCents: 0,
    };
    existing.previousCents += decimalToCents(tx.amount);
    categoryMap.set(key, existing);
  }

  const categoryBreakdown = Array.from(categoryMap.values())
    .filter((item) => item.currentCents > 0)
    .sort((a, b) => b.currentCents - a.currentCents)
    .map((item) => ({
      categoryId: item.categoryId,
      categoryName: item.categoryName,
      color: item.color,
      currentAmount: centsToDecimalString(item.currentCents),
      previousAmount: centsToDecimalString(item.previousCents),
      sharePercent:
        currentSummary.expenseCents > 0
          ? Math.round((item.currentCents / currentSummary.expenseCents) * 1000) / 10
          : 0,
      delta: buildDelta(item.currentCents, item.previousCents),
    }));

  // 6-month trend
  const trend = [];
  for (let offset = -5; offset <= 0; offset += 1) {
    const ym = shiftYearMonth(target.year, target.month, offset);
    const bounds = getAddisMonthBounds(ym.year, ym.month);
    const monthTxs = transactions.filter(
      (t) => t.occurredAt >= bounds.start && t.occurredAt < bounds.end,
    );
    const stats = summarizeMonthTransactions(monthTxs);
    trend.push({
      month: formatMonthKey(ym.year, ym.month),
      label: formatMonthLabel(ym.year, ym.month),
      income: centsToDecimalString(stats.incomeCents),
      expense: centsToDecimalString(stats.expenseCents),
      savings: centsToDecimalString(stats.savingsDepositCents),
    });
  }

  const monthLabel = formatMonthLabel(target.year, target.month);
  const prevLabel = formatMonthLabel(prev.year, prev.month);

  const recentExpenses = currentTxs
    .filter((t) => t.type === 'EXPENSE')
    .slice(-10)
    .reverse()
    .map((t) => ({
      id: t.id,
      amount: centsToDecimalString(decimalToCents(t.amount)),
      description: t.description,
      occurredAt: t.occurredAt,
      account: t.account,
      category: t.category,
    }));

  let recoveredThisMonthCents = 0;
  let repaidThisMonthCents = 0;
  for (const tx of currentTxs) {
    if (tx.type === 'LOAN_REPAYMENT_RECEIVED') {
      recoveredThisMonthCents += decimalToCents(tx.amount);
    } else if (tx.type === 'DEBT_REPAYMENT_PAID') {
      repaidThisMonthCents += decimalToCents(tx.amount);
    }
  }

  return {
    selectedMonth: formatMonthKey(target.year, target.month),
    selectedMonthLabel: monthLabel,
    previousMonth: formatMonthKey(prev.year, prev.month),
    previousMonthLabel: prevLabel,
    isPartialMonthComparison: isCurrentMonth,
    elapsedDays,
    selectedMonthBounds: {
      from: currentBounds.start.toISOString(),
      to: new Date(currentBounds.end.getTime() - 1).toISOString(),
    },
    recentExpenses,
    loans: {
      outstandingLent: loanOverview.summary.totalLentOutstanding,
      outstandingBorrowed: loanOverview.summary.totalBorrowedOutstanding,
      recoveredThisMonth: centsToDecimalString(recoveredThisMonthCents),
      repaidThisMonth: centsToDecimalString(repaidThisMonthCents),
      overdueCount: loanOverview.summary.overdueCount,
      upcomingCount: loanOverview.summary.upcomingCount,
      overdueLoans: loanOverview.overdueLoans,
      upcomingRepayments: loanOverview.upcomingRepayments,
    },
    comparison: {
      income: {
        current: centsToDecimalString(currentSummary.incomeCents),
        previous: centsToDecimalString(prevSummary.incomeCents),
        delta: buildDelta(currentSummary.incomeCents, prevSummary.incomeCents),
      },
      expense: {
        current: centsToDecimalString(currentSummary.expenseCents),
        previous: centsToDecimalString(prevSummary.expenseCents),
        delta: buildDelta(currentSummary.expenseCents, prevSummary.expenseCents),
      },
      netCashFlow: {
        current: centsToDecimalString(currentSummary.netCashFlowCents),
        previous: centsToDecimalString(prevSummary.netCashFlowCents),
        delta: buildDelta(
          currentSummary.netCashFlowCents,
          prevSummary.netCashFlowCents,
        ),
      },
      savingsDeposits: {
        current: centsToDecimalString(currentSummary.savingsDepositCents),
        previous: centsToDecimalString(prevSummary.savingsDepositCents),
        delta: buildDelta(
          currentSummary.savingsDepositCents,
          prevSummary.savingsDepositCents,
        ),
      },
      savingsWithdrawals: {
        current: centsToDecimalString(currentSummary.savingsWithdrawalCents),
        previous: centsToDecimalString(prevSummary.savingsWithdrawalCents),
        delta: buildDelta(
          currentSummary.savingsWithdrawalCents,
          prevSummary.savingsWithdrawalCents,
        ),
      },
    },
    categoryBreakdown,
    trend,
    insights: generateInsights({
      monthLabel,
      prevLabel,
      current: currentSummary,
      previous: prevSummary,
      categoryBreakdown,
    }),
  };
}
