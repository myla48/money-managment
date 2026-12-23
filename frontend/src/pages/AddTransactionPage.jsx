import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  createTransaction,
  depositToSavingsGoal,
  fetchAccounts,
  fetchCategories,
  fetchSavingsGoals,
  withdrawFromSavingsGoal,
} from '../api/client.js';
import { PageBanner } from '../components/layout/PageBanner.jsx';
import { formatCurrency } from '../utils/format.js';
import { PAGE_IMAGES } from '../utils/pageImages.js';

const TYPES = [
  { value: 'EXPENSE', label: 'Expense' },
  { value: 'INCOME', label: 'Income' },
  { value: 'TRANSFER', label: 'Transfer' },
  { value: 'SAVINGS_DEPOSIT', label: 'Savings Deposit' },
  { value: 'SAVINGS_WITHDRAWAL', label: 'Savings Withdrawal' },
];

export function AddTransactionPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const initialType = useMemo(() => {
    const requested = searchParams.get('type');
    return TYPES.some((t) => t.value === requested) ? requested : 'EXPENSE';
  }, [searchParams]);

  const [type, setType] = useState(initialType);
  const [amount, setAmount] = useState('');
  const [accountId, setAccountId] = useState('');
  const [transferAccountId, setTransferAccountId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [customDetail, setCustomDetail] = useState('');
  const [savingsGoalId, setSavingsGoalId] = useState('');
  const [occurredAt, setOccurredAt] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [description, setDescription] = useState('');

  const [accounts, setAccounts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [goals, setGoals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [accRes, catRes, goalsRes] = await Promise.all([
        fetchAccounts(),
        fetchCategories(),
        fetchSavingsGoals(),
      ]);
      const activeAccs = accRes.accounts ?? [];
      const allCats = catRes.categories ?? [];
      const allGoals = goalsRes.goals ?? [];

      setAccounts(activeAccs);
      setCategories(allCats);
      setGoals(allGoals);

      if (activeAccs.length > 0 && !accountId) {
        setAccountId(activeAccs[0].id);
      }
      if (activeAccs.length > 1 && !transferAccountId) {
        setTransferAccountId(activeAccs[1].id);
      }
      if (allGoals.length > 0 && !savingsGoalId) {
        setSavingsGoalId(allGoals[0].id);
      }
    } catch (err) {
      setError(err.message || 'Unable to load accounts or categories.');
    } finally {
      setLoading(false);
    }
  }, [accountId, transferAccountId, savingsGoalId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const matchingCategories = useMemo(
    () => categories.filter((c) => c.type === type),
    [categories, type],
  );

  const selectedCategory = useMemo(
    () => matchingCategories.find((c) => c.id === categoryId) || null,
    [matchingCategories, categoryId],
  );

  const isOtherCategory =
    selectedCategory?.name === 'Other Expense' ||
    selectedCategory?.name === 'Other Income';

  useEffect(() => {
    if (type === 'INCOME' || type === 'EXPENSE') {
      if (!matchingCategories.some((c) => c.id === categoryId)) {
        setCategoryId(matchingCategories[0]?.id ?? '');
      }
    }
  }, [type, matchingCategories, categoryId]);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSuccess('');

    if (!accountId) {
      setError('Please create an account first.');
      return;
    }
    if (!amount || Number(amount) <= 0) {
      setError('Please enter an amount greater than 0.');
      return;
    }

    setSubmitting(true);
    try {
      const dateIso = occurredAt
        ? new Date(`${occurredAt}T12:00:00`).toISOString()
        : new Date().toISOString();

      if (type === 'SAVINGS_DEPOSIT' || type === 'SAVINGS_WITHDRAWAL') {
        if (!savingsGoalId) {
          setError('Please create a savings goal first.');
          setSubmitting(false);
          return;
        }
        const payload = {
          accountId,
          amount: amount.trim(),
          description: description.trim() || undefined,
          occurredAt: dateIso,
        };
        if (type === 'SAVINGS_DEPOSIT') {
          await depositToSavingsGoal(savingsGoalId, payload);
        } else {
          await withdrawFromSavingsGoal(savingsGoalId, payload);
        }
      } else if (type === 'TRANSFER') {
        if (!transferAccountId || transferAccountId === accountId) {
          setError('Please choose a different destination account.');
          setSubmitting(false);
          return;
        }
        await createTransaction({
          type,
          accountId,
          transferAccountId,
          amount: amount.trim(),
          occurredAt: dateIso,
          description: description.trim() || undefined,
        });
      } else {
        if (!categoryId) {
          setError('Please select a category.');
          setSubmitting(false);
          return;
        }
        if (isOtherCategory && !customDetail.trim()) {
          setError(
            `Please specify what this ${type === 'EXPENSE' ? 'expense' : 'income'} is for.`,
          );
          setSubmitting(false);
          return;
        }
        const combinedDescription = isOtherCategory
          ? description.trim()
            ? `${customDetail.trim()} — ${description.trim()}`
            : customDetail.trim()
          : description.trim() || undefined;

        await createTransaction({
          type,
          accountId,
          categoryId,
          amount: amount.trim(),
          occurredAt: dateIso,
          description: combinedDescription,
        });
      }

      setAmount('');
      setCustomDetail('');
      setDescription('');
      setSuccess('Transaction saved.');
      setTimeout(() => navigate('/'), 600);
    } catch (err) {
      setError(err.message || 'Could not save transaction.');
    } finally {
      setSubmitting(false);
    }
  }

  const isCategoryType = type === 'INCOME' || type === 'EXPENSE';
  const isTransfer = type === 'TRANSFER';
  const isSavings = type === 'SAVINGS_DEPOSIT' || type === 'SAVINGS_WITHDRAWAL';

  return (
    <>
      <PageBanner
        imageUrl={PAGE_IMAGES.addTransaction}
        eyebrow="Manual Entry"
        title="Add Transaction"
        subtitle="Record income, expenses, transfers, or savings in ETB."
        headingId="add-tx-heading"
      />

      <section className="card form-card" aria-labelledby="add-tx-heading">

      {!loading && accounts.length === 0 && (
        <div className="info-banner">
          You need at least one account before recording transactions.{' '}
          <Link to="/accounts" className="text-link">
            Create an account →
          </Link>
        </div>
      )}

      {error && (
        <div className="error-box" role="alert">
          {error}
        </div>
      )}

      {success && (
        <div className="success-box" role="status">
          {success}
        </div>
      )}

      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <div className="form-field">
          <label htmlFor="entry-type" className="form-label">
            Transaction Type
          </label>
          <select
            id="entry-type"
            className="form-input"
            value={type}
            onChange={(e) => {
              setType(e.target.value);
              setError('');
              setSuccess('');
            }}
          >
            {TYPES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </div>

        <div className="form-row">
          <div className="form-field">
            <label htmlFor="entry-amount" className="form-label">
              Amount (ETB)
            </label>
            <input
              id="entry-amount"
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

          <div className="form-field">
            <label htmlFor="entry-date" className="form-label">
              Date
            </label>
            <input
              id="entry-date"
              type="date"
              className="form-input"
              value={occurredAt}
              onChange={(e) => setOccurredAt(e.target.value)}
            />
          </div>
        </div>

        <div className="form-row">
          <div className="form-field">
            <label htmlFor="entry-account" className="form-label">
              {isTransfer
                ? 'From Account'
                : type === 'SAVINGS_WITHDRAWAL'
                  ? 'To Account'
                  : 'Account'}
            </label>
            <select
              id="entry-account"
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

          {isCategoryType && (
            <div className="form-field">
              <label htmlFor="entry-category" className="form-label">
                Category
              </label>
              <select
                id="entry-category"
                className="form-input"
                value={categoryId}
                onChange={(e) => {
                  setCategoryId(e.target.value);
                  setCustomDetail('');
                }}
              >
                {matchingCategories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {isTransfer && (
            <div className="form-field">
              <label htmlFor="entry-dest-account" className="form-label">
                To Account
              </label>
              <select
                id="entry-dest-account"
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
          )}

          {isSavings && (
            <div className="form-field">
              <label htmlFor="entry-goal" className="form-label">
                Savings Goal
              </label>
              <select
                id="entry-goal"
                className="form-input"
                value={savingsGoalId}
                onChange={(e) => setSavingsGoalId(e.target.value)}
              >
                {goals.length === 0 && <option value="">No savings goals</option>}
                {goals.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name} ({formatCurrency(g.currentAmount)})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="form-field">
          <label htmlFor="entry-desc" className="form-label">
            Description (Optional)
          </label>
          <input
            id="entry-desc"
            type="text"
            className="form-input"
            placeholder="Add a short note"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        {isCategoryType && isOtherCategory && (
          <div className="form-field">
            <label htmlFor="entry-other-detail" className="form-label">
              What is this {type === 'EXPENSE' ? 'expense' : 'income'} for?
            </label>
            <input
              id="entry-other-detail"
              type="text"
              className="form-input"
              placeholder={
                type === 'EXPENSE'
                  ? 'e.g. Gift, Haircut, Home repair'
                  : 'e.g. Bonus, Refund, Side gig'
              }
              value={customDetail}
              onChange={(e) => setCustomDetail(e.target.value)}
              required
            />
          </div>
        )}

        <div>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={submitting || accounts.length === 0}
          >
            {submitting ? 'Saving…' : 'Save Transaction'}
          </button>
        </div>
      </form>
    </section>
    </>
  );
}
