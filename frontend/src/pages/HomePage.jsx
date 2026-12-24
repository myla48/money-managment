import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  fetchAccounts,
  fetchAnalyticsOverview,
  fetchBanks,
  fetchLoans,
  fetchTransactions,
} from '../api/client.js';
import { PageBanner } from '../components/layout/PageBanner.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import {
  formatCurrency,
  formatFullDate,
  formatLocalDate,
  getAddisTodayBounds,
} from '../utils/format.js';
import { PAGE_IMAGES } from '../utils/pageImages.js';

function getComparisonSummary(analytics) {
  const expense = analytics?.comparison?.expense;
  if (!expense) return null;

  const diff = Number(expense.delta?.amount ?? 0);
  const prevLabel = analytics.previousMonthLabel;
  const periodNote = analytics.isPartialMonthComparison
    ? `first ${analytics.elapsedDays} day${analytics.elapsedDays === 1 ? '' : 's'} of ${prevLabel}`
    : prevLabel;

  if (Number(expense.current) === 0 && Number(expense.previous) === 0) {
    return {
      tone: 'neutral',
      headline: 'No spending recorded yet for this comparison period.',
      detail: `Comparing against ${periodNote}.`,
    };
  }

  if (diff > 0) {
    return {
      tone: 'bad',
      headline: `Spending increased by ${formatCurrency(diff)}`,
      detail: `Compared to the ${periodNote} (${expense.delta.percentChange !== null ? `+${expense.delta.percentChange}%` : 'new spending'}).`,
    };
  }

  if (diff < 0) {
    return {
      tone: 'good',
      headline: `Spending decreased by ${formatCurrency(Math.abs(diff))}`,
      detail: `Compared to the ${periodNote} (${expense.delta.percentChange}%).`,
    };
  }

  return {
    tone: 'neutral',
    headline: 'Spending is unchanged',
    detail: `Same total as the ${periodNote}.`,
  };
}

