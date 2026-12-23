import { useCallback, useEffect, useState } from 'react';
import { fetchAnalyticsOverview } from '../api/client.js';
import { PageBanner } from '../components/layout/PageBanner.jsx';
import { formatCurrency } from '../utils/format.js';
import { PAGE_IMAGES } from '../utils/pageImages.js';

export function MonthlySpendingPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadMonthly = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchAnalyticsOverview();
      setData(res);
    } catch (err) {
      setError(err.message || 'Unable to load monthly spending.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMonthly();
  }, [loadMonthly]);

  const expense = data?.comparison?.expense;
  const income = data?.comparison?.income;
  const diff = Number(expense?.delta?.amount ?? 0);

  return (
    <>
      <PageBanner
        imageUrl={PAGE_IMAGES.monthly}
        eyebrow={data?.selectedMonthLabel || 'Current Month'}
        title="Monthly Spending"
        subtitle="Track monthly expenses, income, and category totals."
        headingId="monthly-heading"
      />

      {error && (
        <div className="error-box" role="alert">
          {error}
        </div>
      )}

      {loading ? (
        <section className="card">
          <p className="card-description">Loading monthly summary…</p>
        </section>
      ) : (
        data && (
          <>
            <section className="summary-strip">
              <div className="summary-card">
                <div className="meta-label">Total Expenses This Month</div>
                <div className="summary-amount amount-expense">
                  {formatCurrency(expense?.current ?? '0.00')}
                </div>
              </div>
              <div className="summary-card">
                <div className="meta-label">Total Income This Month</div>
                <div className="summary-amount amount-income">
                  {formatCurrency(income?.current ?? '0.00')}
                </div>
              </div>
              <div className="summary-card">
                <div className="meta-label">
                  Compared to {data.previousMonthLabel}
                </div>
                <div className="summary-amount">
                  {diff > 0
                    ? `+${formatCurrency(diff)}`
                    : diff < 0
                      ? `-${formatCurrency(Math.abs(diff))}`
                      : formatCurrency(0)}
                </div>
                <div className="tx-desc">
                  {data.isPartialMonthComparison
                    ? `Same first ${data.elapsedDays} days`
                    : 'Full month comparison'}
                </div>
              </div>
            </section>

            <section className="card" aria-labelledby="by-category-heading">
              <h2 id="by-category-heading" className="card-title">
                Spending by Category
              </h2>

              {data.categoryBreakdown.length === 0 ? (
                <p className="card-description">
                  No expenses recorded for {data.selectedMonthLabel} yet.
                </p>
              ) : (
                <ul className="simple-list">
                  {data.categoryBreakdown.map((cat) => (
                    <li className="simple-list-item" key={cat.categoryName}>
                      <div>
                        <div className="simple-item-title">{cat.categoryName}</div>
                        <div className="tx-desc">
                          {cat.sharePercent}% of monthly spending
                        </div>
                      </div>
                      <div className="amount-expense">
                        {formatCurrency(cat.currentAmount)}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )
      )}
    </>
  );
}
