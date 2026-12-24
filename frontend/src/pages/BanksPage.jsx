import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  addBankAccount,
  createBank,
  deleteAccount,
  deleteBank,
  depositToBankAccount,
  fetchAccounts,
  fetchBankPresets,
  fetchBanks,
  fetchCategories,
  transferBetweenAccounts,
  updateAccount,
  updateBank,
  withdrawFromBankAccount,
} from '../api/client.js';
import { PageBanner } from '../components/layout/PageBanner.jsx';
import { formatCurrency } from '../utils/format.js';
import { PAGE_IMAGES } from '../utils/pageImages.js';

const ACCOUNT_TYPE_LABELS = {
  SAVINGS: 'Savings',
  CURRENT: 'Current',
  CHECKING: 'Checking',
  FIXED_DEPOSIT: 'Fixed Deposit',
  OTHER: 'Other',
};

const OTHER_BANK_OPTION = '__OTHER__';

function todayDateInput() {
  return new Date().toISOString().slice(0, 10);
}

export function BanksPage() {
  const [presets, setPresets] = useState([]);
  const [accountTypes, setAccountTypes] = useState([
    { value: 'SAVINGS', label: 'Savings' },
    { value: 'CURRENT', label: 'Current' },
    { value: 'CHECKING', label: 'Checking' },
    { value: 'FIXED_DEPOSIT', label: 'Fixed Deposit' },
    { value: 'OTHER', label: 'Other' },
  ]);
  const [banks, setBanks] = useState([]);
  const [allAccounts, setAllAccounts] = useState([]);
  const [expenseCategories, setExpenseCategories] = useState([]);
  const [summary, setSummary] = useState({
    bankCount: 0,
    bankBalance: '0.00',
    cashBalance: '0.00',
    savingsBalance: '0.00',
    availableBalance: '0.00',
    totalMoney: '0.00',
  });

  const [search, setSearch] = useState('');
  const [includeArchived, setIncludeArchived] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Which action panel is open: null | 'addBank' | 'editBank' | 'addAccount' | 'deposit' | 'withdraw' | 'transfer'
  const [activePanel, setActivePanel] = useState(null);
  const [panelError, setPanelError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Add / Edit Bank state
  const [editingBank, setEditingBank] = useState(null);
  const [selectedPreset, setSelectedPreset] = useState('');
  const [customBankName, setCustomBankName] = useState('');
  const [bankNotes, setBankNotes] = useState('');

  // Add Account state
  const [accBankId, setAccBankId] = useState('');
  const [accName, setAccName] = useState('');
  const [accType, setAccType] = useState('CURRENT');
  const [accOpeningBalance, setAccOpeningBalance] = useState('0');
  const [accCurrency, setAccCurrency] = useState('ETB');
  const [accNumber, setAccNumber] = useState('');
  const [accBranch, setAccBranch] = useState('');
  const [accDescription, setAccDescription] = useState('');
  const [accAllowOverdraft, setAccAllowOverdraft] = useState(false);

  // Deposit state
  const [depBankId, setDepBankId] = useState('');
  const [depAccountId, setDepAccountId] = useState('');
  const [depAmount, setDepAmount] = useState('');
  const [depDate, setDepDate] = useState(todayDateInput);
  const [depDesc, setDepDesc] = useState('');
  const [depRef, setDepRef] = useState('');

  // Withdraw state
  const [witBankId, setWitBankId] = useState('');
  const [witAccountId, setWitAccountId] = useState('');
  const [witAmount, setWitAmount] = useState('');
  const [witDate, setWitDate] = useState(todayDateInput);
  const [witDesc, setWitDesc] = useState('');
  const [witCategoryId, setWitCategoryId] = useState('');
  const [witRef, setWitRef] = useState('');

  // Transfer state
  const [trfFromId, setTrfFromId] = useState('');
  const [trfToId, setTrfToId] = useState('');
  const [trfAmount, setTrfAmount] = useState('');
  const [trfDate, setTrfDate] = useState(todayDateInput);
  const [trfDesc, setTrfDesc] = useState('');
  const [trfRef, setTrfRef] = useState('');

  const loadPresets = useCallback(async () => {
    try {
      const res = await fetchBankPresets();
      const list = res.banks ?? [];
      setPresets(list);
      if (res.accountTypes?.length) {
        setAccountTypes(res.accountTypes);
      }
      if (list.length > 0 && !selectedPreset) {
        setSelectedPreset(list[0]);
      }
    } catch {
      // Non-fatal; user can still add custom bank names.
    }
  }, [selectedPreset]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [banksRes, accountsRes, catsRes] = await Promise.all([
        fetchBanks({ includeArchived, search }),
        fetchAccounts({ includeArchived: false }),
        fetchCategories('EXPENSE'),
      ]);
      setBanks(banksRes.banks ?? []);
      setSummary(
        banksRes.summary ?? {
          bankCount: 0,
          bankBalance: '0.00',
          cashBalance: '0.00',
          savingsBalance: '0.00',
          availableBalance: '0.00',
          totalMoney: '0.00',
        },
      );
      setAllAccounts(accountsRes.accounts ?? []);
      setExpenseCategories(catsRes.categories ?? []);
    } catch (err) {
      setError(err.message || 'Unable to load banks.');
    } finally {
      setLoading(false);
    }
  }, [includeArchived, search]);

  useEffect(() => {
    loadPresets();
  }, [loadPresets]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const activeBanks = useMemo(
    () => banks.filter((b) => !b.isArchived),
    [banks],
  );

  const depositBankAccounts = useMemo(() => {
    const bank = activeBanks.find((b) => b.id === depBankId);
    return (bank?.accounts ?? []).filter((a) => !a.isArchived);
  }, [activeBanks, depBankId]);

  const withdrawBankAccounts = useMemo(() => {
    const bank = activeBanks.find((b) => b.id === witBankId);
    return (bank?.accounts ?? []).filter((a) => !a.isArchived);
  }, [activeBanks, witBankId]);

  const selectedWithdrawAccount = useMemo(
    () => withdrawBankAccounts.find((a) => a.id === witAccountId) || null,
    [withdrawBankAccounts, witAccountId],
  );

  function closePanel() {
    setActivePanel(null);
    setPanelError('');
    setEditingBank(null);
  }

  function showSuccess(message) {
    setNotice(message);
    setError('');
  }

  function openAddBank() {
    setPanelError('');
    setNotice('');
    setEditingBank(null);
    setSelectedPreset(presets[0] || OTHER_BANK_OPTION);
    setCustomBankName('');
    setBankNotes('');
    setActivePanel('addBank');
  }

  function openEditBank(bank) {
    setPanelError('');
    setNotice('');
    setEditingBank(bank);
    setCustomBankName(bank.name);
    setBankNotes(bank.notes || '');
    setActivePanel('editBank');
  }

  function openAddAccount(bankId = '') {
    setPanelError('');
    setNotice('');
    const targetBankId = bankId || activeBanks[0]?.id || '';
    setAccBankId(targetBankId);
    setAccName('');
    setAccType('CURRENT');
    setAccOpeningBalance('0');
    setAccCurrency('ETB');
    setAccNumber('');
    setAccBranch('');
    setAccDescription('');
    setAccAllowOverdraft(false);
    setActivePanel('addAccount');
  }

  function openDeposit(bankId = '', accountId = '') {
    setPanelError('');
    setNotice('');
    const targetBank =
      activeBanks.find((b) => b.id === bankId) ||
      activeBanks.find((b) => b.accounts.some((a) => !a.isArchived)) ||
      activeBanks[0];
    const resolvedBankId = targetBank?.id || '';
    const firstAcc = targetBank?.accounts?.find((a) => !a.isArchived);
    setDepBankId(resolvedBankId);
    setDepAccountId(accountId || firstAcc?.id || '');
    setDepAmount('');
    setDepDate(todayDateInput());
    setDepDesc('');
    setDepRef('');
    setActivePanel('deposit');
  }

  function openWithdraw(bankId = '', accountId = '') {
    setPanelError('');
    setNotice('');
    const targetBank =
      activeBanks.find((b) => b.id === bankId) ||
      activeBanks.find((b) => b.accounts.some((a) => !a.isArchived)) ||
      activeBanks[0];
    const resolvedBankId = targetBank?.id || '';
    const firstAcc = targetBank?.accounts?.find((a) => !a.isArchived);
    setWitBankId(resolvedBankId);
    setWitAccountId(accountId || firstAcc?.id || '');
    setWitAmount('');
    setWitDate(todayDateInput());
    setWitDesc('');
    setWitCategoryId('');
    setWitRef('');
    setActivePanel('withdraw');
  }

  function openTransfer(fromAccountId = '') {
    setPanelError('');
    setNotice('');
    const source = fromAccountId || allAccounts[0]?.id || '';
    const dest = allAccounts.find((a) => a.id !== source)?.id || '';
    setTrfFromId(source);
    setTrfToId(dest);
    setTrfAmount('');
    setTrfDate(todayDateInput());
    setTrfDesc('');
    setTrfRef('');
    setActivePanel('transfer');
  }

  async function handleAddBank(event) {
    event.preventDefault();
    setPanelError('');
    const isCustom = selectedPreset === OTHER_BANK_OPTION;
    const bankName = isCustom ? customBankName.trim() : selectedPreset;

    if (!bankName || bankName.length < 2) {
      setPanelError('Please enter a valid bank name.');
      return;
    }

    setSubmitting(true);
    try {
      await createBank({
        name: bankName,
        isCustom,
        notes: bankNotes.trim() || undefined,
      });
      closePanel();
      showSuccess(`${bankName} added successfully.`);
      await loadData();
    } catch (err) {
      setPanelError(err.message || 'Could not add bank.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleEditBank(event) {
    event.preventDefault();
    if (!editingBank) return;
    setPanelError('');

    if (customBankName.trim().length < 2) {
      setPanelError('Bank name must be at least 2 characters.');
      return;
    }

    setSubmitting(true);
    try {
      await updateBank(editingBank.id, {
        name: customBankName.trim(),
        notes: bankNotes.trim(),
      });
      closePanel();
      showSuccess('Bank details updated.');
      await loadData();
    } catch (err) {
      setPanelError(err.message || 'Could not update bank.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleArchiveBank(bank) {
    setError('');
    setNotice('');
    try {
      await updateBank(bank.id, { isArchived: !bank.isArchived });
      showSuccess(
        bank.isArchived ? `${bank.name} restored.` : `${bank.name} archived.`,
      );
      await loadData();
    } catch (err) {
      setError(err.message || 'Could not update bank status.');
    }
  }

  async function handleDeleteBank(bank) {
    if (!window.confirm(`Remove "${bank.name}" from your banks list?`)) {
      return;
    }
    setError('');
    setNotice('');
    try {
      await deleteBank(bank.id);
      showSuccess(`${bank.name} removed.`);
      await loadData();
    } catch (err) {
      setError(err.message || 'Could not remove bank.');
    }
  }

  async function handleAddAccount(event) {
    event.preventDefault();
    setPanelError('');

    if (!accBankId) {
      setPanelError('Please choose a bank first.');
      return;
    }
    if (accName.trim().length < 2) {
      setPanelError('Account name must be at least 2 characters.');
      return;
    }

    setSubmitting(true);
    try {
      await addBankAccount(accBankId, {
        name: accName.trim(),
        bankAccountType: accType,
        initialBalance: accOpeningBalance.trim() || '0',
        currency: accCurrency.trim() || 'ETB',
        accountNumber: accNumber.trim() || undefined,
        branchName: accBranch.trim() || undefined,
        description: accDescription.trim() || undefined,
        allowOverdraft: accAllowOverdraft,
      });
      closePanel();
      showSuccess(`Account "${accName.trim()}" added.`);
      await loadData();
    } catch (err) {
      setPanelError(err.message || 'Could not add account.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleArchiveAccount(account) {
    setError('');
    setNotice('');
    try {
      await updateAccount(account.id, { isArchived: !account.isArchived });
      showSuccess(
        account.isArchived
          ? `Account "${account.name}" restored.`
          : `Account "${account.name}" archived.`,
      );
      await loadData();
    } catch (err) {
      setError(err.message || 'Could not update account.');
    }
  }

  async function handleDeleteAccount(account) {
    if (
      !window.confirm(
        `Delete account "${account.name}"? Only accounts with no transactions can be deleted.`,
      )
    ) {
      return;
    }
    setError('');
    setNotice('');
    try {
      await deleteAccount(account.id);
      showSuccess(`Account "${account.name}" deleted.`);
      await loadData();
    } catch (err) {
      setError(err.message || 'Could not delete account.');
    }
  }

  async function handleDeposit(event) {
    event.preventDefault();
    setPanelError('');
    if (!depAccountId) {
      setPanelError('Please select a destination account.');
      return;
    }
    if (!depAmount || Number(depAmount) <= 0) {
      setPanelError('Deposit amount must be greater than 0.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await depositToBankAccount({
        bankId: depBankId || undefined,
        accountId: depAccountId,
        amount: depAmount.trim(),
        occurredAt: depDate ? new Date(`${depDate}T12:00:00`).toISOString() : undefined,
        description: depDesc.trim() || undefined,
        referenceNumber: depRef.trim() || undefined,
      });
      closePanel();
      showSuccess(
        `Deposit saved. New balance: ${formatCurrency(res.newBalance)}.`,
      );
      await loadData();
    } catch (err) {
      setPanelError(err.message || 'Could not record deposit.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleWithdraw(event) {
    event.preventDefault();
    setPanelError('');
    if (!witAccountId) {
      setPanelError('Please select an account.');
      return;
    }
    if (!witAmount || Number(witAmount) <= 0) {
      setPanelError('Withdrawal amount must be greater than 0.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await withdrawFromBankAccount({
        bankId: witBankId || undefined,
        accountId: witAccountId,
        amount: witAmount.trim(),
        occurredAt: witDate ? new Date(`${witDate}T12:00:00`).toISOString() : undefined,
        description: witDesc.trim() || undefined,
        categoryId: witCategoryId || undefined,
        referenceNumber: witRef.trim() || undefined,
      });
      closePanel();
      showSuccess(
        `Withdrawal saved. New balance: ${formatCurrency(res.newBalance)}.`,
      );
      await loadData();
    } catch (err) {
      setPanelError(err.message || 'Could not record withdrawal.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleTransfer(event) {
    event.preventDefault();
    setPanelError('');
    if (!trfFromId || !trfToId) {
      setPanelError('Please select both source and destination accounts.');
      return;
    }
    if (trfFromId === trfToId) {
      setPanelError('Source and destination accounts must be different.');
      return;
    }
    if (!trfAmount || Number(trfAmount) <= 0) {
      setPanelError('Transfer amount must be greater than 0.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await transferBetweenAccounts({
        fromAccountId: trfFromId,
        toAccountId: trfToId,
        amount: trfAmount.trim(),
        occurredAt: trfDate ? new Date(`${trfDate}T12:00:00`).toISOString() : undefined,
        description: trfDesc.trim() || undefined,
        referenceNumber: trfRef.trim() || undefined,
      });
      closePanel();
      showSuccess(
        `Transfer completed. Source: ${formatCurrency(res.fromBalance)} · Destination: ${formatCurrency(res.toBalance)}.`,
      );
      await loadData();
    } catch (err) {
      setPanelError(err.message || 'Could not complete transfer.');
    } finally {
      setSubmitting(false);
    }
  }

  function formatAccountOptionLabel(acc) {
    const prefix = acc.bank?.name ? `${acc.bank.name} — ` : '';
    return `${prefix}${acc.name} (${formatCurrency(acc.balance)})`;
  }

  return (
    <>
      <PageBanner
        imageUrl={PAGE_IMAGES.banks}
        eyebrow="Ethiopian Banks"
        title={formatCurrency(summary.bankBalance)}
        subtitle="Manage your Ethiopian banks, multiple accounts per bank, deposits, withdrawals, and transfers."
        headingId="banks-heading"
        action={
          <div className="action-row">
            <button
              type="button"
              className="btn banner-cta"
              onClick={openAddBank}
            >
              + Add Bank
            </button>
            <button
              type="button"
              className="btn banner-btn-secondary"
              onClick={() => openTransfer()}
              disabled={allAccounts.length < 2}
            >
              Transfer
            </button>
          </div>
        }
      />

      <section className="summary-grid-4" aria-label="Bank and cash totals">
        <div className="summary-card">
          <div className="meta-label">Total Bank Balance</div>
          <div className="summary-amount">
            {loading ? '—' : formatCurrency(summary.bankBalance)}
          </div>
          <div className="tx-desc">
            {summary.bankCount} active {summary.bankCount === 1 ? 'bank' : 'banks'}
          </div>
        </div>
        <div className="summary-card">
          <div className="meta-label">Total Cash Balance</div>
          <div className="summary-amount">
            {loading ? '—' : formatCurrency(summary.cashBalance)}
          </div>
          <div className="tx-desc">Cash wallets on hand</div>
        </div>
        <div className="summary-card">
          <div className="meta-label">Total Savings Accounts</div>
          <div className="summary-amount amount-income">
            {loading ? '—' : formatCurrency(summary.savingsBalance)}
          </div>
          <div className="tx-desc">Separate from everyday spending</div>
        </div>
        <div className="summary-card">
          <div className="meta-label">Total Money</div>
          <div className="summary-amount">
            {loading ? '—' : formatCurrency(summary.totalMoney)}
          </div>
          <div className="tx-desc">All active accounts combined</div>
        </div>
      </section>

      {notice && (
        <div className="success-box" role="status">
          {notice}
        </div>
      )}
      {error && (
        <div className="error-box" role="alert">
          {error}
        </div>
      )}

      <section className="card">
        <div className="bank-toolbar">
          <div className="bank-toolbar-actions">
            <button type="button" className="btn btn-primary" onClick={openAddBank}>
              + Add Bank
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => openAddAccount()}
              disabled={activeBanks.length === 0}
            >
              + Add Account
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => openDeposit()}
              disabled={activeBanks.length === 0}
            >
              Deposit
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => openWithdraw()}
              disabled={activeBanks.length === 0}
            >
              Withdraw
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => openTransfer()}
              disabled={allAccounts.length < 2}
            >
              Transfer
            </button>
          </div>

          <div className="bank-toolbar-filters">
            <input
              type="search"
              className="form-input filter-control"
              placeholder="Search banks or accounts…"
              aria-label="Search banks or accounts"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <label className="checkbox-inline">
              <input
                type="checkbox"
                checked={includeArchived}
                onChange={(e) => setIncludeArchived(e.target.checked)}
              />
              <span>Show archived</span>
            </label>
          </div>
        </div>
      </section>

      {activePanel === 'addBank' && (
        <section className="card form-card" aria-labelledby="add-bank-title">
          <div className="bank-panel-header">
            <h2 id="add-bank-title" className="card-title">Add Bank</h2>
            <button type="button" className="btn-secondary" onClick={closePanel}>
              Close
            </button>
          </div>
          {panelError && <div className="error-box" role="alert">{panelError}</div>}
          <form className="auth-form" onSubmit={handleAddBank} noValidate>
            <div className="form-field">
              <label htmlFor="bank-preset" className="form-label">Select Bank</label>
              <select
                id="bank-preset"
                className="form-input"
                value={selectedPreset}
                onChange={(e) => setSelectedPreset(e.target.value)}
              >
                {presets.map((bankName) => (
                  <option key={bankName} value={bankName}>
                    {bankName}
                  </option>
                ))}
                <option value={OTHER_BANK_OPTION}>Other (custom bank name)</option>
              </select>
            </div>

            {selectedPreset === OTHER_BANK_OPTION && (
              <div className="form-field">
                <label htmlFor="custom-bank-name" className="form-label">Custom Bank Name</label>
                <input
                  id="custom-bank-name"
                  type="text"
                  className="form-input"
                  placeholder="Enter bank name"
                  value={customBankName}
                  onChange={(e) => setCustomBankName(e.target.value)}
                  required
                />
              </div>
            )}

            <div className="form-field">
              <label htmlFor="bank-notes" className="form-label">Notes (Optional)</label>
              <input
                id="bank-notes"
                type="text"
                className="form-input"
                placeholder="e.g. Primary salary bank"
                value={bankNotes}
                onChange={(e) => setBankNotes(e.target.value)}
              />
            </div>

            <div className="action-row">
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? 'Adding…' : 'Save Bank'}
              </button>
              <button type="button" className="btn-secondary" onClick={closePanel}>
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      {activePanel === 'editBank' && editingBank && (
        <section className="card form-card" aria-labelledby="edit-bank-title">
          <div className="bank-panel-header">
            <h2 id="edit-bank-title" className="card-title">Edit Bank</h2>
            <button type="button" className="btn-secondary" onClick={closePanel}>
              Close
            </button>
          </div>
          {panelError && <div className="error-box" role="alert">{panelError}</div>}
          <form className="auth-form" onSubmit={handleEditBank} noValidate>
            <div className="form-field">
              <label htmlFor="edit-bank-name" className="form-label">Bank Name</label>
              <input
                id="edit-bank-name"
                type="text"
                className="form-input"
                value={customBankName}
                onChange={(e) => setCustomBankName(e.target.value)}
                required
              />
            </div>
            <div className="form-field">
              <label htmlFor="edit-bank-notes" className="form-label">Notes (Optional)</label>
              <input
                id="edit-bank-notes"
                type="text"
                className="form-input"
                value={bankNotes}
                onChange={(e) => setBankNotes(e.target.value)}
              />
            </div>
            <div className="action-row">
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? 'Saving…' : 'Update Bank'}
              </button>
              <button type="button" className="btn-secondary" onClick={closePanel}>
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      {activePanel === 'addAccount' && (
        <section className="card form-card" aria-labelledby="add-bank-acc-title">
          <div className="bank-panel-header">
            <h2 id="add-bank-acc-title" className="card-title">Add Bank Account</h2>
            <button type="button" className="btn-secondary" onClick={closePanel}>
              Close
            </button>
          </div>
          <p className="card-description">
            Never enter online banking passwords, PINs, OTPs, or card security codes.
            If you provide an account number, only the masked last 4 digits are saved.
          </p>
          {panelError && <div className="error-box" role="alert">{panelError}</div>}
          <form className="auth-form" onSubmit={handleAddAccount} noValidate>
            <div className="form-row">
              <div className="form-field">
                <label htmlFor="bacc-bank" className="form-label">Bank</label>
                <select
                  id="bacc-bank"
                  className="form-input"
                  value={accBankId}
                  onChange={(e) => setAccBankId(e.target.value)}
                >
                  {activeBanks.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label htmlFor="bacc-name" className="form-label">Account Name</label>
                <input
                  id="bacc-name"
                  type="text"
                  className="form-input"
                  placeholder="e.g. Personal Account, Savings Account"
                  value={accName}
                  onChange={(e) => setAccName(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-field">
                <label htmlFor="bacc-type" className="form-label">Account Type</label>
                <select
                  id="bacc-type"
                  className="form-input"
                  value={accType}
                  onChange={(e) => setAccType(e.target.value)}
                >
                  {accountTypes.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label htmlFor="bacc-opening" className="form-label">Opening Balance</label>
                <input
                  id="bacc-opening"
                  type="number"
                  min="0"
                  step="0.01"
                  className="form-input"
                  value={accOpeningBalance}
                  onChange={(e) => setAccOpeningBalance(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label htmlFor="bacc-currency" className="form-label">Currency</label>
                <input
                  id="bacc-currency"
                  type="text"
                  className="form-input"
                  value={accCurrency}
                  onChange={(e) => setAccCurrency(e.target.value)}
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-field">
                <label htmlFor="bacc-num" className="form-label">
                  Account Number (Optional, masked)
                </label>
                <input
                  id="bacc-num"
                  type="text"
                  className="form-input"
                  placeholder="Only last 4 digits stored"
                  value={accNumber}
                  onChange={(e) => setAccNumber(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label htmlFor="bacc-branch" className="form-label">
                  Branch Name (Optional)
                </label>
                <input
                  id="bacc-branch"
                  type="text"
                  className="form-input"
                  placeholder="e.g. Bole Branch"
                  value={accBranch}
                  onChange={(e) => setAccBranch(e.target.value)}
                />
              </div>
            </div>

            <div className="form-field">
              <label htmlFor="bacc-desc" className="form-label">
                Description (Optional)
              </label>
              <input
                id="bacc-desc"
                type="text"
                className="form-input"
                placeholder="e.g. Emergency reserve or everyday spending"
                value={accDescription}
                onChange={(e) => setAccDescription(e.target.value)}
              />
            </div>

            <label className="checkbox-inline">
              <input
                type="checkbox"
                checked={accAllowOverdraft}
                onChange={(e) => setAccAllowOverdraft(e.target.checked)}
              />
              <span>Allow overdraft on this account</span>
            </label>

            <div className="action-row">
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? 'Creating…' : 'Create Account'}
              </button>
              <button type="button" className="btn-secondary" onClick={closePanel}>
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      {activePanel === 'deposit' && (
        <section className="card form-card" aria-labelledby="deposit-title">
          <div className="bank-panel-header">
            <h2 id="deposit-title" className="card-title">Deposit to Bank Account</h2>
            <button type="button" className="btn-secondary" onClick={closePanel}>
              Close
            </button>
          </div>
          {panelError && <div className="error-box" role="alert">{panelError}</div>}
          <form className="auth-form" onSubmit={handleDeposit} noValidate>
            <div className="form-row">
              <div className="form-field">
                <label htmlFor="dep-bank" className="form-label">Destination Bank</label>
                <select
                  id="dep-bank"
                  className="form-input"
                  value={depBankId}
                  onChange={(e) => {
                    const nextBankId = e.target.value;
                    setDepBankId(nextBankId);
                    const nextBank = activeBanks.find((b) => b.id === nextBankId);
                    const firstAcc = nextBank?.accounts?.find((a) => !a.isArchived);
                    setDepAccountId(firstAcc?.id || '');
                  }}
                >
                  {activeBanks.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label htmlFor="dep-acc" className="form-label">Destination Account</label>
                <select
                  id="dep-acc"
                  className="form-input"
                  value={depAccountId}
                  onChange={(e) => setDepAccountId(e.target.value)}
                >
                  {depositBankAccounts.length === 0 && (
                    <option value="">No accounts in this bank</option>
                  )}
                  {depositBankAccounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({formatCurrency(a.balance)})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-row">
              <div className="form-field">
                <label htmlFor="dep-amount" className="form-label">Amount (ETB)</label>
                <input
                  id="dep-amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  className="form-input"
                  placeholder="0.00"
                  value={depAmount}
                  onChange={(e) => setDepAmount(e.target.value)}
                  required
                />
              </div>
              <div className="form-field">
                <label htmlFor="dep-date" className="form-label">Date</label>
                <input
                  id="dep-date"
                  type="date"
                  className="form-input"
                  value={depDate}
                  onChange={(e) => setDepDate(e.target.value)}
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-field">
                <label htmlFor="dep-desc" className="form-label">Description</label>
                <input
                  id="dep-desc"
                  type="text"
                  className="form-input"
                  placeholder="e.g. Branch cash deposit"
                  value={depDesc}
                  onChange={(e) => setDepDesc(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label htmlFor="dep-ref" className="form-label">
                  Reference Number (Optional)
                </label>
                <input
                  id="dep-ref"
                  type="text"
                  className="form-input"
                  placeholder="e.g. FT26358001"
                  value={depRef}
                  onChange={(e) => setDepRef(e.target.value)}
                />
              </div>
            </div>

            <div className="action-row">
              <button
                type="submit"
                className="btn btn-primary"
                disabled={submitting || depositBankAccounts.length === 0}
              >
                {submitting ? 'Saving…' : 'Save Deposit'}
              </button>
              <button type="button" className="btn-secondary" onClick={closePanel}>
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      {activePanel === 'withdraw' && (
        <section className="card form-card" aria-labelledby="withdraw-title">
          <div className="bank-panel-header">
            <h2 id="withdraw-title" className="card-title">Withdraw from Bank Account</h2>
            <button type="button" className="btn-secondary" onClick={closePanel}>
              Close
            </button>
          </div>
          {panelError && <div className="error-box" role="alert">{panelError}</div>}
          <form className="auth-form" onSubmit={handleWithdraw} noValidate>
            <div className="form-row">
              <div className="form-field">
                <label htmlFor="wit-bank" className="form-label">Bank</label>
                <select
                  id="wit-bank"
                  className="form-input"
                  value={witBankId}
                  onChange={(e) => {
                    const nextBankId = e.target.value;
                    setWitBankId(nextBankId);
                    const nextBank = activeBanks.find((b) => b.id === nextBankId);
                    const firstAcc = nextBank?.accounts?.find((a) => !a.isArchived);
                    setWitAccountId(firstAcc?.id || '');
                  }}
                >
                  {activeBanks.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label htmlFor="wit-acc" className="form-label">Account</label>
                <select
                  id="wit-acc"
                  className="form-input"
                  value={witAccountId}
                  onChange={(e) => setWitAccountId(e.target.value)}
                >
                  {withdrawBankAccounts.length === 0 && (
                    <option value="">No accounts in this bank</option>
                  )}
                  {withdrawBankAccounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({formatCurrency(a.balance)})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {selectedWithdrawAccount && (
              <div className="tx-desc">
                Available balance:{' '}
                <strong>{formatCurrency(selectedWithdrawAccount.balance)}</strong>
                {selectedWithdrawAccount.allowOverdraft
                  ? ' (overdraft enabled)'
                  : ' (overdraft disabled)'}
              </div>
            )}

            <div className="form-row">
              <div className="form-field">
                <label htmlFor="wit-amount" className="form-label">Amount (ETB)</label>
                <input
                  id="wit-amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  className="form-input"
                  placeholder="0.00"
                  value={witAmount}
                  onChange={(e) => setWitAmount(e.target.value)}
                  required
                />
              </div>
              <div className="form-field">
                <label htmlFor="wit-date" className="form-label">Date</label>
                <input
                  id="wit-date"
                  type="date"
                  className="form-input"
                  value={witDate}
                  onChange={(e) => setWitDate(e.target.value)}
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-field">
                <label htmlFor="wit-cat" className="form-label">
                  Expense Category (Optional)
                </label>
                <select
                  id="wit-cat"
                  className="form-input"
                  value={witCategoryId}
                  onChange={(e) => setWitCategoryId(e.target.value)}
                >
                  <option value="">Not an expense (general withdrawal)</option>
                  {expenseCategories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label htmlFor="wit-ref" className="form-label">
                  Reference Number (Optional)
                </label>
                <input
                  id="wit-ref"
                  type="text"
                  className="form-input"
                  placeholder="e.g. ATM-0912"
                  value={witRef}
                  onChange={(e) => setWitRef(e.target.value)}
                />
              </div>
            </div>

            <div className="form-field">
              <label htmlFor="wit-desc" className="form-label">Description</label>
              <input
                id="wit-desc"
                type="text"
                className="form-input"
                placeholder="e.g. ATM cash withdrawal or bill payment"
                value={witDesc}
                onChange={(e) => setWitDesc(e.target.value)}
              />
            </div>

            <div className="action-row">
              <button
                type="submit"
                className="btn btn-primary"
                disabled={submitting || withdrawBankAccounts.length === 0}
              >
                {submitting ? 'Saving…' : 'Save Withdrawal'}
              </button>
              <button type="button" className="btn-secondary" onClick={closePanel}>
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      {activePanel === 'transfer' && (
        <section className="card form-card" aria-labelledby="transfer-title">
          <div className="bank-panel-header">
            <h2 id="transfer-title" className="card-title">Transfer Between Accounts</h2>
            <button type="button" className="btn-secondary" onClick={closePanel}>
              Close
            </button>
          </div>
          <p className="card-description">
            Transfer between accounts in the same bank, across different banks, or
            between bank and cash accounts. Transfers never count as income or expenses.
          </p>
          {panelError && <div className="error-box" role="alert">{panelError}</div>}
          <form className="auth-form" onSubmit={handleTransfer} noValidate>
            <div className="form-row">
              <div className="form-field">
                <label htmlFor="trf-from" className="form-label">Source Account</label>
                <select
                  id="trf-from"
                  className="form-input"
                  value={trfFromId}
                  onChange={(e) => setTrfFromId(e.target.value)}
                >
                  {allAccounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {formatAccountOptionLabel(acc)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label htmlFor="trf-to" className="form-label">Destination Account</label>
                <select
                  id="trf-to"
                  className="form-input"
                  value={trfToId}
                  onChange={(e) => setTrfToId(e.target.value)}
                >
                  {allAccounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {formatAccountOptionLabel(acc)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-row">
              <div className="form-field">
                <label htmlFor="trf-amount" className="form-label">Amount (ETB)</label>
                <input
                  id="trf-amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  className="form-input"
                  placeholder="0.00"
                  value={trfAmount}
                  onChange={(e) => setTrfAmount(e.target.value)}
                  required
                />
              </div>
              <div className="form-field">
                <label htmlFor="trf-date" className="form-label">Date</label>
                <input
                  id="trf-date"
                  type="date"
                  className="form-input"
                  value={trfDate}
                  onChange={(e) => setTrfDate(e.target.value)}
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-field">
                <label htmlFor="trf-desc" className="form-label">Description</label>
                <input
                  id="trf-desc"
                  type="text"
                  className="form-input"
                  placeholder="e.g. Move funds to savings"
                  value={trfDesc}
                  onChange={(e) => setTrfDesc(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label htmlFor="trf-ref" className="form-label">
                  Reference Number (Optional)
                </label>
                <input
                  id="trf-ref"
                  type="text"
                  className="form-input"
                  placeholder="e.g. TRF-0042"
                  value={trfRef}
                  onChange={(e) => setTrfRef(e.target.value)}
                />
              </div>
            </div>

            <div className="action-row">
              <button
                type="submit"
                className="btn btn-primary"
                disabled={submitting || allAccounts.length < 2}
              >
                {submitting ? 'Transferring…' : 'Confirm Transfer'}
              </button>
              <button type="button" className="btn-secondary" onClick={closePanel}>
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      {loading ? (
        <section className="card">
          <div className="loading-row">
            <span className="spinner" aria-hidden="true" />
            <span>Loading your banks…</span>
          </div>
        </section>
      ) : banks.length === 0 ? (
        <section className="card">
          <div className="empty-state">
            <p className="empty-state-text">
              {search.trim()
                ? 'No banks or accounts matched your search.'
                : 'You have not added any banks yet. Add your Ethiopian banks to organize accounts and track deposits, withdrawals, and transfers.'}
            </p>
            {!search.trim() && (
              <button type="button" className="btn btn-primary" onClick={openAddBank}>
                + Add Your First Bank
              </button>
            )}
          </div>
        </section>
      ) : (
        <section className="bank-grid" aria-label="Registered banks">
          {banks.map((bank) => (
            <article className="bank-card" key={bank.id}>
              <div className="bank-card-header">
                <div>
                  <div className="account-title-row">
                    <h2 className="card-title">{bank.name}</h2>
                    {bank.isCustom && <span className="nav-badge">Custom</span>}
                    {bank.isArchived && <span className="nav-badge">Archived</span>}
                  </div>
                  <div className="tx-desc">
                    {bank.accountCount}{' '}
                    {bank.accountCount === 1 ? 'account' : 'accounts'}
                    {bank.notes ? ` · ${bank.notes}` : ''}
                  </div>
                </div>

                <div className="bank-account-balance-group">
                  <div>
                    <div className="meta-label">Total Bank Balance</div>
                    <div className="bank-card-total">
                      {formatCurrency(bank.totalBalance)}
                    </div>
                    {Number(bank.savingsBalance) > 0 && (
                      <div className="tx-desc">
                        Everyday: {formatCurrency(bank.everydayBalance)} · Savings:{' '}
                        {formatCurrency(bank.savingsBalance)}
                      </div>
                    )}
                  </div>
                  <div className="action-row">
                    {!bank.isArchived && (
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() => openAddAccount(bank.id)}
                      >
                        + Add Account
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => openEditBank(bank)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => handleToggleArchiveBank(bank)}
                    >
                      {bank.isArchived ? 'Restore' : 'Archive'}
                    </button>
                    <button
                      type="button"
                      className="btn-danger"
                      onClick={() => handleDeleteBank(bank)}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </div>

              {bank.accounts.length === 0 ? (
                <div className="empty-state">
                  <p className="empty-state-text">
                    No accounts added under {bank.name} yet.
                  </p>
                  {!bank.isArchived && (
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => openAddAccount(bank.id)}
                    >
                      + Add Account
                    </button>
                  )}
                </div>
              ) : (
                <ul className="bank-accounts-list">
                  {bank.accounts.map((acc) => (
                    <li className="bank-account-row" key={acc.id}>
                      <div className="bank-account-meta">
                        <div className="account-title-row">
                          <strong>{acc.name}</strong>
                          <span className="nav-badge">
                            {ACCOUNT_TYPE_LABELS[acc.bankAccountType] ??
                              (acc.isSavingsAccount ? 'Savings' : 'Bank')}
                          </span>
                          {acc.accountNumberMasked && (
                            <span className="tx-desc">{acc.accountNumberMasked}</span>
                          )}
                          {acc.allowOverdraft && (
                            <span className="nav-badge">Overdraft</span>
                          )}
                          {acc.isArchived && (
                            <span className="nav-badge">Archived</span>
                          )}
                        </div>
                        <div className="tx-desc">
                          {acc.branchName ? `Branch: ${acc.branchName}` : 'No branch set'}
                          {acc.description ? ` · ${acc.description}` : ''}
                          {` · Opening: ${formatCurrency(acc.initialBalance)}`}
                        </div>
                      </div>

                      <div className="bank-account-balance-group">
                        <span className="bank-account-balance">
                          {formatCurrency(acc.balance)}
                        </span>
                        <div className="action-row">
                          {!acc.isArchived && (
                            <>
                              <button
                                type="button"
                                className="btn-secondary"
                                onClick={() => openDeposit(bank.id, acc.id)}
                              >
                                Deposit
                              </button>
                              <button
                                type="button"
                                className="btn-secondary"
                                onClick={() => openWithdraw(bank.id, acc.id)}
                              >
                                Withdraw
                              </button>
                              <button
                                type="button"
                                className="btn-secondary"
                                onClick={() => openTransfer(acc.id)}
                                disabled={allAccounts.length < 2}
                              >
                                Transfer
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            className="btn-secondary"
                            onClick={() => handleToggleArchiveAccount(acc)}
                          >
                            {acc.isArchived ? 'Restore' : 'Archive'}
                          </button>
                          <button
                            type="button"
                            className="btn-danger"
                            onClick={() => handleDeleteAccount(acc)}
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </article>
          ))}
        </section>
      )}
    </>
  );
}
