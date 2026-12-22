import { env } from '../config/env.js';
import { getLocalDateKey, getLocalTimestamp } from '../utils/timezone.js';

/**
 * GET /api/health
 * Confirms the API server is running and reports active environment metadata.
 */
export function getHealth(_req, res) {
  const now = new Date();

  res.status(200).json({
    status: 'ok',
    service: 'MyFinance API',
    version: '0.1.0',
    environment: env.nodeEnv,
    timezone: env.appTimezone,
    localDate: getLocalDateKey(now),
    localTime: getLocalTimestamp(now),
    currency: 'ETB',
    uptimeSeconds: Math.round(process.uptime()),
  });
}
