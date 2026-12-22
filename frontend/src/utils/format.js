export const APP_CURRENCY = 'ETB';
export const APP_TIMEZONE = 'Africa/Addis_Ababa';

export function formatCurrency(amount) {
  const numericAmount = Number(amount);
  const safeValue = Number.isFinite(numericAmount) ? numericAmount : 0;

  return `${new Intl.NumberFormat('en-ET', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safeValue)} ${APP_CURRENCY}`;
}

export function formatLocalDate(dateInput = new Date()) {
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  return new Intl.DateTimeFormat('en-ET', {
    timeZone: APP_TIMEZONE,
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date);
}
