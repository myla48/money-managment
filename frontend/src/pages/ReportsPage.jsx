import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  Tooltip,
} from 'chart.js';
import { Bar } from 'react-chartjs-2';
import { fetchAnalyticsOverview, fetchTransactions } from '../api/client.js';
import { PageBanner } from '../components/layout/PageBanner.jsx';
import { formatCurrency, formatLocalDate } from '../utils/format.js';
import { PAGE_IMAGES } from '../utils/pageImages.js';

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend);

function getSpendingComparisonCopy(data) {
  const expense = data?.comparison?.expense;
  if (!expense) return null;

  const currentVal = Number(expense.current ?? 0);
  const prevVal = Number(expense.previous ?? 0);
  const diff = Number(expense.delta?.amount ?? 0);
  const pct = expense.delta?.percentChange;
  const periodLabel = data.isPartialMonthComparison
    ? `first ${data.elapsedDays} day${data.elapsedDays === 1 ? '' : 's'} of ${data.previousMonthLabel}`
    : data.previousMonthLabel;

  if (currentVal === 0 && prevVal === 0) {
    return {
      tone: 'neutral',
      badge: 'No spending recorded yet',
      sentence: `No spending recorded yet for ${data.selectedMonthLabel} or the ${periodLabel}.`,
    };
  }

  if (diff > 0) {
    const pctText = pct !== null ? ` (+${pct}%)` : '';
    return {
      tone: 'bad',
      badge: `Increased by ${formatCurrency(diff)}${pctText}`,
      sentence: `Your spending increased by ${formatCurrency(diff)}${pctText} compared to the ${periodLabel}.`,
    };
  }

  if (diff < 0) {
    return {
      tone: 'good',
      badge: `Decreased by ${formatCurrency(Math.abs(diff))} (${pct}%)`,
      sentence: `Your spending decreased by ${formatCurrency(Math.abs(diff))} (${pct}%) compared to the ${periodLabel}.`,
    };
  }

  return {
    tone: 'neutral',
    badge: 'Unchanged (0%)',
    sentence: `Your spending is the same as the ${periodLabel}.`,
  };
}

