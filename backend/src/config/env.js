import dotenv from 'dotenv';

dotenv.config();

const DEFAULT_TIMEZONE = 'Africa/Addis_Ababa';

export const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  appTimezone: process.env.APP_TIMEZONE || DEFAULT_TIMEZONE,
  databaseUrl: process.env.DATABASE_URL || '',
};
