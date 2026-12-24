import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  createTransaction,
  deleteTransaction,
  fetchAccounts,
  fetchCategories,
  fetchTransactions,
} from '../api/client.js';
import { formatCurrency, formatLocalDate } from '../utils/format.js';

const TX_TYPES = [
  { value: 'EXPENSE', label: 'Expense' },
  { value: 'INCOME', label: 'Income' },
  { value: 'TRANSFER', label: 'Transfer' },
];

export function TransactionsPage() {
  const [accounts, setAccounts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [summary, setSummary] = useState({
    totalIncome: '0.00',
    totalExpense: '0.00',
    netCashFlow: '0.00',
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters
  const [filterType, setFilterType] = useState('');
  const [filterAccountId, setFilterAccountId] = useState('');
  const [search, setSearch] = useState('');

  // Form
  const [type, setType] = useState('EXPENSE');
  const [accountId, setAccountId] = useState('');
  const [transferAccountId, setTransferAccountId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [amount, setAmount] = useState('');
  const [occurredAt, setOccurredAt] = useState(() =>
    new Date().toISOString().slice(0, 16),
  );
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const filteredCategories = useMemo(
    () => categories.filter((c) => c.type === type),
    [categories, type],
  );

  const loadReferenceData = useCallback(async () => {
    const [accRes, catRes] = await Promise.all([
      fetchAccounts(),
      fetchCategories(),
    ]);
    const activeAccounts = accRes.accounts ?? [];
    const allCategories = catRes.categories ?? [];
    setAccounts(activeAccounts);
    setCategories(allCategories);

    if (activeAccounts.length > 0 && !accountId) {
      setAccountId(activeAccounts[0].id);
    }
    if (activeAccounts.length > 1 && !transferAccountId) {
      setTransferAccountId(activeAccounts[1].id);
    }
  }, [accountId, transferAccountId]);

  const loadTransactions = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchTransactions({
        type: filterType,
        accountId: filterAccountId,
        search,
      });
      setTransactions(data.transactions ?? []);
      setSummary(
        data.summary ?? {
          totalIncome: '0.00',
          totalExpense: '0.00',
          netCashFlow: '0.00',
        },
      );
    } catch (err) {
      setError(err.message || 'Failed to load transactions.');
    } finally {
      setLoading(false);
    }
  }, [filterType, filterAccountId, search]);

  useEffect(() => {
    loadReferenceData().catch((err) =>
      setError(err.message || 'Failed to load accounts or categories.'),
    );
  }, [loadReferenceData]);

  useEffect(() => {
    loadTransactions();
  }, [loadTransactions]);

  useEffect(() => {
    if (type !== 'TRANSFER') {
      const firstMatch = filteredCategories[0]?.id ?? '';
      if (!filteredCategories.some((c) => c.id === categoryId)) {
        setCategoryId(firstMatch);
      }
    }
  }, [type, filteredCategories, categoryId]);

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError('');

    if (!accountId) {
      setFormError('Please create or select an account first.');
      return;
    }
    if (!amount || Number(amount) <= 0) {
      setFormError('Amount must be greater than 0.');
      return;
    }
    if (type === 'TRANSFER' && (!transferAccountId || transferAccountId === accountId)) {
      setFormError('Choose a different destination account for a transfer.');
      return;
    }
    if (type !== 'TRANSFER' && !categoryId) {
      setFormError('Please select a category.');
      return;
    }

    setSubmitting(true);
    try {
      await createTransaction({
        type,
        accountId,
        transferAccountId: type === 'TRANSFER' ? transferAccountId : undefined,
        categoryId: type === 'TRANSFER' ? undefined : categoryId,
        amount: amount.trim(),
        occurredAt: occurredAt ? new Date(occurredAt).toISOString() : undefined,
        description: description.trim() || undefined,
      });
      setAmount('');
      setDescription('');
      await Promise.all([loadTransactions(), loadReferenceData()]);
    } catch (err) {
      setFormError(err.message || 'Could not record transaction.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id) {
    if (!window.confirm('Are you sure you want to delete this transaction?')) {
      return;
    }
    setError('');
    try {
      await deleteTransaction(id);
      await Promise.all([loadTransactions(), loadReferenceData()]);
    } catch (err) {
      setError(err.message || 'Could not delete transaction.');
    }
  }

  return (
    <>
      <section className="summary-strip" aria-label="Cash flow summary">
        <div className="meta-item">
          <div className="meta-label">Total Income (Filtered)</div>
          <div className="meta-value amount-income">
            +{formatCurrency(summary.totalIncome)}
          </div>
        </div>
        <div className="meta-item">
          <div className="meta-label">Total Expenses (Filtered)</div>
          <div className="meta-value amount-expense">
            -{formatCurrency(summary.totalExpense)}
          </div>
        </div>
        <div className="meta-item">
          <div className="meta-label">Net Cash Flow</div>
          <div className="meta-value">{formatCurrency(summary.netCashFlow)}</div>
        </div>
      </section>

      <section className="card" aria-labelledby="record-tx-heading">
        <div className="card-header">
          <div>
            <h3 id="record-tx-heading" className="card-title">
              Record Manual Entry
            </h3>
            <p className="card-description">
              Transfers move funds between your accounts without affecting income or
              expense totals.
            </p>
          </div>
          <div className="segmented-tabs" role="tablist" aria-label="Transaction type">
            {TX_TYPES.map((item) => (
              <button
                key={item.value}
                type="button"
                role="tab"
                aria-selected={type === item.value}
                className={`segmented-tab ${type === item.value ? 'active' : ''}`}
                onClick={() => setType(item.value)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {formError && (
          <div className="error-box" role="alert">
            {formError}
          </div>
        )}

        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          <div className="form-row">
            <div className="form-field">
              <label htmlFor="tx-account" className="form-label">
                {type === 'TRANSFER' ? 'From Account' : 'Account'}
              </label>
              <select
                id="tx-account"
                className="form-input"
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
              >
                {accounts.length === 0 && <option value="">No active accounts</option>}
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name} ({formatCurrency(acc.balance)})
                  </option>
                ))}
              </select>
            </div>

            {type === 'TRANSFER' ? (
              <div className="form-field">
                <label htmlFor="tx-dest-account" className="form-label">
                  To Account
                </label>
                <select
                  id="tx-dest-account"
                  className="form-input"
                  value={transferAccountId}
                  onChange={(e) => setTransferAccountId(e.target.value)}
                >
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name} ({formatCurrency(acc.balance)})
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="form-field">
                <label htmlFor="tx-category" className="form-label">
                  Category
                </label>
                <select
                  id="tx-category"
                  className="form-input"
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                >
                  {filteredCategories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="form-field">
              <label htmlFor="tx-amount" className="form-label">
                Amount (ETB)
              </label>
              <input
                id="tx-amount"
                type="number"
                min="0.01"
                step="0.01"
                className="form-input"
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-field">
              <label htmlFor="tx-date" className="form-label">
                Date & Time
              </label>
              <input
                id="tx-date"
                type="datetime-local"
                className="form-input"
                value={occurredAt}
                onChange={(e) => setOccurredAt(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label htmlFor="tx-desc" className="form-label">
                Description (Optional)
              </label>
              <input
                id="tx-desc"
                type="text"
                className="form-input"
                placeholder="e.g. Groceries at Shoa, Monthly rent, Telebirr top-up"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
          </div>

          <div>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting || accounts.length === 0}
            >
              {submitting ? 'Saving…' : `Save ${type.toLowerCase()}`}
            </button>
          </div>
        </form>
      </section>

      <section className="card" aria-labelledby="tx-list-heading">
        <div className="card-header">
          <div>
            <h3 id="tx-list-heading" className="card-title">
              Transaction History
            </h3>
            <p className="card-description">
              Filter by type, account, or description.
            </p>
          </div>
          <div className="filter-row">
            <select
              aria-label="Filter by type"
              className="form-input filter-control"
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
            >
              <option value="">All types</option>
              <option value="INCOME">Income</option>
              <option value="EXPENSE">Expense</option>
              <option value="TRANSFER">Transfer</option>
              <option value="BANK_DEPOSIT">Bank Deposit</option>
              <option value="BANK_WITHDRAWAL">Bank Withdrawal</option>
            </select>
            <select
              aria-label="Filter by account"
              className="form-input filter-control"
              value={filterAccountId}
              onChange={(e) => setFilterAccountId(e.target.value)}
            >
              <option value="">All accounts</option>
              {accounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.name}
                </option>
              ))}
            </select>
            <input
              type="search"
              aria-label="Search description"
              className="form-input filter-control"
              placeholder="Search notes…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        {error && (
          <div className="error-box" role="alert">
            {error}
          </div>
        )}

        {loading ? (
          <p className="card-description">Loading transactions…</p>
        ) : transactions.length === 0 ? (
          <p className="card-description">No matching transactions found.</p>
        ) : (
          <div className="table-wrap">
            <table className="tx-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Type</th>
                  <th>Account</th>
                  <th>Category / Details</th>
                  <th>Amount</th>
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {transactions.map((tx) => (
                  <tr key={tx.id}>
                    <td>{formatLocalDate(tx.occurredAt)}</td>
                    <td>
                      <span className="nav-badge">{tx.type}</span>
                    </td>
                    <td>
                      {tx.type === 'TRANSFER' && tx.transferAccount
                        ? `${tx.account?.bank?.name ? `${tx.account.bank.name} — ` : ''}${tx.account?.name} → ${tx.transferAccount?.bank?.name ? `${tx.transferAccount.bank.name} — ` : ''}${tx.transferAccount.name}`
                        : `${tx.account?.bank?.name ? `${tx.account.bank.name} — ` : ''}${tx.account?.name}`}
                    </td>
                    <td>
                      <div>
                        {tx.category?.name ||
                          (tx.type === 'TRANSFER'
                            ? 'Internal Transfer'
                            : tx.type === 'BANK_DEPOSIT'
                              ? 'Bank Deposit'
                              : tx.type === 'BANK_WITHDRAWAL'
                                ? 'Bank Withdrawal'
                                : '—')}
                      </div>
                      {(tx.description || tx.referenceNumber) && (
                        <div className="tx-desc">
                          {tx.description}
                          {tx.description && tx.referenceNumber ? ' · ' : ''}
                          {tx.referenceNumber ? `Ref: ${tx.referenceNumber}` : ''}
                        </div>
                      )}
                    </td>
                    <td
                      className={
                        tx.type === 'INCOME' || tx.type === 'BANK_DEPOSIT'
                          ? 'amount-income'
                          : tx.type === 'EXPENSE' || tx.type === 'BANK_WITHDRAWAL'
                            ? 'amount-expense'
                            : ''
                      }
                    >
                      {tx.type === 'INCOME' || tx.type === 'BANK_DEPOSIT'
                        ? '+'
                        : tx.type === 'EXPENSE' || tx.type === 'BANK_WITHDRAWAL'
                          ? '-'
                          : ''}
                      {formatCurrency(tx.amount)}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn-danger"
                        onClick={() => handleDelete(tx.id)}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
