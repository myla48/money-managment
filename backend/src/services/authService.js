import { createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { env } from '../config/env.js';
import { prisma } from '../models/prisma.js';
import { SAFE_USER_SELECT } from '../middleware/auth.js';
import {
  getPasswordValidationError,
  hashPassword,
  verifyPassword,
} from '../utils/password.js';
import {
  isEmailConfigured,
  sendPasswordResetCodeEmail,
} from './emailService.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RESET_CODE_EXPIRY_MINUTES = 10;
const RESET_TOKEN_EXPIRY_MINUTES = 10;
const RESEND_COOLDOWN_SECONDS = 60;
const MAX_VERIFICATION_ATTEMPTS = 5;

const GENERIC_FORGOT_PASSWORD_MESSAGE =
  'If an account exists for that email address, we have sent a 6-digit verification code.';

const DEFAULT_CATEGORIES = [
  { name: 'Salary', type: 'INCOME', color: '#16a34a', icon: 'briefcase' },
  { name: 'Freelance', type: 'INCOME', color: '#0d9488', icon: 'laptop' },
  { name: 'Other Income', type: 'INCOME', color: '#64748b', icon: 'plus-circle' },
  { name: 'Food & Groceries', type: 'EXPENSE', color: '#ea580c', icon: 'utensils' },
  { name: 'Transport', type: 'EXPENSE', color: '#0284c7', icon: 'bus' },
  { name: 'Rent & Housing', type: 'EXPENSE', color: '#dc2626', icon: 'home' },
  { name: 'Utilities & Telecom', type: 'EXPENSE', color: '#ca8a04', icon: 'zap' },
  { name: 'Healthcare', type: 'EXPENSE', color: '#e11d48', icon: 'heart-pulse' },
  { name: 'Clothing', type: 'EXPENSE', color: '#7c3aed', icon: 'shirt' },
  { name: 'Asrat Bekurat', type: 'EXPENSE', color: '#0f766e', icon: 'heart-handshake' },
  { name: 'Other Expense', type: 'EXPENSE', color: '#64748b', icon: 'tag' },
];

function createHttpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function normalizeEmail(email) {
  return typeof email === 'string' ? email.trim().toLowerCase() : '';
}

function hashSecretValue(value) {
  return createHmac('sha256', env.sessionSecret)
    .update(String(value))
    .digest('hex');
}

function hashesMatch(a, b) {
  if (!a || !b || typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a, 'hex');
  const bufB = Buffer.from(b, 'hex');
  if (bufA.length === 0 || bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

function generateSixDigitCode() {
  return String(randomInt(100000, 1000000));
}

function generateResetToken() {
  return randomBytes(32).toString('base64url');
}

export async function registerUser({ name, email, password }) {
  const trimmedName = typeof name === 'string' ? name.trim() : '';
  const normalizedEmail = normalizeEmail(email);

  if (!trimmedName || trimmedName.length < 2) {
    throw createHttpError(400, 'Name must be at least 2 characters.');
  }
  if (!EMAIL_REGEX.test(normalizedEmail)) {
    throw createHttpError(400, 'Please enter a valid email address.');
  }

  const passwordError = getPasswordValidationError(password);
  if (passwordError) {
    throw createHttpError(400, passwordError);
  }

  const existing = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    select: { id: true },
  });

  if (existing) {
    throw createHttpError(409, 'An account with this email already exists.');
  }

  const passwordHash = await hashPassword(password);

  const user = await prisma.$transaction(async (tx) => {
    const createdUser = await tx.user.create({
      data: {
        name: trimmedName,
        email: normalizedEmail,
        passwordHash,
        currency: 'ETB',
        timezone: 'Africa/Addis_Ababa',
      },
      select: {
        ...SAFE_USER_SELECT,
        tokenVersion: true,
      },
    });

    await tx.category.createMany({
      data: DEFAULT_CATEGORIES.map((category) => ({
        userId: createdUser.id,
        name: category.name,
        type: category.type,
        color: category.color,
        icon: category.icon,
        isDefault: true,
      })),
    });

    return createdUser;
  });

  return user;
}

export async function loginUser({ email, password }) {
  const normalizedEmail = normalizeEmail(email);

  if (!normalizedEmail || typeof password !== 'string' || !password) {
    throw createHttpError(400, 'Email and password are required.');
  }

  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
  });

  if (!user) {
    throw createHttpError(401, 'Invalid email or password.');
  }

  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) {
    throw createHttpError(401, 'Invalid email or password.');
  }

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    currency: user.currency,
    timezone: user.timezone,
    tokenVersion: user.tokenVersion,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export async function requestPasswordReset({ email }) {
  const normalizedEmail = normalizeEmail(email);

  if (!EMAIL_REGEX.test(normalizedEmail)) {
    throw createHttpError(400, 'Please enter a valid email address.');
  }

  // Never pretend an email was sent if SMTP is not configured
  if (!isEmailConfigured()) {
    throw createHttpError(
      503,
      'Email delivery is not configured on this server. Please contact the administrator.',
    );
  }

  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    select: { id: true, email: true },
  });

  // Always return a generic message so attackers cannot enumerate registered emails
  if (!user) {
    return {
      message: GENERIC_FORGOT_PASSWORD_MESSAGE,
      resendCooldownSeconds: RESEND_COOLDOWN_SECONDS,
    };
  }

  const now = new Date();
  const latestReset = await prisma.passwordReset.findFirst({
    where: { userId: user.id },
    orderBy: { createdAt: 'desc' },
    select: { createdAt: true },
  });

  if (latestReset) {
    const elapsedSeconds = (now.getTime() - latestReset.createdAt.getTime()) / 1000;
    if (elapsedSeconds < RESEND_COOLDOWN_SECONDS) {
      const waitSeconds = Math.ceil(RESEND_COOLDOWN_SECONDS - elapsedSeconds);
      throw createHttpError(
        429,
        `Please wait ${waitSeconds} seconds before requesting another verification code.`,
      );
    }
  }

  const code = generateSixDigitCode();
  const codeHash = hashSecretValue(`${user.id}:${code}`);
  const expiresAt = new Date(now.getTime() + RESET_CODE_EXPIRY_MINUTES * 60 * 1000);

  await prisma.$transaction(async (tx) => {
    await tx.passwordReset.updateMany({
      where: {
        userId: user.id,
        usedAt: null,
        invalidatedAt: null,
      },
      data: { invalidatedAt: now },
    });

    await tx.passwordReset.create({
      data: {
        userId: user.id,
        codeHash,
        expiresAt,
        maxAttempts: MAX_VERIFICATION_ATTEMPTS,
      },
    });
  });

  try {
    await sendPasswordResetCodeEmail({
      to: user.email,
      code,
      expiresMinutes: RESET_CODE_EXPIRY_MINUTES,
    });
  } catch {
    // Invalidate the newly created reset record if email sending fails
    await prisma.passwordReset.updateMany({
      where: {
        userId: user.id,
        codeHash,
        usedAt: null,
      },
      data: { invalidatedAt: new Date() },
    });
    throw createHttpError(
      502,
      'Unable to send verification email right now. Please try again shortly.',
    );
  }

  return {
    message: GENERIC_FORGOT_PASSWORD_MESSAGE,
    resendCooldownSeconds: RESEND_COOLDOWN_SECONDS,
  };
}

