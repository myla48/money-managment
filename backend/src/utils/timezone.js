import { env } from '../config/env.js';

/**
 * Formats a Date as an ISO-like local timestamp string in the configured
 * financial timezone (Africa/Addis_Ababa by default).
 */
export function getLocalTimestamp(date = new Date(), timeZone = env.appTimezone) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  })
    .format(date)
    .replace(', ', 'T');
}

/**
 * Returns YYYY-MM-DD in the configured financial timezone.
 */
export function getLocalDateKey(date = new Date(), timeZone = env.appTimezone) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}
