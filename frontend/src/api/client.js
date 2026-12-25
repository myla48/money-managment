const API_BASE_URL = (
  import.meta.env.VITE_API_URL || '/api'
).replace(/\/+$/, '');

export async function apiFetch(endpoint, options = {}) {
  const normalizedEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  let response;

  try {
    response = await fetch(`${API_BASE_URL}${normalizedEndpoint}`, {
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
      ...options,
    });
  } catch {
    throw new Error(
      `Unable to reach the backend API (${API_BASE_URL}). Make sure the backend server is running on port 5000.`,
    );
  }

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      data?.error?.message || `Request failed with status ${response.status}`;
    const error = new Error(message);
    error.statusCode = response.status;
    throw error;
  }

  return data;
}

export function fetchHealth() {
  return apiFetch('/health');
}

export function registerAccount(payload) {
  return apiFetch('/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function loginAccount(payload) {
  return apiFetch('/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function logoutAccount() {
  return apiFetch('/auth/logout', {
    method: 'POST',
  });
}

export function fetchCurrentUser() {
  return apiFetch('/auth/me');
}

export function requestPasswordResetCode(payload) {
  return apiFetch('/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function verifyPasswordResetCode(payload) {
  return apiFetch('/auth/verify-reset-code', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function resetAccountPassword(payload) {
  return apiFetch('/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchAccounts({ includeArchived = false } = {}) {
  const query = includeArchived ? '?includeArchived=true' : '';
  return apiFetch(`/accounts${query}`);
}

export function createAccount(payload) {
  return apiFetch('/accounts', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function setupAccounts(accounts) {
  return apiFetch('/accounts/setup', {
    method: 'POST',
    body: JSON.stringify({ accounts }),
  });
}

export function updateAccount(id, payload) {
  return apiFetch(`/accounts/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteAccount(id) {
  return apiFetch(`/accounts/${id}`, {
    method: 'DELETE',
  });
}

export function fetchCategories(type) {
  const query = type ? `?type=${encodeURIComponent(type)}` : '';
  return apiFetch(`/categories${query}`);
}

export function createCategory(payload) {
  return apiFetch('/categories', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchTransactions(params = {}) {
  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      searchParams.set(key, String(value));
    }
  });
  const qs = searchParams.toString();
  return apiFetch(`/transactions${qs ? `?${qs}` : ''}`);
}

export function createTransaction(payload) {
  return apiFetch('/transactions', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function deleteTransaction(id) {
  return apiFetch(`/transactions/${id}`, {
    method: 'DELETE',
  });
}

export function fetchSavingsGoals() {
  return apiFetch('/savings-goals');
}

export function createSavingsGoal(payload) {
  return apiFetch('/savings-goals', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateSavingsGoal(id, payload) {
  return apiFetch(`/savings-goals/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteSavingsGoal(id) {
  return apiFetch(`/savings-goals/${id}`, {
    method: 'DELETE',
  });
}

export function depositToSavingsGoal(id, payload) {
  return apiFetch(`/savings-goals/${id}/deposit`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function withdrawFromSavingsGoal(id, payload) {
  return apiFetch(`/savings-goals/${id}/withdraw`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchAnalyticsOverview(month) {
  const query = month ? `?month=${encodeURIComponent(month)}` : '';
  return apiFetch(`/analytics/overview${query}`);
}

export function fetchLoans(direction) {
  const query = direction ? `?direction=${encodeURIComponent(direction)}` : '';
  return apiFetch(`/loans${query}`);
}

export function createLoan(payload) {
  return apiFetch('/loans', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function recordLoanRepayment(loanId, payload) {
  return apiFetch(`/loans/${loanId}/repayments`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function deleteLoan(loanId) {
  return apiFetch(`/loans/${loanId}`, {
    method: 'DELETE',
  });
}

export function fetchBankPresets() {
  return apiFetch('/banks/presets');
}

export function fetchBanks({ includeArchived = false, search = '' } = {}) {
  const params = new URLSearchParams();
  if (includeArchived) params.set('includeArchived', 'true');
  if (search && search.trim()) params.set('search', search.trim());
  const qs = params.toString();
  return apiFetch(`/banks${qs ? `?${qs}` : ''}`);
}

export function createBank(payload) {
  return apiFetch('/banks', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateBank(id, payload) {
  return apiFetch(`/banks/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteBank(id) {
  return apiFetch(`/banks/${id}`, {
    method: 'DELETE',
  });
}

export function addBankAccount(bankId, payload) {
  return apiFetch(`/banks/${bankId}/accounts`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function depositToBankAccount(payload) {
  return apiFetch('/banks/deposit', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function withdrawFromBankAccount(payload) {
  return apiFetch('/banks/withdraw', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function transferBetweenAccounts(payload) {
  return apiFetch('/banks/transfer', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export { API_BASE_URL };
