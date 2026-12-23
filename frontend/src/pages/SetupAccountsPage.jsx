import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { fetchAccounts, setupAccounts } from '../api/client.js';
import { PageBanner } from '../components/layout/PageBanner.jsx';
import { PAGE_IMAGES } from '../utils/pageImages.js';

const STARTER_SLOTS = [
  {
    key: 'bank',
    enabled: true,
    type: 'BANK',
    label: 'Regular Bank Account',
    name: 'Main Bank Account',
    initialBalance: '',
    placeholder: 'e.g. CBE Checking',
  },
  {
    key: 'cash',
    enabled: true,
    type: 'CASH',
    label: 'Cash Account',
    name: 'Cash Wallet',
    initialBalance: '',
    placeholder: 'e.g. Cash Wallet',
  },
  {
    key: 'mobile',
    enabled: false,
    type: 'MOBILE_MONEY',
    label: 'Mobile Money Account',
    name: 'Telebirr',
    initialBalance: '',
    placeholder: 'e.g. Telebirr',
  },
  {
    key: 'savings',
    enabled: false,
    type: 'SAVINGS',
    label: 'Separate Savings Bank Account',
    name: 'Savings Account',
    initialBalance: '',
    placeholder: 'e.g. Bank Savings',
  },
];

export function SetupAccountsPage() {
  const navigate = useNavigate();
  const [rows, setRows] = useState(STARTER_SLOTS);
  const [checkingExisting, setCheckingExisting] = useState(true);
  const [hasExistingAccounts, setHasExistingAccounts] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchAccounts({ includeArchived: true })
      .then((res) => {
        if ((res.accounts ?? []).length > 0) {
          setHasExistingAccounts(true);
        }
      })
      .catch(() => {})
      .finally(() => setCheckingExisting(false));
  }, []);

  function updateRow(key, field, value) {
    setRows((prev) =>
      prev.map((row) => (row.key === key ? { ...row, [field]: value } : row)),
    );
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');

    const selected = rows.filter((r) => r.enabled);
    if (selected.length === 0) {
      setError('Please select at least one account to set up.');
      return;
    }

    const payload = selected.map((r) => ({
      name: r.name.trim(),
      type: r.type,
      initialBalance: r.initialBalance.trim() || '0',
    }));

    setSubmitting(true);
    try {
      await setupAccounts(payload);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message || 'Unable to save starting accounts.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <PageBanner
        imageUrl={PAGE_IMAGES.accounts}
        eyebrow="First-Time Setup"
        title="Set Up Your Starting Accounts"
        subtitle="Enter your current balances as opening balances. They are never counted as income."
        headingId="setup-heading"
      />

      <section className="card form-card">
        {checkingExisting ? (
          <div className="loading-row">
            <span className="spinner" aria-hidden="true" />
            <span>Checking your accounts…</span>
          </div>
        ) : hasExistingAccounts ? (
          <div className="empty-state">
            <p className="empty-state-text">
              Your initial accounts are already set up. You can add more accounts
              anytime from My Accounts.
            </p>
            <Link to="/accounts" className="btn btn-primary">
              Go to My Accounts
            </Link>
          </div>
        ) : (
          <form className="auth-form" onSubmit={handleSubmit} noValidate>
            {error && (
              <div className="error-box" role="alert">
                {error}
              </div>
            )}

            <div className="info-banner">
              Opening balances set your starting point. Future deposits, income,
              expenses, and transfers will update each account automatically.
            </div>

            {rows.map((row) => (
              <div className="goal-card" key={row.key}>
                <label className="checkbox-inline">
                  <input
                    type="checkbox"
                    checked={row.enabled}
                    onChange={(e) => updateRow(row.key, 'enabled', e.target.checked)}
                  />
                  <strong>{row.label}</strong>
                </label>

                {row.enabled && (
                  <div className="form-row">
                    <div className="form-field">
                      <label htmlFor={`setup-name-${row.key}`} className="form-label">
                        Account Name
                      </label>
                      <input
                        id={`setup-name-${row.key}`}
                        type="text"
                        className="form-input"
                        placeholder={row.placeholder}
                        value={row.name}
                        onChange={(e) => updateRow(row.key, 'name', e.target.value)}
                        required
                      />
                    </div>
                    <div className="form-field">
                      <label htmlFor={`setup-bal-${row.key}`} className="form-label">
                        Opening Balance (ETB)
                      </label>
                      <input
                        id={`setup-bal-${row.key}`}
                        type="number"
                        min="0"
                        step="0.01"
                        className="form-input"
                        placeholder="0.00"
                        value={row.initialBalance}
                        onChange={(e) =>
                          updateRow(row.key, 'initialBalance', e.target.value)
                        }
                      />
                    </div>
                  </div>
                )}
              </div>
            ))}

            <div className="action-row">
              <button
                type="submit"
                className="btn btn-primary"
                disabled={submitting}
              >
                {submitting ? 'Saving…' : 'Save Starting Accounts'}
              </button>
              <Link to="/" className="btn-secondary">
                Skip for now
              </Link>
            </div>
          </form>
        )}
      </section>
    </>
  );
}
