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

export function formatFullDate(dateInput = new Date()) {
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  return new Intl.DateTimeFormat('en-US', {
    timeZone: APP_TIMEZONE,
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(date);
}

/**
 * Returns ISO bounds [start, end] for today's calendar day in Africa/Addis_Ababa (UTC+03:00).
 */
export function getAddisTodayBounds(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: APP_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  const year = Number(parts.find((p) => p.type === 'year')?.value);
  const month = Number(parts.find((p) => p.type === 'month')?.value);
  const day = Number(parts.find((p) => p.type === 'day')?.value);
  const addisOffsetMs = 3 * 60 * 60 * 1000;

  const start = new Date(Date.UTC(year, month - 1, day, 0, 0, 0) - addisOffsetMs);
  const end = new Date(Date.UTC(year, month - 1, day, 23, 59, 59, 999) - addisOffsetMs);

  return {
    from: start.toISOString(),
    to: end.toISOString(),
  };
}
