import { prisma } from '../models/prisma.js';

const VALID_CATEGORY_TYPES = new Set(['INCOME', 'EXPENSE']);

function createHttpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

export async function listCategories(userId, { type } = {}) {
  if (type && !VALID_CATEGORY_TYPES.has(type)) {
    throw createHttpError(400, 'Invalid category type filter.');
  }

  return prisma.category.findMany({
    where: {
      userId,
      ...(type ? { type } : {}),
    },
    orderBy: [{ type: 'asc' }, { isDefault: 'desc' }, { name: 'asc' }],
  });
}

export async function createCategory(userId, { name, type, color, icon }) {
  const trimmedName = typeof name === 'string' ? name.trim() : '';
  if (!trimmedName || trimmedName.length < 2) {
    throw createHttpError(400, 'Category name must be at least 2 characters.');
  }
  if (!VALID_CATEGORY_TYPES.has(type)) {
    throw createHttpError(400, 'Category type must be INCOME or EXPENSE.');
  }

  const existing = await prisma.category.findUnique({
    where: { userId_name_type: { userId, name: trimmedName, type } },
    select: { id: true },
  });
  if (existing) {
    throw createHttpError(409, 'A category with this name and type already exists.');
  }

  return prisma.category.create({
    data: {
      userId,
      name: trimmedName,
      type,
      color: typeof color === 'string' && color.trim() ? color.trim() : null,
      icon: typeof icon === 'string' && icon.trim() ? icon.trim() : null,
      isDefault: false,
    },
  });
}

export async function deleteCategory(userId, categoryId) {
  const existing = await prisma.category.findFirst({
    where: { id: categoryId, userId },
    select: { id: true },
  });
  if (!existing) {
    throw createHttpError(404, 'Category not found.');
  }

  await prisma.category.delete({ where: { id: categoryId } });
}
