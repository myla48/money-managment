import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchTransactions } from '../api/client.js';
import { PageBanner } from '../components/layout/PageBanner.jsx';
import {
  formatCurrency,
  formatFullDate,
  getAddisTodayBounds,
} from '../utils/format.js';
import { PAGE_IMAGES } from '../utils/pageImages.js';

export function TodaySpendingPage() {
  const [expenses, setExpenses] = useState([]);
  const [totalSpent, setTotalSpent] = useState('0.00');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadToday = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const bounds = getAddisTodayBounds();
      const data = await fetchTransactions({
        type: 'EXPENSE',
        from: bounds.from,
        to: bounds.to,
        limit: 100,
      });
      setExpenses(data.transactions ?? []);
      setTotalSpent(data.summary?.totalExpense ?? '0.00');
    } catch (err) {
      setError(err.message || "Unable to load today's spending.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadToday();
  }, [loadToday]);

  return (
    <>
      <PageBanner
        imageUrl={PAGE_IMAGES.today}
        eyebrow={formatFullDate()}
        title="Today's Spending"
        subtitle={`Total spent today: ${loading ? '—' : formatCurrency(totalSpent)}`}
        headingId="today-heading"
        action={
          <Link to="/add-transaction" className="btn btn-primary banner-cta">
            + Add Expense
          </Link>
        }
      />

      {error && (
        <div className="error-box" role="alert">
          {error}
        </div>
      )}

      <section className="card" aria-labelledby="today-list-heading">
        <h2 id="today-list-heading" className="card-title">
          Today&apos;s Expenses
        </h2>

        {loading ? (
          <p className="card-description">Loading today&apos;s expenses…</p>
        ) : expenses.length === 0 ? (
          <div className="empty-state">
            <p className="empty-state-text">
              No expenses recorded today.
            </p>
            <Link to="/add-transaction" className="btn btn-primary">
              Add Transaction
            </Link>
          </div>
        ) : (
          <ul className="simple-list">
            {expenses.map((tx) => (
              <li className="simple-list-item" key={tx.id}>
                <div>
                  <div className="simple-item-title">
                    {tx.category?.name || 'Uncategorized'}
                  </div>
                  <div className="tx-desc">
                    {tx.account?.name}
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
    </>
  );
}
