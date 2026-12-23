import { useCallback, useEffect, useState } from 'react';
import {
  createSavingsGoal,
  deleteSavingsGoal,
  depositToSavingsGoal,
  fetchAccounts,
  fetchSavingsGoals,
  updateSavingsGoal,
  withdrawFromSavingsGoal,
} from '../api/client.js';
import { PageBanner } from '../components/layout/PageBanner.jsx';
import { formatCurrency, formatLocalDate } from '../utils/format.js';
import { PAGE_IMAGES } from '../utils/pageImages.js';

export function SavingsPage() {
  const [goals, setGoals] = useState([]);
  const [recentTransactions, setRecentTransactions] = useState([]);
  const [summary, setSummary] = useState({
    totalSaved: '0.00',
    totalTarget: '0.00',
    activeCount: 0,
    completedCount: 0,
  });
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Create goal form
  const [name, setName] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [notes, setNotes] = useState('');
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState('');

  // Per-goal deposit/withdraw state
  const [activeGoalId, setActiveGoalId] = useState(null);
  const [movementDirection, setMovementDirection] = useState('DEPOSIT');
  const [movementAccountId, setMovementAccountId] = useState('');
  const [movementAmount, setMovementAmount] = useState('');
  const [movementNote, setMovementNote] = useState('');
  const [moving, setMoving] = useState(false);
  const [movementError, setMovementError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [savingsData, accountsData] = await Promise.all([
        fetchSavingsGoals(),
        fetchAccounts(),
      ]);
      setGoals(savingsData.goals ?? []);
      setRecentTransactions(savingsData.recentTransactions ?? []);
      setSummary(
        savingsData.summary ?? {
          totalSaved: '0.00',
          totalTarget: '0.00',
          activeCount: 0,
          completedCount: 0,
        },
      );
      const activeAccs = accountsData.accounts ?? [];
      setAccounts(activeAccs);
      if (activeAccs.length > 0 && !movementAccountId) {
        setMovementAccountId(activeAccs[0].id);
      }
    } catch (err) {
      setError(err.message || 'Failed to load savings goals.');
    } finally {
      setLoading(false);
    }
  }, [movementAccountId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleCreateGoal(event) {
    event.preventDefault();
    setFormError('');

    if (name.trim().length < 2) {
      setFormError('Goal name must be at least 2 characters.');
      return;
    }
    if (!targetAmount || Number(targetAmount) <= 0) {
      setFormError('Target amount must be greater than 0.');
      return;
    }

    setCreating(true);
    try {
      await createSavingsGoal({
        name: name.trim(),
        targetAmount: targetAmount.trim(),
        targetDate: targetDate || undefined,
        notes: notes.trim() || undefined,
      });
      setName('');
      setTargetAmount('');
      setTargetDate('');
      setNotes('');
      await loadData();
    } catch (err) {
      setFormError(err.message || 'Could not create savings goal.');
    } finally {
      setCreating(false);
    }
  }

  function openMovement(goalId, direction) {
    setActiveGoalId(goalId);
    setMovementDirection(direction);
    setMovementAmount('');
    setMovementNote('');
    setMovementError('');
  }

  async function handleMovementSubmit(event, goalId) {
    event.preventDefault();
    setMovementError('');

    if (!movementAccountId) {
      setMovementError('Please create or select an active account first.');
      return;
    }
    if (!movementAmount || Number(movementAmount) <= 0) {
      setMovementError('Amount must be greater than 0.');
      return;
    }

    setMoving(true);
    try {
      const payload = {
        accountId: movementAccountId,
        amount: movementAmount.trim(),
        description: movementNote.trim() || undefined,
      };
      if (movementDirection === 'DEPOSIT') {
        await depositToSavingsGoal(goalId, payload);
      } else {
        await withdrawFromSavingsGoal(goalId, payload);
      }
      setActiveGoalId(null);
      await loadData();
    } catch (err) {
      setMovementError(err.message || 'Could not complete savings movement.');
    } finally {
      setMoving(false);
    }
  }

  async function handleTogglePause(goal) {
    setError('');
    const nextStatus = goal.status === 'PAUSED' ? 'ACTIVE' : 'PAUSED';
    try {
      await updateSavingsGoal(goal.id, { status: nextStatus });
      await loadData();
    } catch (err) {
      setError(err.message || 'Could not update goal status.');
    }
  }

  async function handleDelete(goal) {
    setError('');
    try {
      await deleteSavingsGoal(goal.id);
      await loadData();
    } catch (err) {
      setError(err.message || 'Could not delete savings goal.');
    }
  }

  return (
    <>
      <PageBanner
        imageUrl={PAGE_IMAGES.savings}
        eyebrow="Savings & Goals"
        title={formatCurrency(summary.totalSaved)}
        subtitle="Set aside money for your future without counting savings as expenses."
        headingId="savings-banner-heading"
      />

      <section className="summary-strip" aria-label="Savings summary">
        <div className="meta-item">
          <div className="meta-label">Total Saved in Goals</div>
          <div className="meta-value amount-income">
            {formatCurrency(summary.totalSaved)}
          </div>
        </div>
        <div className="meta-item">
          <div className="meta-label">Combined Targets</div>
          <div className="meta-value">{formatCurrency(summary.totalTarget)}</div>
        </div>
        <div className="meta-item">
          <div className="meta-label">Active / Completed</div>
          <div className="meta-value">
            {summary.activeCount} active · {summary.completedCount} completed
          </div>
        </div>
      </section>

      <div className="card-grid">
        <section className="card" aria-labelledby="create-goal-heading">
          <div>
            <h3 id="create-goal-heading" className="card-title">
              New Savings Goal
            </h3>
            <p className="card-description">
              Savings deposits move money from an account into a goal without counting
              as an expense.
            </p>
          </div>

          {formError && (
            <div className="error-box" role="alert">
              {formError}
            </div>
          )}

          <form className="auth-form" onSubmit={handleCreateGoal} noValidate>
            <div className="form-field">
              <label htmlFor="goal-name" className="form-label">
                Goal Name
              </label>
              <input
                id="goal-name"
                type="text"
                className="form-input"
                placeholder="e.g. Emergency Fund, Laptop Upgrade"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="form-row">
              <div className="form-field">
                <label htmlFor="goal-target" className="form-label">
                  Target Amount (ETB)
                </label>
                <input
                  id="goal-target"
                  type="number"
                  min="1"
                  step="0.01"
                  className="form-input"
                  placeholder="50000.00"
                  value={targetAmount}
                  onChange={(e) => setTargetAmount(e.target.value)}
                  required
                />
              </div>

              <div className="form-field">
                <label htmlFor="goal-date" className="form-label">
                  Target Date (Optional)
                </label>
                <input
                  id="goal-date"
                  type="date"
                  className="form-input"
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                />
              </div>
            </div>

            <div className="form-field">
              <label htmlFor="goal-notes" className="form-label">
                Notes (Optional)
              </label>
              <input
                id="goal-notes"
                type="text"
                className="form-input"
                placeholder="Purpose or milestone notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={creating}
            >
              {creating ? 'Creating…' : 'Create Goal'}
            </button>
          </form>
        </section>

        <section className="card" aria-labelledby="goals-list-heading">
          <div>
            <h3 id="goals-list-heading" className="card-title">
              Your Savings Goals
            </h3>
            <p className="card-description">
              Deposit from or withdraw back to any active account.
            </p>
          </div>

          {error && (
            <div className="error-box" role="alert">
              {error}
            </div>
          )}

          {loading ? (
            <p className="card-description">Loading savings goals…</p>
          ) : goals.length === 0 ? (
            <p className="card-description">
              No savings goals yet. Create your first goal to start tracking progress.
            </p>
          ) : (
            <div className="goal-list">
              {goals.map((goal) => (
                <div className="goal-card" key={goal.id}>
                  <div className="goal-card-header">
                    <div>
                      <div className="account-title-row">
                        <strong>{goal.name}</strong>
                        <span className="nav-badge">{goal.status}</span>
                      </div>
                      <div className="tx-desc">
                        {formatCurrency(goal.currentAmount)} of{' '}
                        {formatCurrency(goal.targetAmount)} ({goal.progressPercent}%)
                      </div>
                    </div>
                    <div className="action-row">
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() => openMovement(goal.id, 'DEPOSIT')}
                      >
                        Deposit
                      </button>
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() => openMovement(goal.id, 'WITHDRAW')}
                      >
                        Withdraw
                      </button>
                      {goal.status !== 'COMPLETED' && (
                        <button
                          type="button"
                          className="btn-secondary"
                          onClick={() => handleTogglePause(goal)}
                        >
                          {goal.status === 'PAUSED' ? 'Resume' : 'Pause'}
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn-danger"
                        onClick={() => handleDelete(goal)}
                      >
                        Delete
                      </button>
                    </div>
                  </div>

                  <div
                    className="progress-track"
                    role="progressbar"
                    aria-valuenow={goal.progressPercent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  >
                    <div
                      className="progress-fill"
                      style={{ width: `${goal.progressPercent}%` }}
                    />
                  </div>

                  {activeGoalId === goal.id && (
                    <form
                      className="movement-form"
                      onSubmit={(e) => handleMovementSubmit(e, goal.id)}
                    >
                      {movementError && (
                        <div className="error-box" role="alert">
                          {movementError}
                        </div>
                      )}
                      <div className="form-row">
                        <div className="form-field">
                          <label className="form-label">
                            {movementDirection === 'DEPOSIT'
                              ? 'From Account'
                              : 'To Account'}
                          </label>
                          <select
                            className="form-input"
                            value={movementAccountId}
                            onChange={(e) => setMovementAccountId(e.target.value)}
                          >
                            {accounts.map((acc) => (
                              <option key={acc.id} value={acc.id}>
                                {acc.name} ({formatCurrency(acc.balance)})
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="form-field">
                          <label className="form-label">
                            {movementDirection === 'DEPOSIT'
                              ? 'Deposit Amount (ETB)'
                              : 'Withdraw Amount (ETB)'}
                          </label>
                          <input
                            type="number"
                            min="0.01"
                            step="0.01"
                            className="form-input"
                            value={movementAmount}
                            onChange={(e) => setMovementAmount(e.target.value)}
                            required
                          />
                        </div>
                        <div className="form-field">
                          <label className="form-label">Note (Optional)</label>
                          <input
                            type="text"
                            className="form-input"
                            value={movementNote}
                            onChange={(e) => setMovementNote(e.target.value)}
                          />
                        </div>
                      </div>
                      <div className="action-row">
                        <button
                          type="submit"
                          className="btn btn-primary"
                          disabled={moving}
                        >
                          {moving
                            ? 'Processing…'
                            : movementDirection === 'DEPOSIT'
                              ? 'Confirm Deposit'
                              : 'Confirm Withdrawal'}
                        </button>
                        <button
                          type="button"
                          className="btn-secondary"
                          onClick={() => setActiveGoalId(null)}
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <section className="card" aria-labelledby="savings-history-heading">
        <div>
          <h3 id="savings-history-heading" className="card-title">
            Recent Savings Activity
          </h3>
          <p className="card-description">
            Deposits and withdrawals linked to your savings goals.
          </p>
        </div>

        {recentTransactions.length === 0 ? (
          <p className="card-description">No savings deposits or withdrawals yet.</p>
        ) : (
          <div className="table-wrap">
            <table className="tx-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Action</th>
                  <th>Goal</th>
                  <th>Account</th>
                  <th>Amount</th>
                </tr>
              </thead>
              <tbody>
                {recentTransactions.map((tx) => (
                  <tr key={tx.id}>
                    <td>{formatLocalDate(tx.occurredAt)}</td>
                    <td>
                      <span className="nav-badge">
                        {tx.type === 'SAVINGS_DEPOSIT' ? 'Deposit' : 'Withdrawal'}
                      </span>
                    </td>
                    <td>{tx.savingsGoal?.name || '—'}</td>
                    <td>{tx.account?.name || '—'}</td>
                    <td
                      className={
                        tx.type === 'SAVINGS_DEPOSIT'
                          ? 'amount-income'
                          : 'amount-expense'
                      }
                    >
                      {formatCurrency(tx.amount)}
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