export function HomePage() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [hasAccounts, setHasAccounts] = useState(true);
  const [availableBalance, setAvailableBalance] = useState('0.00');
  const [bankBalance, setBankBalance] = useState('0.00');
  const [cashBalance, setCashBalance] = useState('0.00');
  const [savingsBalance, setSavingsBalance] = useState('0.00');
  const [totalMoney, setTotalMoney] = useState('0.00');
  const [otherAccounts, setOtherAccounts] = useState([]);
  const [banksList, setBanksList] = useState([]);
  const [incomeToday, setIncomeToday] = useState('0.00');
  const [spentToday, setSpentToday] = useState('0.00');
  const [spentThisMonth, setSpentThisMonth] = useState('0.00');
  const [incomeThisMonth, setIncomeThisMonth] = useState('0.00');
  const [recentTransactions, setRecentTransactions] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [loansData, setLoansData] = useState(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const todayBounds = getAddisTodayBounds();
      const [
        accountsRes,
        banksRes,
        todayExpenseRes,
        todayIncomeRes,
        recentRes,
        analyticsRes,
        loansRes,
      ] = await Promise.all([
        fetchAccounts({ includeArchived: true }),
        fetchBanks({ includeArchived: false }),
        fetchTransactions({
          type: 'EXPENSE',
          from: todayBounds.from,
          to: todayBounds.to,
          limit: 1,
        }),
        fetchTransactions({
          type: 'INCOME',
          from: todayBounds.from,
          to: todayBounds.to,
          limit: 1,
        }),
        fetchTransactions({ limit: 5 }),
        fetchAnalyticsOverview(),
        fetchLoans(),
      ]);

      const allAccs = accountsRes.accounts ?? [];
      setHasAccounts(allAccs.length > 0);
      setAvailableBalance(accountsRes.availableBalance ?? '0.00');
      setBankBalance(accountsRes.bankBalance ?? '0.00');
      setCashBalance(accountsRes.cashBalance ?? '0.00');
      setSavingsBalance(accountsRes.savingsBalance ?? '0.00');
      setTotalMoney(accountsRes.totalMoney ?? accountsRes.totalBalance ?? '0.00');
      setOtherAccounts(allAccs.filter((a) => !a.isArchived && !a.bankId));
      setBanksList(banksRes.banks ?? []);
      setSpentToday(todayExpenseRes.summary?.totalExpense ?? '0.00');
      setIncomeToday(todayIncomeRes.summary?.totalIncome ?? '0.00');
      setSpentThisMonth(analyticsRes.comparison?.expense?.current ?? '0.00');
      setIncomeThisMonth(analyticsRes.comparison?.income?.current ?? '0.00');
      setRecentTransactions(recentRes.transactions ?? []);
      setAnalytics(analyticsRes);
      setLoansData(loansRes);
    } catch (err) {
      setError(err.message || 'Unable to load your financial overview.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const comparison = getComparisonSummary(analytics);
  const firstName = user?.name?.split(' ')[0] || 'there';

  return (
    <>
      <PageBanner
        imageUrl={PAGE_IMAGES.dashboard}
        eyebrow={formatFullDate()}
        title={`Welcome back, ${firstName}`}
        subtitle="Here is your money overview."
        headingId="welcome-heading"
        action={
          <Link to="/add-transaction" className="btn btn-primary banner-cta">
            + Add Transaction
          </Link>
        }
      />

      {error && (
        <div className="error-box" role="alert">
          {error}
        </div>
      )}

      {!loading && !hasAccounts && (
        <section className="card" aria-labelledby="first-setup-heading">
          <div className="card-header">
            <div>
              <h2 id="first-setup-heading" className="card-title">
                Set Up Your Starting Accounts
              </h2>
              <p className="card-description">
                Add your existing bank, cash, mobile money, or savings accounts with
                their opening balances (not counted as income).
              </p>
            </div>
            <Link to="/setup" className="btn btn-primary">
              Start Account Setup
            </Link>
          </div>
        </section>
      )}

      <section className="summary-grid-4" aria-label="Account balances">
        <div className="summary-card">
          <div className="meta-label">Total Money</div>
          <div className="summary-amount">
            {loading ? '—' : formatCurrency(totalMoney)}
          </div>
          <div className="tx-desc">All active accounts combined</div>
        </div>

        <div className="summary-card">
          <div className="meta-label">Total Bank Balance</div>
          <div className="summary-amount">
            {loading ? '—' : formatCurrency(bankBalance)}
          </div>
          <div className="tx-desc">Checking, current &amp; bank savings</div>
        </div>

        <div className="summary-card">
          <div className="meta-label">Total Cash Balance</div>
          <div className="summary-amount">
            {loading ? '—' : formatCurrency(cashBalance)}
          </div>
          <div className="tx-desc">Cash wallets on hand</div>
        </div>

        <div className="summary-card">
          <div className="meta-label">Total Savings Account Balance</div>
          <div className="summary-amount amount-income">
            {loading ? '—' : formatCurrency(savingsBalance)}
          </div>
          <div className="tx-desc">
            Everyday available: {loading ? '—' : formatCurrency(availableBalance)}
          </div>
        </div>
      </section>

      <section className="summary-grid-4" aria-label="Cash flow overview">
        <div className="summary-card">
          <div className="meta-label">Today&apos;s Spending</div>
          <div className="summary-amount amount-expense">
            {loading ? '—' : formatCurrency(spentToday)}
          </div>
          <div className="tx-desc">Expenses recorded today</div>
        </div>

        <div className="summary-card">
          <div className="meta-label">Monthly Spending</div>
          <div className="summary-amount amount-expense">
            {loading ? '—' : formatCurrency(spentThisMonth)}
          </div>
          <div className="tx-desc">
            {analytics?.selectedMonthLabel || 'Current month'}
          </div>
        </div>

        <div className="summary-card">
          <div className="meta-label">Monthly Income</div>
          <div className="summary-amount amount-income">
            {loading ? '—' : formatCurrency(incomeThisMonth)}
          </div>
          <div className="tx-desc">
            {analytics?.selectedMonthLabel || 'Current month'}
          </div>
        </div>

        <div className="summary-card">
          <div className="meta-label">Today&apos;s Income</div>
          <div className="summary-amount amount-income">
            {loading ? '—' : formatCurrency(incomeToday)}
          </div>
          <div className="tx-desc">New income today</div>
        </div>
      </section>

      {!loading && (banksList.length > 0 || otherAccounts.length > 0) && (
        <section className="card" aria-labelledby="bank-breakdown-heading">
          <div className="card-header">
            <div>
              <h2 id="bank-breakdown-heading" className="card-title">
                Balances by Bank &amp; Account
              </h2>
              <p className="card-description">
                Actual account balances (separate from savings goals).
              </p>
            </div>
            <Link to="/banks" className="text-link">
              Manage banks →
            </Link>
          </div>
          <div className="bank-breakdown-grid">
            {banksList.map((bank) => (
              <div className="bank-breakdown-card" key={bank.id}>
                <div className="bank-breakdown-head">
                  <strong>{bank.name}</strong>
                  <strong>{formatCurrency(bank.totalBalance)}</strong>
                </div>
                {bank.accounts.length === 0 ? (
                  <p className="tx-desc">No accounts yet</p>
                ) : (
                  <ul className="bank-breakdown-items">
                    {bank.accounts.map((acc) => (
                      <li className="bank-breakdown-item" key={acc.id}>
                        <span>
                          {acc.name}
                          {acc.accountNumberMasked ? ` (${acc.accountNumberMasked})` : ''}
                        </span>
                        <span>{formatCurrency(acc.balance)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}

            {otherAccounts.length > 0 && (
              <div className="bank-breakdown-card">
                <div className="bank-breakdown-head">
                  <strong>Cash &amp; Other Accounts</strong>
                  <strong>
                    {formatCurrency(
                      otherAccounts.reduce((sum, a) => sum + Number(a.balance || 0), 0),
                    )}
                  </strong>
                </div>
                <ul className="bank-breakdown-items">
                  {otherAccounts.map((acc) => (
                    <li className="bank-breakdown-item" key={acc.id}>
                      <span>{acc.name}</span>
                      <span>{formatCurrency(acc.balance)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>
      )}

      {!loading && comparison && (
        <section className="card" aria-labelledby="mom-heading">
          <div className="card-header">
            <div>
              <h2 id="mom-heading" className="card-title">
                Monthly Spending Comparison
              </h2>
              <p className="card-description">{comparison.detail}</p>
            </div>
            <span className={`delta-pill ${comparison.tone}`}>
              {comparison.headline}
            </span>
          </div>
        </section>
      )}

      {!loading && loansData && (
        <section className="card" aria-labelledby="loans-dash-heading">
          <div className="card-header">
            <div>
              <h2 id="loans-dash-heading" className="card-title">
                Loans &amp; Debts
              </h2>
              <p className="card-description">
                Upcoming repayments and overdue balances.
              </p>
            </div>
            <Link to="/loans" className="text-link">
              Manage loans &amp; debts →
            </Link>
          </div>
          <div className="summary-grid-4">
            <div className="summary-card">
              <div className="meta-label">People Owe Me</div>
              <div className="summary-amount amount-income">
                {formatCurrency(loansData.summary?.totalLentOutstanding ?? '0.00')}
              </div>
            </div>
            <div className="summary-card">
              <div className="meta-label">I Owe Others</div>
              <div className="summary-amount amount-expense">
                {formatCurrency(loansData.summary?.totalBorrowedOutstanding ?? '0.00')}
              </div>
            </div>
            <div className="summary-card">
              <div className="meta-label">Upcoming Repayments</div>
              <div className="summary-amount">
                {loansData.summary?.upcomingCount ?? 0}
              </div>
              <div className="tx-desc">
                {loansData.upcomingRepayments?.[0]
                  ? `Next: ${loansData.upcomingRepayments[0].personName} (${formatLocalDate(loansData.upcomingRepayments[0].dueDate)})`
                  : 'None due soon'}
              </div>
            </div>
            <div className="summary-card">
              <div className="meta-label">Overdue Loans</div>
              <div className="summary-amount amount-expense">
                {loansData.summary?.overdueCount ?? 0}
              </div>
              <div className="tx-desc">
                {loansData.overdueLoans?.[0]
                  ? `Oldest: ${loansData.overdueLoans[0].personName}`
                  : 'No overdue loans'}
              </div>
            </div>
          </div>
        </section>
      )}

      <section className="card" aria-labelledby="recent-tx-heading">
        <div className="card-header">
          <div>
            <h2 id="recent-tx-heading" className="card-title">
              Recent Transactions
            </h2>
            <p className="card-description">
              Your latest recorded entries in ETB.
            </p>
          </div>
          <Link to="/transactions" className="text-link">
            View all transactions →
          </Link>
        </div>

        {loading ? (
          <p className="card-description">Loading your transactions…</p>
        ) : recentTransactions.length === 0 ? (
          <div className="empty-state">
            <p className="empty-state-text">
              Your financial journey starts here. Add your first transaction.
            </p>
            <Link to="/add-transaction" className="btn btn-primary">
              Add Transaction
            </Link>
          </div>
        ) : (
          <ul className="simple-list">
            {recentTransactions.map((tx) => (
              <li className="simple-list-item" key={tx.id}>
                <div>
                  <div className="simple-item-title">
                    {tx.category?.name ||
                      (tx.type === 'TRANSFER'
                        ? `${tx.account?.name} → ${tx.transferAccount?.name}`
                        : tx.type === 'SAVINGS_DEPOSIT'
                          ? 'Savings Deposit'
                          : tx.type === 'SAVINGS_WITHDRAWAL'
                            ? 'Savings Withdrawal'
                            : tx.type === 'BANK_DEPOSIT'
                              ? 'Bank Deposit'
                              : tx.type === 'BANK_WITHDRAWAL'
                                ? 'Bank Withdrawal'
                                : tx.description || tx.type)}
                  </div>
                  <div className="tx-desc">
                    {formatLocalDate(tx.occurredAt)} ·{' '}
                    {tx.account?.bank?.name ? `${tx.account.bank.name} — ` : ''}
                    {tx.account?.name}
                    {tx.description ? ` · ${tx.description}` : ''}
                    {tx.referenceNumber ? ` · Ref: ${tx.referenceNumber}` : ''}
                  </div>
                </div>
                <div
                  className={
                    tx.type === 'INCOME' ||
                    tx.type === 'BANK_DEPOSIT' ||
                    tx.type === 'SAVINGS_WITHDRAWAL' ||
                    tx.type === 'LOAN_REPAYMENT_RECEIVED' ||
                    tx.type === 'LOAN_BORROWED'
                      ? 'amount-income'
                      : tx.type === 'EXPENSE' ||
                          tx.type === 'BANK_WITHDRAWAL' ||
                          tx.type === 'SAVINGS_DEPOSIT' ||
                          tx.type === 'LOAN_GIVEN' ||
                          tx.type === 'DEBT_REPAYMENT_PAID'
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
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
