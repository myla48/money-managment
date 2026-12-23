import { prisma } from '../models/prisma.js';
import { SAFE_USER_SELECT } from '../middleware/auth.js';
import { hashPassword, verifyPassword } from '../utils/password.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;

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

export async function registerUser({ name, email, password }) {
  const trimmedName = typeof name === 'string' ? name.trim() : '';
  const normalizedEmail = normalizeEmail(email);

  if (!trimmedName || trimmedName.length < 2) {
    throw createHttpError(400, 'Name must be at least 2 characters.');
  }
  if (!EMAIL_REGEX.test(normalizedEmail)) {
    throw createHttpError(400, 'Please enter a valid email address.');
  }
  if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
    throw createHttpError(
      400,
      `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`,
    );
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
      select: SAFE_USER_SELECT,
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
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}