export async function verifyResetCode({ email, code }) {
  const normalizedEmail = normalizeEmail(email);
  const trimmedCode = typeof code === 'string' ? code.trim() : '';

  if (!EMAIL_REGEX.test(normalizedEmail)) {
    throw createHttpError(400, 'Please enter a valid email address.');
  }
  if (!/^\d{6}$/.test(trimmedCode)) {
    throw createHttpError(400, 'Please enter the 6-digit verification code.');
  }

  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    select: { id: true },
  });

  if (!user) {
    throw createHttpError(400, 'Invalid or expired verification code.');
  }

  const resetRecord = await prisma.passwordReset.findFirst({
    where: {
      userId: user.id,
      usedAt: null,
      invalidatedAt: null,
    },
    orderBy: { createdAt: 'desc' },
  });

  if (!resetRecord) {
    throw createHttpError(400, 'Invalid or expired verification code.');
  }

  const now = new Date();
  if (now > resetRecord.expiresAt) {
    throw createHttpError(400, 'Verification code has expired. Please request a new code.');
  }

  if (resetRecord.attemptCount >= resetRecord.maxAttempts) {
    throw createHttpError(
      429,
      'Too many invalid attempts. Please request a new verification code.',
    );
  }

  const expectedHash = hashSecretValue(`${user.id}:${trimmedCode}`);
  if (!hashesMatch(expectedHash, resetRecord.codeHash)) {
    const updated = await prisma.passwordReset.update({
      where: { id: resetRecord.id },
      data: { attemptCount: { increment: 1 } },
      select: { attemptCount: true, maxAttempts: true },
    });
    const remaining = Math.max(0, updated.maxAttempts - updated.attemptCount);
    if (remaining === 0) {
      throw createHttpError(
        429,
        'Too many invalid attempts. Please request a new verification code.',
      );
    }
    throw createHttpError(
      400,
      `Invalid verification code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`,
    );
  }

  const resetToken = generateResetToken();
  const resetTokenHash = hashSecretValue(`${user.id}:token:${resetToken}`);
  const resetExpiresAt = new Date(now.getTime() + RESET_TOKEN_EXPIRY_MINUTES * 60 * 1000);

  await prisma.passwordReset.update({
    where: { id: resetRecord.id },
    data: {
      verifiedAt: now,
      resetTokenHash,
      resetExpiresAt,
    },
  });

  return {
    message: 'Verification successful. You can now set a new password.',
    resetToken,
  };
}

