import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  createAccount,
  deleteAccount,
  fetchAccounts,
  updateAccount,
} from '../api/client.js';
import { PageBanner } from '../components/layout/PageBanner.jsx';
import { formatCurrency } from '../utils/format.js';
import { PAGE_IMAGES } from '../utils/pageImages.js';

const ACCOUNT_TYPES = [
  { value: 'CASH', label: 'Cash' },
  { value: 'BANK', label: 'Bank' },
  { value: 'MOBILE_MONEY', label: 'Mobile Money' },
  { value: 'SAVINGS', label: 'Savings' },
  { value: 'OTHER', label: 'Other' },
];

const TYPE_LABEL = Object.fromEntries(
  ACCOUNT_TYPES.map((t) => [t.value, t.label]),
);

export function AccountsPage() {
  const [accounts, setAccounts] = useState([]);
  const [availableBalance, setAvailableBalance] = useState('0.00');
  const [savingsBalance, setSavingsBalance] = useState('0.00');
  const [totalMoney, setTotalMoney] = useState('0.00');
  const [includeArchived, setIncludeArchived] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [name, setName] = useState('');
  const [type, setType] = useState('CASH');
  const [initialBalance, setInitialBalance] = useState('0');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const loadAccounts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchAccounts({ includeArchived });
      setAccounts(data.accounts ?? []);
      setAvailableBalance(data.availableBalance ?? '0.00');
      setSavingsBalance(data.savingsBalance ?? '0.00');
      setTotalMoney(data.totalMoney ?? data.totalBalance ?? '0.00');
    } catch (err) {
      setError(err.message || 'Failed to load accounts.');
    } finally {
      setLoading(false);
    }
  }, [includeArchived]);

  useEffect(() => {
    loadAccounts();
  }, [loadAccounts]);

  async function handleCreate(event) {
    event.preventDefault();
    setFormError('');

    if (name.trim().length < 2) {
      setFormError('Account name must be at least 2 characters.');
      return;
    }

    setSubmitting(true);
    try {
      await createAccount({
        name: name.trim(),
        type,
        initialBalance: initialBalance.trim() || '0',
      });
      setName('');
      setType('CASH');
      setInitialBalance('0');
      await loadAccounts();
    } catch (err) {
      setFormError(err.message || 'Could not create account.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleArchive(account) {
    setError('');
    try {
      await updateAccount(account.id, { isArchived: !account.isArchived });
      await loadAccounts();
    } catch (err) {
      setError(err.message || 'Could not update account.');
    }
  }

  async function handleDelete(account) {
    setError('');
    try {
      await deleteAccount(account.id);
      await loadAccounts();
    } catch (err) {
      setError(err.message || 'Could not delete account.');
    }
  }

  const everydayAccounts = accounts.filter((a) => a.type !== 'SAVINGS');
  const savingsAccounts = accounts.filter((a) => a.type === 'SAVINGS');

  function renderAccountRow(acc) {
    return (
      <li className="phase-item" key={acc.id}>
        <div>
          <div className="account-title-row">
            <strong>{acc.name}</strong>
            <span className="nav-badge">
              {TYPE_LABEL[acc.type] ?? acc.type}
            </span>
            {acc.bank?.name && (
              <span className="nav-badge">{acc.bank.name}</span>
            )}
            {acc.accountNumberMasked && (
              <span className="tx-desc">{acc.accountNumberMasked}</span>
            )}
            {acc.isArchived && <span className="nav-badge">Archived</span>}
          </div>
          <div>
            <span>
              Current: <strong>{formatCurrency(acc.balance)}</strong> ·
              Initial: {formatCurrency(acc.initialBalance)}
            </span>
          </div>
        </div>
        <div className="action-row">
          <button
            type="button"
            className="btn-secondary"
            onClick={() => handleToggleArchive(acc)}
          >
            {acc.isArchived ? 'Restore' : 'Archive'}
          </button>
          <button
            type="button"
            className="btn-danger"
            onClick={() => handleDelete(acc)}
          >
            Delete
          </button>
        </div>
      </li>
    );
  }

  return (
    <>
      <PageBanner
        imageUrl={PAGE_IMAGES.accounts}
        eyebrow="My Accounts"
        title={formatCurrency(availableBalance)}
        subtitle="Available everyday balance across cash, regular bank, and mobile money accounts."
        headingId="accounts-summary-heading"
        action={
          <label className="checkbox-inline banner-checkbox">
            <input
              type="checkbox"
              checked={includeArchived}
              onChange={(e) => setIncludeArchived(e.target.checked)}
            />
            <span>Show archived</span>
          </label>
        }
      />

      <section className="summary-strip" aria-label="Account balance totals">
        <div className="summary-card">
          <div className="meta-label">Available Balance</div>
          <div className="summary-amount">{formatCurrency(availableBalance)}</div>
          <div className="tx-desc">Everyday spending accounts</div>
        </div>
        <div className="summary-card">
          <div className="meta-label">Total Savings</div>
          <div className="summary-amount amount-income">
            {formatCurrency(savingsBalance)}
          </div>
          <div className="tx-desc">Separate savings accounts</div>
        </div>
        <div className="summary-card">
          <div className="meta-label">Total Money</div>
          <div className="summary-amount">{formatCurrency(totalMoney)}</div>
          <div className="tx-desc">All active accounts combined</div>
        </div>
      </section>

      <div className="card-grid">
        <section className="card" aria-labelledby="add-account-heading">
          <div>
            <h3 id="add-account-heading" className="card-title">
              Add Account
            </h3>
            <p className="card-description">
              Track cash wallets, bank accounts, or mobile money (e.g. Telebirr).
            </p>
          </div>

          {formError && (
            <div className="error-box" role="alert">
              {formError}
            </div>
          )}

          <form className="auth-form" onSubmit={handleCreate} noValidate>
            <div className="form-field">
              <label htmlFor="acc-name" className="form-label">
                Account Name
              </label>
              <input
                id="acc-name"
                type="text"
                className="form-input"
                placeholder="e.g. CBE Main, Cash Wallet, Telebirr"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="form-row">
              <div className="form-field">
                <label htmlFor="acc-type" className="form-label">
                  Type
                </label>
                <select
                  id="acc-type"
                  className="form-input"
                  value={type}
                  onChange={(e) => setType(e.target.value)}
                >
                  {ACCOUNT_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-field">
                <label htmlFor="acc-initial" className="form-label">
                  Initial Balance (ETB)
                </label>
                <input
                  id="acc-initial"
                  type="number"
                  min="0"
                  step="0.01"
                  className="form-input"
                  value={initialBalance}
                  onChange={(e) => setInitialBalance(e.target.value)}
                />
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting}
            >
              {submitting ? 'Creating…' : 'Create Account'}
            </button>
          </form>
        </section>

        <section className="card" aria-labelledby="accounts-list-heading">
          <div className="card-header">
            <div>
              <h3 id="accounts-list-heading" className="card-title">
                Your Accounts
              </h3>
              <p className="card-description">
                {accounts.length} {accounts.length === 1 ? 'account' : 'accounts'} shown ·{' '}
                <Link to="/banks" className="text-link">Manage banks →</Link>
              </p>
            </div>
          </div>

          {error && (
            <div className="error-box" role="alert">
              {error}
            </div>
          )}

          {loading ? (
            <p className="card-description">Loading accounts…</p>
          ) : accounts.length === 0 ? (
            <p className="card-description">
              No accounts yet. Create your first account to start recording transactions.
            </p>
          ) : (
            <div className="goal-list">
              <div>
                <h4 className="meta-label">Everyday Accounts ({everydayAccounts.length})</h4>
                {everydayAccounts.length === 0 ? (
                  <p className="tx-desc">No everyday accounts yet.</p>
                ) : (
                  <ul className="phase-list">
                    {everydayAccounts.map(renderAccountRow)}
                  </ul>
                )}
              </div>

              <div>
                <h4 className="meta-label">Savings Accounts ({savingsAccounts.length})</h4>
                {savingsAccounts.length === 0 ? (
                  <p className="tx-desc">No savings accounts yet.</p>
                ) : (
                  <ul className="phase-list">
                    {savingsAccounts.map(renderAccountRow)}
                  </ul>
                )}
              </div>
            </div>
          )}
        </section>
      </div>
    </>
  );
}
