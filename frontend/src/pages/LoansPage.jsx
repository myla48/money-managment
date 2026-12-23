import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  createLoan,
  deleteLoan,
  fetchAccounts,
  fetchLoans,
  recordLoanRepayment,
} from '../api/client.js';
import { PageBanner } from '../components/layout/PageBanner.jsx';
import { formatCurrency, formatLocalDate } from '../utils/format.js';
import { PAGE_IMAGES } from '../utils/pageImages.js';

const STATUS_BADGE = {
  PENDING: { label: 'Pending', tone: 'neutral' },
  PARTIALLY_REPAID: { label: 'Partially Repaid', tone: 'neutral' },
  REPAID: { label: 'Repaid', tone: 'good' },
  OVERDUE: { label: 'Overdue', tone: 'bad' },
};

function LoanSectionForm({ direction, accounts, onCreated }) {
  const [personName, setPersonName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [amount, setAmount] = useState('');
  const [purpose, setPurpose] = useState('');
  const [loanDate, setLoanDate] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [dueDate, setDueDate] = useState('');
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? '');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (accounts.length > 0 && !accountId) {
      setAccountId(accounts[0].id);
    }
  }, [accounts, accountId]);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');

    if (personName.trim().length < 2) {
      setError("Please enter the person's full name.");
      return;
    }
    if (!amount || Number(amount) <= 0) {
      setError('Amount must be greater than 0.');
      return;
    }
    if (!accountId) {
      setError('Please create or select an active account first.');
      return;
    }

    setSubmitting(true);
    try {
      await createLoan({
        direction,
        personName: personName.trim(),
        phoneNumber: phoneNumber.trim() || undefined,
        amount: amount.trim(),
        purpose: purpose.trim() || undefined,
        loanDate: loanDate
          ? new Date(`${loanDate}T12:00:00`).toISOString()
          : undefined,
        dueDate: dueDate
          ? new Date(`${dueDate}T12:00:00`).toISOString()
          : undefined,
        accountId,
        notes: notes.trim() || undefined,
      });
      setPersonName('');
      setPhoneNumber('');
      setAmount('');
      setPurpose('');
      setDueDate('');
      setNotes('');
      await onCreated();
    } catch (err) {
      setError(err.message || 'Could not save record.');
    } finally {
      setSubmitting(false);
    }
  }

  const isLent = direction === 'LENT';

  return (
    <form className="auth-form" onSubmit={handleSubmit} noValidate>
      {error && (
        <div className="error-box" role="alert">
          {error}
        </div>
      )}

      <div className="form-row">
        <div className="form-field">
          <label className="form-label">Person&apos;s Full Name</label>
          <input
            type="text"
            className="form-input"
            placeholder="Full name"
            value={personName}
            onChange={(e) => setPersonName(e.target.value)}
            required
          />
        </div>
        <div className="form-field">
          <label className="form-label">Phone Number (Optional)</label>
          <input
            type="tel"
            className="form-input"
            placeholder="e.g. 0911..."
            value={phoneNumber}
            onChange={(e) => setPhoneNumber(e.target.value)}
          />
        </div>
      </div>

      <div className="form-row">
        <div className="form-field">
          <label className="form-label">
            {isLent ? 'Amount Lent (ETB)' : 'Amount Borrowed (ETB)'}
          </label>
          <input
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
          <label className="form-label">
            {isLent ? 'Paid From Account' : 'Received Into Account'}
          </label>
          <select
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
      </div>

      <div className="form-row">
        <div className="form-field">
          <label className="form-label">
            {isLent ? 'Date Lent' : 'Date Borrowed'}
          </label>
          <input
            type="date"
            className="form-input"
            value={loanDate}
            onChange={(e) => setLoanDate(e.target.value)}
          />
        </div>
        <div className="form-field">
          <label className="form-label">Expected Repayment Date</label>
          <input
            type="date"
            className="form-input"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
          />
        </div>
      </div>

      <div className="form-row">
        <div className="form-field">
          <label className="form-label">Purpose / Reason</label>
          <input
            type="text"
            className="form-input"
            placeholder="e.g. Emergency support, business stock"
            value={purpose}
            onChange={(e) => setPurpose(e.target.value)}
          />
        </div>
        <div className="form-field">
          <label className="form-label">Notes (Optional)</label>
          <input
            type="text"
            className="form-input"
            placeholder="Any extra details"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>
      </div>

      <div>
        <button
          type="submit"
          className="btn btn-primary"
          disabled={submitting || accounts.length === 0}
        >
          {submitting
            ? 'Saving…'
            : isLent
              ? 'Record Money Lent'
              : 'Record Money Borrowed'}
        </button>
      </div>
    </form>
  );
}

