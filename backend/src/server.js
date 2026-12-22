import app from './app.js';
import { env } from './config/env.js';

const server = app.listen(env.port, () => {
  console.log(
    `MyFinance API running on http://localhost:${env.port} (${env.nodeEnv}, tz: ${env.appTimezone})`,
  );
});

// Graceful shutdown handling
function shutdown(signal) {
  console.log(`${signal} received. Closing MyFinance API server...`);
  server.close(() => {
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