export async function resetPassword({ email, resetToken, password, confirmPassword }) {
  const normalizedEmail = normalizeEmail(email);
  const token = typeof resetToken === 'string' ? resetToken.trim() : '';

  if (!EMAIL_REGEX.test(normalizedEmail) || !token) {
    throw createHttpError(400, 'Invalid password reset authorization.');
  }

  if (confirmPassword !== undefined && password !== confirmPassword) {
    throw createHttpError(400, 'Passwords do not match.');
  }

  const passwordError = getPasswordValidationError(password);
  if (passwordError) {
    throw createHttpError(400, passwordError);
  }

  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    select: { id: true },
  });

  if (!user) {
    throw createHttpError(400, 'Invalid or expired password reset authorization.');
  }

  const resetRecord = await prisma.passwordReset.findFirst({
    where: {
      userId: user.id,
      usedAt: null,
      invalidatedAt: null,
      verifiedAt: { not: null },
    },
    orderBy: { createdAt: 'desc' },
  });

  if (!resetRecord || !resetRecord.resetTokenHash || !resetRecord.resetExpiresAt) {
    throw createHttpError(400, 'Invalid or expired password reset authorization.');
  }

  const now = new Date();
  if (now > resetRecord.resetExpiresAt) {
    throw createHttpError(
      400,
      'Your password reset session has expired. Please start again.',
    );
  }

  const expectedTokenHash = hashSecretValue(`${user.id}:token:${token}`);
  if (!hashesMatch(expectedTokenHash, resetRecord.resetTokenHash)) {
    throw createHttpError(400, 'Invalid or expired password reset authorization.');
  }

  const passwordHash = await hashPassword(password);

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: user.id },
      data: {
        passwordHash,
        tokenVersion: { increment: 1 },
      },
    });

    await tx.passwordReset.update({
      where: { id: resetRecord.id },
      data: {
        usedAt: now,
      },
    });

    await tx.passwordReset.updateMany({
      where: {
        userId: user.id,
        id: { not: resetRecord.id },
        usedAt: null,
        invalidatedAt: null,
      },
      data: {
        invalidatedAt: now,
      },
    });
  });

  return {
    message: 'Your password has been updated successfully. Please sign in.',
  };
}