export function LoansPage() {
  const [loans, setLoans] = useState([]);
  const [summary, setSummary] = useState({
    totalLentOutstanding: '0.00',
    totalBorrowedOutstanding: '0.00',
    overdueCount: 0,
    upcomingCount: 0,
  });
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Inline repayment state
  const [repayingLoanId, setRepayingLoanId] = useState(null);
  const [repayAccountId, setRepayAccountId] = useState('');
  const [repayAmount, setRepayAmount] = useState('');
  const [repayDate, setRepayDate] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [repayNotes, setRepayNotes] = useState('');
  const [repaying, setRepaying] = useState(false);
  const [repayError, setRepayError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [loansRes, accsRes] = await Promise.all([
        fetchLoans(),
        fetchAccounts(),
      ]);
      setLoans(loansRes.loans ?? []);
      setSummary(
        loansRes.summary ?? {
          totalLentOutstanding: '0.00',
          totalBorrowedOutstanding: '0.00',
          overdueCount: 0,
          upcomingCount: 0,
        },
      );
      const activeAccs = accsRes.accounts ?? [];
      setAccounts(activeAccs);
      if (activeAccs.length > 0 && !repayAccountId) {
        setRepayAccountId(activeAccs[0].id);
      }
    } catch (err) {
      setError(err.message || 'Unable to load loans and debts.');
    } finally {
      setLoading(false);
    }
  }, [repayAccountId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const lentLoans = useMemo(
    () => loans.filter((l) => l.direction === 'LENT'),
    [loans],
  );
  const borrowedLoans = useMemo(
    () => loans.filter((l) => l.direction === 'BORROWED'),
    [loans],
  );

  function openRepayment(loan) {
    setRepayingLoanId(loan.id);
    setRepayAmount(loan.remainingAmount);
    setRepayNotes('');
    setRepayError('');
    setRepayAccountId(loan.accountId || accounts[0]?.id || '');
  }

  async function handleRepaySubmit(event, loanId) {
    event.preventDefault();
    setRepayError('');

    if (!repayAccountId) {
      setRepayError('Please select an account.');
      return;
    }
    if (!repayAmount || Number(repayAmount) <= 0) {
      setRepayError('Repayment amount must be greater than 0.');
      return;
    }

    setRepaying(true);
    try {
      await recordLoanRepayment(loanId, {
        accountId: repayAccountId,
        amount: repayAmount.trim(),
        repaidAt: repayDate
          ? new Date(`${repayDate}T12:00:00`).toISOString()
          : undefined,
        notes: repayNotes.trim() || undefined,
      });
      setRepayingLoanId(null);
      await loadData();
    } catch (err) {
      setRepayError(err.message || 'Could not record repayment.');
    } finally {
      setRepaying(false);
    }
  }

  async function handleDelete(loan) {
    if (
      !window.confirm(
        `Delete this record for ${loan.personName}? Its linked loan transactions will also be removed.`,
      )
    ) {
      return;
    }
    setError('');
    try {
      await deleteLoan(loan.id);
      await loadData();
    } catch (err) {
      setError(err.message || 'Could not delete record.');
    }
  }

  function renderLoanList(items, emptyText) {
    if (loading) {
      return (
        <div className="loading-row">
          <span className="spinner" aria-hidden="true" />
          <span>Loading records…</span>
        </div>
      );
    }
    if (items.length === 0) {
      return <p className="card-description">{emptyText}</p>;
    }

    return (
      <div className="goal-list">
        {items.map((loan) => {
          const badge = STATUS_BADGE[loan.status] ?? STATUS_BADGE.PENDING;
          const isLent = loan.direction === 'LENT';
          const isRepaid = loan.status === 'REPAID';

          return (
            <div className="goal-card" key={loan.id}>
              <div className="goal-card-header">
                <div>
                  <div className="account-title-row">
                    <strong>{loan.personName}</strong>
                    {loan.phoneNumber && (
                      <span className="tx-desc">{loan.phoneNumber}</span>
                    )}
                    <span className={`delta-pill ${badge.tone}`}>
                      {badge.label}
                    </span>
                  </div>
                  <div className="tx-desc">
                    {isLent ? 'Lent' : 'Borrowed'}:{' '}
                    <strong>{formatCurrency(loan.principalAmount)}</strong> ·
                    Repaid: {formatCurrency(loan.repaidAmount)} · Remaining:{' '}
                    <strong>{formatCurrency(loan.remainingAmount)}</strong>
                  </div>
                  <div className="tx-desc">
                    Account: {loan.account?.name} · Date:{' '}
                    {formatLocalDate(loan.loanDate)}
                    {loan.dueDate ? ` · Due: ${formatLocalDate(loan.dueDate)}` : ''}
                    {loan.purpose ? ` · ${loan.purpose}` : ''}
                  </div>
                </div>

                <div className="action-row">
                  {!isRepaid && (
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => openRepayment(loan)}
                    >
                      {isLent ? 'Record Repayment' : 'Pay Back'}
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn-danger"
                    onClick={() => handleDelete(loan)}
                  >
                    Delete
                  </button>
                </div>
              </div>

              {loan.repayments?.length > 0 && (
                <div className="tx-desc">
                  <strong>Repayment history:</strong>{' '}
                  {loan.repayments
                    .map(
                      (r) =>
                        `${formatCurrency(r.amount)} (${formatLocalDate(r.repaidAt)} via ${r.account?.name})`,
                    )
                    .join(' · ')}
                </div>
              )}

              {repayingLoanId === loan.id && (
                <form
                  className="movement-form"
                  onSubmit={(e) => handleRepaySubmit(e, loan.id)}
                >
                  {repayError && (
                    <div className="error-box" role="alert">
                      {repayError}
                    </div>
                  )}
                  <div className="form-row">
                    <div className="form-field">
                      <label className="form-label">
                        {isLent ? 'Deposit Into Account' : 'Pay From Account'}
                      </label>
                      <select
                        className="form-input"
                        value={repayAccountId}
                        onChange={(e) => setRepayAccountId(e.target.value)}
                      >
                        {accounts.map((acc) => (
                          <option key={acc.id} value={acc.id}>
                            {acc.name} ({formatCurrency(acc.balance)})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="form-field">
                      <label className="form-label">Amount (ETB)</label>
                      <input
                        type="number"
                        min="0.01"
                        step="0.01"
                        className="form-input"
                        value={repayAmount}
                        onChange={(e) => setRepayAmount(e.target.value)}
                        required
                      />
                    </div>
                    <div className="form-field">
                      <label className="form-label">Date</label>
                      <input
                        type="date"
                        className="form-input"
                        value={repayDate}
                        onChange={(e) => setRepayDate(e.target.value)}
                      />
                    </div>
                    <div className="form-field">
                      <label className="form-label">Notes (Optional)</label>
                      <input
                        type="text"
                        className="form-input"
                        value={repayNotes}
                        onChange={(e) => setRepayNotes(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="action-row">
                    <button
                      type="submit"
                      className="btn btn-primary"
                      disabled={repaying}
                    >
                      {repaying ? 'Saving…' : 'Confirm Repayment'}
                    </button>
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => setRepayingLoanId(null)}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <>
      <PageBanner
        imageUrl={PAGE_IMAGES.loans}
        eyebrow="Loans & Debts"
        title="Borrowing & Lending"
        subtitle="Track money people owe you and money you owe others without distorting income or expenses."
        headingId="loans-heading"
      />

      <section className="summary-grid-4" aria-label="Loans and debts summary">
        <div className="summary-card">
          <div className="meta-label">People Owe Me</div>
          <div className="summary-amount amount-income">
            {formatCurrency(summary.totalLentOutstanding)}
          </div>
          <div className="tx-desc">Outstanding lent</div>
        </div>
        <div className="summary-card">
          <div className="meta-label">I Owe Others</div>
          <div className="summary-amount amount-expense">
            {formatCurrency(summary.totalBorrowedOutstanding)}
          </div>
          <div className="tx-desc">Outstanding borrowed</div>
        </div>
        <div className="summary-card">
          <div className="meta-label">Upcoming Repayments</div>
          <div className="summary-amount">{summary.upcomingCount}</div>
          <div className="tx-desc">Due within 14 days</div>
        </div>
        <div className="summary-card">
          <div className="meta-label">Overdue Loans</div>
          <div className="summary-amount amount-expense">
            {summary.overdueCount}
          </div>
          <div className="tx-desc">Past due date</div>
        </div>
      </section>

      {error && (
        <div className="error-box" role="alert">
          {error}
        </div>
      )}

      <div className="card-grid">
        <section className="card" aria-labelledby="lent-section-heading">
          <div>
            <h2 id="lent-section-heading" className="card-title">
              Money I Lent (People Owe Me)
            </h2>
            <p className="card-description">
              Lending reduces the selected account; repayments increase it.
            </p>
          </div>
          <LoanSectionForm
            direction="LENT"
            accounts={accounts}
            onCreated={loadData}
          />
          {renderLoanList(lentLoans, 'No money lent recorded yet.')}
        </section>

        <section className="card" aria-labelledby="borrowed-section-heading">
          <div>
            <h2 id="borrowed-section-heading" className="card-title">
              Money I Borrowed (I Owe Others)
            </h2>
            <p className="card-description">
              Borrowing increases the selected account; repayments reduce it.
            </p>
          </div>
          <LoanSectionForm
            direction="BORROWED"
            accounts={accounts}
            onCreated={loadData}
          />
          {renderLoanList(borrowedLoans, 'No borrowed money recorded yet.')}
        </section>
      </div>
    </>
  );
}
