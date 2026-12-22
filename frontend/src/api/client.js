const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000/api'
).replace(/\/+$/, '');

export async function apiFetch(endpoint, options = {}) {
  const normalizedEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const response = await fetch(`${API_BASE_URL}${normalizedEndpoint}`, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
    ...options,
  });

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

export { API_BASE_URL };
