import app from './app.js';
import { env } from './config/env.js';
import { disconnectDatabase } from './models/prisma.js';

const server = app.listen(env.port, () => {
  console.log(
    `MyFinance API running on http://localhost:${env.port} (${env.nodeEnv}, tz: ${env.appTimezone})`,
  );
});

// Graceful shutdown handling
async function shutdown(signal) {
  console.log(`${signal} received. Closing MyFinance API server...`);
  server.close(async () => {
    await disconnectDatabase();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
