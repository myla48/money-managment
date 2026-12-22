const AMOUNT_PATTERN = /^\d+(?:\.\d{1,2})?$/;

function createValidationError(message) {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
}

/**
 * Parses a positive or non-negative decimal input into integer santim (cents).
 * Avoids IEEE-754 floating-point drift in balance calculations.
 */
export function parseAmountToCents(input, { allowZero = false, fieldName = 'Amount' } = {}) {
  const raw = typeof input === 'number' ? String(input) : typeof input === 'string' ? input.trim() : '';

  if (!raw || !AMOUNT_PATTERN.test(raw)) {
    throw createValidationError(
      `${fieldName} must be a valid non-negative number with up to 2 decimal places.`,
    );
  }

  const [wholePart, fracPart = ''] = raw.split('.');
  const paddedFrac = fracPart.padEnd(2, '0');
  const cents = Number(wholePart) * 100 + Number(paddedFrac);

  if (!Number.isSafeInteger(cents)) {
    throw createValidationError(`${fieldName} is too large.`);
  }

  if (!allowZero && cents <= 0) {
    throw createValidationError(`${fieldName} must be greater than 0.`);
  }

  return cents;
}

/**
 * Converts a Prisma Decimal (or string/number) into integer santim (cents).
 */
export function decimalToCents(value) {
  if (value === null || value === undefined) return 0;
  const raw = typeof value === 'string' ? value.trim() : value.toString();
  const negative = raw.startsWith('-');
  const unsigned = negative ? raw.slice(1) : raw;
  const [wholePart, fracPart = ''] = unsigned.split('.');
  const paddedFrac = fracPart.slice(0, 2).padEnd(2, '0');
  const cents = Number(wholePart || '0') * 100 + Number(paddedFrac);
  return negative ? -cents : cents;
}

/**
 * Formats integer santim (cents) as a fixed 2-decimal string (e.g. "1250.50").
 */
export function centsToDecimalString(cents) {
  const negative = cents < 0;
  const abs = Math.abs(Math.trunc(cents));
  const whole = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, '0');
  return `${negative ? '-' : ''}${whole}.${frac}`;
}
