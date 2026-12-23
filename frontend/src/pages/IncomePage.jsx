import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchAnalyticsOverview, fetchTransactions } from '../api/client.js';
import { PageBanner } from '../components/layout/PageBanner.jsx';
import { formatCurrency, formatLocalDate } from '../utils/format.js';
import { PAGE_IMAGES } from '../utils/pageImages.js';

export function IncomePage() {
  const [incomeList, setIncomeList] = useState([]);
  const [monthlyIncome, setMonthlyIncome] = useState('0.00');
  const [monthLabel, setMonthLabel] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadIncome = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [txRes, analyticsRes] = await Promise.all([
        fetchTransactions({ type: 'INCOME', limit: 50 }),
        fetchAnalyticsOverview(),
      ]);
      setIncomeList(txRes.transactions ?? []);
      setMonthlyIncome(analyticsRes.comparison?.income?.current ?? '0.00');
      setMonthLabel(analyticsRes.selectedMonthLabel ?? 'This month');
    } catch (err) {
      setError(err.message || 'Unable to load income.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadIncome();
  }, [loadIncome]);

  return (
    <>
      <PageBanner
        imageUrl={PAGE_IMAGES.income}
        eyebrow={monthLabel || 'Current Month'}
        title="Income"
        subtitle={`Received this month: ${loading ? '—' : formatCurrency(monthlyIncome)}`}
        headingId="income-heading"
        action={
          <Link to="/add-transaction?type=INCOME" className="btn btn-primary banner-cta">
            + Add Income
          </Link>
        }
      />

      {error && (
        <div className="error-box" role="alert">
          {error}
        </div>
      )}

      <section className="card" aria-labelledby="income-history-heading">
        <h2 id="income-history-heading" className="card-title">
          Income History
        </h2>

        {loading ? (
          <p className="card-description">Loading income entries…</p>
        ) : incomeList.length === 0 ? (
          <div className="empty-state">
            <p className="empty-state-text">
              No income recorded yet.
            </p>
            <Link to="/add-transaction?type=INCOME" className="btn btn-primary">
              Add Income
            </Link>
          </div>
        ) : (
          <ul className="simple-list">
            {incomeList.map((tx) => (
              <li className="simple-list-item" key={tx.id}>
                <div>
                  <div className="simple-item-title">
                    {tx.category?.name || 'Income'}
                  </div>
                  <div className="tx-desc">
                    {formatLocalDate(tx.occurredAt)} · {tx.account?.name}
                    {tx.description ? ` · ${tx.description}` : ''}
                  </div>
                </div>
                <div className="amount-income">+{formatCurrency(tx.amount)}</div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
