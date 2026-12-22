import { PrismaClient } from '@prisma/client';
import { env } from '../config/env.js';

const globalForPrisma = globalThis;

/**
 * Shared PrismaClient singleton to avoid exhausting PostgreSQL connections
 * during `node --watch` reloads in development.
 */
export const prisma =
  globalForPrisma.__myfinancePrisma ??
  new PrismaClient({
    log: env.nodeEnv === 'development' ? ['warn', 'error'] : ['error'],
  });

if (env.nodeEnv !== 'production') {
  globalForPrisma.__myfinancePrisma = prisma;
}

/**
 * Lightweight database connectivity check for /api/health.
 * Returns 'not_configured' if DATABASE_URL is missing or still has placeholder values.
 */
export async function checkDatabaseHealth() {
  if (
    !env.databaseUrl ||
    env.databaseUrl.includes('USER:PASSWORD@')
  ) {
    return { status: 'not_configured' };
  }

  try {
    await prisma.$queryRaw`SELECT 1`;
    return { status: 'connected' };
  } catch (error) {
    return {
      status: 'disconnected',
      message: env.nodeEnv === 'development' ? error.message : undefined,
    };
  }
}

export async function disconnectDatabase() {
  await prisma.$disconnect();
}
