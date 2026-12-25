import bcrypt from 'bcryptjs';

const SALT_ROUNDS = 12;

export const PASSWORD_RULES = [
  {
    key: 'minLength',
    label: 'At least 8 characters',
    test: (value) => value.length >= 8,
  },
  {
    key: 'uppercase',
    label: 'At least one uppercase letter',
    test: (value) => /[A-Z]/.test(value),
  },
  {
    key: 'lowercase',
    label: 'At least one lowercase letter',
    test: (value) => /[a-z]/.test(value),
  },
  {
    key: 'number',
    label: 'At least one number',
    test: (value) => /[0-9]/.test(value),
  },
  {
    key: 'special',
    label: 'At least one special character',
    test: (value) => /[^A-Za-z0-9]/.test(value),
  },
];

export function evaluatePasswordStrength(password) {
  const value = typeof password === 'string' ? password : '';
  const requirements = PASSWORD_RULES.map((rule) => ({
    key: rule.key,
    label: rule.label,
    met: rule.test(value),
  }));
  const missing = requirements.filter((req) => !req.met);
  return {
    isValid: value.length > 0 && missing.length === 0,
    requirements,
    missing,
  };
}

export function getPasswordValidationError(password) {
  if (typeof password !== 'string' || !password) {
    return 'Password is required.';
  }
  const { isValid, missing } = evaluatePasswordStrength(password);
  if (!isValid) {
    return `Password does not meet requirements: ${missing
      .map((item) => item.label.toLowerCase())
      .join(', ')}.`;
  }
  return null;
}

export async function hashPassword(plainText) {
  return bcrypt.hash(plainText, SALT_ROUNDS);
}

export async function verifyPassword(plainText, passwordHash) {
  if (!passwordHash || !passwordHash.startsWith('$2')) {
    return false;
  }
  return bcrypt.compare(plainText, passwordHash);
}
