import dotenv from 'dotenv';

dotenv.config();

const DEFAULT_TIMEZONE = 'Africa/Addis_Ababa';

export const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  appTimezone: process.env.APP_TIMEZONE || DEFAULT_TIMEZONE,
  databaseUrl: process.env.DATABASE_URL || '',
  sessionSecret:
    process.env.SESSION_SECRET || 'dev-only-insecure-session-secret-change-me',
  sessionCookieName: process.env.SESSION_COOKIE_NAME || 'myfinance_session',
  sessionTtlDays: Number(process.env.SESSION_TTL_DAYS) || 7,
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_SECURE === 'true',
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.SMTP_FROM || process.env.EMAIL_FROM || '',
  },
};
