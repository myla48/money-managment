import { env } from '../config/env.js';
import { checkDatabaseHealth } from '../models/prisma.js';
import { getLocalDateKey, getLocalTimestamp } from '../utils/timezone.js';

/**
 * GET /api/health
 * Confirms the API server is running and reports active environment & database metadata.
 */
export async function getHealth(_req, res) {
  const now = new Date();
  const database = await checkDatabaseHealth();

  res.status(200).json({
    status: 'ok',
    service: 'MyFinance API',
    version: '0.2.0',
    environment: env.nodeEnv,
    timezone: env.appTimezone,
    localDate: getLocalDateKey(now),
    localTime: getLocalTimestamp(now),
    currency: 'ETB',
    database,
    uptimeSeconds: Math.round(process.uptime()),
  });
}