export function ReportsPage() {
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedCategory, setSelectedCategory] = useState(null);
  const [categoryTxs, setCategoryTxs] = useState([]);
  const [categoryLoading, setCategoryLoading] = useState(false);

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError('');
    setSelectedCategory(null);
    setCategoryTxs([]);
    try {
      const res = await fetchAnalyticsOverview(selectedMonth);
      setData(res);
    } catch (err) {
      setError(err.message || 'Unable to load report.');
    } finally {
      setLoading(false);
    }
  }, [selectedMonth]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  async function handleSelectCategory(cat) {
    if (selectedCategory?.categoryName === cat.categoryName) {
      setSelectedCategory(null);
      setCategoryTxs([]);
      return;
    }

    setSelectedCategory(cat);
    if (!cat.categoryId || !data?.selectedMonthBounds) {
      setCategoryTxs([]);
      return;
    }

    setCategoryLoading(true);
    try {
      const res = await fetchTransactions({
        type: 'EXPENSE',
        categoryId: cat.categoryId,
        from: data.selectedMonthBounds.from,
        to: data.selectedMonthBounds.to,
        limit: 50,
      });
      setCategoryTxs(res.transactions ?? []);
    } catch {
      setCategoryTxs([]);
    } finally {
      setCategoryLoading(false);
    }
  }

  const comparisonCopy = useMemo(() => getSpendingComparisonCopy(data), [data]);

  const comparisonChartData = useMemo(() => {
    if (!data?.comparison) return null;
    const prevSpent = Number(data.comparison.expense?.previous ?? 0);
    const currSpent = Number(data.comparison.expense?.current ?? 0);
    const prevIncome = Number(data.comparison.income?.previous ?? 0);
    const currIncome = Number(data.comparison.income?.current ?? 0);

    return {
      labels: [data.previousMonthLabel, data.selectedMonthLabel],
      datasets: [
        {
          label: 'Expenses (ETB)',
          data: [prevSpent, currSpent],
          backgroundColor: ['#9ab8a8', '#D97757'],
          borderRadius: 8,
          barThickness: 36,
        },
        {
          label: 'Income (ETB)',
          data: [prevIncome, currIncome],
          backgroundColor: ['#cde3d6', '#153D32'],
          borderRadius: 8,
          barThickness: 36,
        },
      ],
    };
  }, [data]);

  const chartOptions = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { position: 'bottom' },
        tooltip: {
          callbacks: {
            label: (ctx) => `${ctx.dataset.label}: ${formatCurrency(ctx.parsed.y)}`,
          },
        },
      },
      scales: {
        y: {
          beginAtZero: true,
          ticks: {
            callback: (value) => `${Number(value).toLocaleString()} ETB`,
          },
        },
      },
    }),
    [],
  );

  const expense = data?.comparison?.expense;
  const income = data?.comparison?.income;

  return (
    <>
      <PageBanner
        imageUrl={PAGE_IMAGES.reports}
        eyebrow="Financial Reports"
        title="Monthly Comparison"
        subtitle={
          data
            ? data.isPartialMonthComparison
              ? `Comparing the first ${data.elapsedDays} day${data.elapsedDays === 1 ? '' : 's'} of ${data.selectedMonthLabel} with ${data.previousMonthLabel}.`
              : `Comparing ${data.selectedMonthLabel} with ${data.previousMonthLabel}.`
            : 'Understand how your spending changes month to month.'
        }
        headingId="reports-heading"
      />

      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Select Reporting Month</h2>
            <p className="card-description">
              Change the month to update all comparisons, charts, and expenses.
            </p>
          </div>
          <div className="form-field">
            <label htmlFor="report-month" className="form-label">
              Month
            </label>
            <input
              id="report-month"
              type="month"
              className="form-input filter-control"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
            />
          </div>
        </div>
      </section>

      {error && (
        <div className="error-box" role="alert">
          {error}
        </div>
      )}

      {loading ? (
        <section className="card">
          <div className="loading-row">
            <span className="spinner" aria-hidden="true" />
            <span>Loading report for {selectedMonth}…</span>
          </div>
        </section>
      ) : (
        data && (
          <>
            <section className="card" aria-labelledby="spending-comparison-heading">
              <div className="card-header">
                <div>
                  <h2 id="spending-comparison-heading" className="card-title">
                    Spending Comparison
                  </h2>
                  <p className="card-description">{comparisonCopy?.sentence}</p>
                </div>
                {comparisonCopy && (
                  <span
                    className={`delta-pill ${comparisonCopy.tone}`}
                    title="Month-over-month expense comparison"
                  >
                    {comparisonCopy.badge}
                  </span>
                )}
              </div>

              <div className="summary-strip">
                <div
                  className="summary-card"
                  title={`Total expenses in ${data.selectedMonthLabel}`}
                >
                  <div className="meta-label">Spent ({data.selectedMonthLabel})</div>
                  <div className="summary-amount amount-expense">
                    {formatCurrency(expense?.current ?? '0.00')}
                  </div>
                </div>
                <div
                  className="summary-card"
                  title={
                    data.isPartialMonthComparison
                      ? `Expenses in the first ${data.elapsedDays} days of ${data.previousMonthLabel}`
                      : `Total expenses in ${data.previousMonthLabel}`
                  }
                >
                  <div className="meta-label">Spent ({data.previousMonthLabel})</div>
                  <div className="summary-amount">
                    {formatCurrency(expense?.previous ?? '0.00')}
                  </div>
                </div>
                <div
                  className="summary-card"
                  title={`Total income received in ${data.selectedMonthLabel}`}
                >
                  <div className="meta-label">Income ({data.selectedMonthLabel})</div>
                  <div className="summary-amount amount-income">
                    {formatCurrency(income?.current ?? '0.00')}
                  </div>
                </div>
                <div
                  className="summary-card"
                  title="Savings goal deposits and withdrawals are tracked separately from everyday income and expenses"
                >
                  <div className="meta-label">Savings Activity ({data.selectedMonthLabel})</div>
                  <div className="summary-amount">
                    {formatCurrency(data.comparison?.savingsDeposits?.current ?? '0.00')}
                  </div>
                  <div className="tx-desc">
                    Deposits · Withdrawals:{' '}
                    {formatCurrency(data.comparison?.savingsWithdrawals?.current ?? '0.00')}
                  </div>
                </div>
              </div>
            </section>

            <section className="card" aria-labelledby="loans-report-heading">
              <div className="card-header">
                <div>
                  <h2 id="loans-report-heading" className="card-title">
                    Loans &amp; Debts Summary
                  </h2>
                  <p className="card-description">
                    Tracked separately from everyday income and expenses.
                  </p>
                </div>
                <Link to="/loans" className="text-link">
                  Open Loans &amp; Debts →
                </Link>
              </div>
              <div className="summary-grid-4">
                <div className="summary-card">
                  <div className="meta-label">Outstanding Lent</div>
                  <div className="summary-amount amount-income">
                    {formatCurrency(data.loans?.outstandingLent ?? '0.00')}
                  </div>
                </div>
                <div className="summary-card">
                  <div className="meta-label">Outstanding Borrowed</div>
                  <div className="summary-amount amount-expense">
                    {formatCurrency(data.loans?.outstandingBorrowed ?? '0.00')}
                  </div>
                </div>
                <div className="summary-card">
                  <div className="meta-label">Recovered ({data.selectedMonthLabel})</div>
                  <div className="summary-amount amount-income">
                    {formatCurrency(data.loans?.recoveredThisMonth ?? '0.00')}
                  </div>
                </div>
                <div className="summary-card">
                  <div className="meta-label">Repaid ({data.selectedMonthLabel})</div>
                  <div className="summary-amount amount-expense">
                    {formatCurrency(data.loans?.repaidThisMonth ?? '0.00')}
                  </div>
                </div>
              </div>
              <p className="tx-desc">
                Upcoming repayments (14 days): {data.loans?.upcomingCount ?? 0} ·
                Overdue: {data.loans?.overdueCount ?? 0}
              </p>
            </section>

            <section className="card" aria-labelledby="comparison-chart-heading">
              <div>
                <h2 id="comparison-chart-heading" className="card-title">
                  {data.selectedMonthLabel} vs {data.previousMonthLabel}
                </h2>
                <p className="card-description">
                  Hover over any bar to inspect exact ETB amounts.
                </p>
              </div>
              {Number(expense?.current ?? 0) === 0 &&
              Number(expense?.previous ?? 0) === 0 &&
              Number(income?.current ?? 0) === 0 &&
              Number(income?.previous ?? 0) === 0 ? (
                <div className="empty-state">
                  <p className="empty-state-text">
                    No transactions recorded for these two months yet.
                  </p>
                  <Link to="/add-transaction" className="btn btn-primary">
                    Add Transaction
                  </Link>
                </div>
              ) : (
                comparisonChartData && (
                  <div className="chart-box">
                    <Bar data={comparisonChartData} options={chartOptions} />
                  </div>
                )
              )}
            </section>

            <div className="card-grid">
              <section className="card" aria-labelledby="category-breakdown-heading">
                <div>
                  <h2 id="category-breakdown-heading" className="card-title">
                    Spending by Category
                  </h2>
                  <p className="card-description">
                    Click a category to view its transactions in {data.selectedMonthLabel}.
                  </p>
                </div>

                {data.categoryBreakdown.length === 0 ? (
                  <div className="empty-state">
                    <p className="empty-state-text">
                      No expenses recorded for {data.selectedMonthLabel}.
                    </p>
                  </div>
                ) : (
                  <ul className="simple-list">
                    {data.categoryBreakdown.map((cat) => {
                      const isSelected =
                        selectedCategory?.categoryName === cat.categoryName;
                      return (
                        <li key={cat.categoryName}>
                          <button
                            type="button"
                            className={`simple-list-item category-row-btn ${isSelected ? 'selected' : ''}`}
                            onClick={() => handleSelectCategory(cat)}
                            title={`Click to view ${cat.categoryName} transactions`}
                          >
                            <div>
                              <div className="simple-item-title">
                                {cat.categoryName}
                              </div>
                              <div className="tx-desc">
                                {cat.sharePercent}% of spending · Prev:{' '}
                                {formatCurrency(cat.previousAmount)}
                              </div>
                            </div>
                            <div className="amount-expense">
                              {formatCurrency(cat.currentAmount)}
                            </div>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}

                {selectedCategory && (
                  <div className="category-drilldown">
                    <div className="card-header">
                      <strong>
                        {selectedCategory.categoryName} ({data.selectedMonthLabel})
                      </strong>
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() => setSelectedCategory(null)}
                      >
                        Close
                      </button>
                    </div>
                    {categoryLoading ? (
                      <div className="loading-row">
                        <span className="spinner" aria-hidden="true" />
                        <span>Loading transactions…</span>
                      </div>
                    ) : categoryTxs.length === 0 ? (
                      <p className="card-description">
                        No transactions found for this category.
                      </p>
                    ) : (
                      <ul className="simple-list">
                        {categoryTxs.map((tx) => (
                          <li className="simple-list-item" key={tx.id}>
                            <div>
                              <div className="simple-item-title">
                                {tx.description || selectedCategory.categoryName}
                              </div>
                              <div className="tx-desc">
                                {formatLocalDate(tx.occurredAt)} · {tx.account?.name}
                              </div>
                            </div>
                            <div className="amount-expense">
                              -{formatCurrency(tx.amount)}
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </section>

              <section className="card" aria-labelledby="recent-expenses-heading">
                <div>
                  <h2 id="recent-expenses-heading" className="card-title">
                    Recent Expenses ({data.selectedMonthLabel})
                  </h2>
                  <p className="card-description">
                    Latest expenses recorded during the selected month.
                  </p>
                </div>

                {!data.recentExpenses || data.recentExpenses.length === 0 ? (
                  <div className="empty-state">
                    <p className="empty-state-text">
                      No expenses recorded in {data.selectedMonthLabel}.
                    </p>
                    <Link to="/add-transaction" className="btn btn-primary">
                      Add Expense
                    </Link>
                  </div>
                ) : (
                  <ul className="simple-list">
                    {data.recentExpenses.map((tx) => (
                      <li className="simple-list-item" key={tx.id}>
                        <div>
                          <div className="simple-item-title">
                            {tx.category?.name || 'Uncategorized'}
                          </div>
                          <div className="tx-desc">
                            {formatLocalDate(tx.occurredAt)} · {tx.account?.name}
                            {tx.description ? ` · ${tx.description}` : ''}
                          </div>
                        </div>
                        <div className="amount-expense">
                          -{formatCurrency(tx.amount)}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          </>
        )
      )}
    </>
  );
}
