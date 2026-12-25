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

  const metCount = requirements.filter((r) => r.met).length;
  const isValid = value.length > 0 && metCount === requirements.length;

  let level = 'weak';
  let label = 'Weak';
  let percent = 0;

  if (!value) {
    percent = 0;
  } else if (metCount <= 2) {
    level = 'weak';
    label = 'Weak';
    percent = 25;
  } else if (metCount <= 3) {
    level = 'fair';
    label = 'Fair';
    percent = 50;
  } else if (metCount === 4) {
    level = 'strong';
    label = 'Strong';
    percent = 75;
  } else {
    level = 'very-strong';
    label = 'Very Strong';
    percent = 100;
  }

  return {
    value,
    requirements,
    metCount,
    totalRules: requirements.length,
    isValid,
    level,
    label,
    percent,
  };
}
