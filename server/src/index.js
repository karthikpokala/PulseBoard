import { createApp } from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import { assertRequiredEnv, env } from './config/env.js';

async function start() {
  assertRequiredEnv({ requireMongo: true });
  await connectDB(env.mongoUri);
  console.log('Connected to MongoDB');

  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(`PulseBoard API running on http://localhost:${env.port}`);
  });

  const shutdown = async (signal) => {
    console.log(`\nReceived ${signal}, shutting down...`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start().catch((err) => {
  console.error('Failed to start server:', err.message);
  process.exit(1);
});
