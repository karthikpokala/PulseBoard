import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../app.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { env } from '../config/env.js';
import { seedDatabase } from './seedData.js';

// Local convenience runner when MongoDB isn't installed yet.
// Production and normal `npm run dev` always use MONGODB_URI from .env.
async function startDemo() {
  if (!env.jwtSecret) {
    env.jwtSecret = 'pulseboard-local-demo-secret';
    process.env.JWT_SECRET = env.jwtSecret;
  }

  const mongod = await MongoMemoryServer.create();
  const uri = mongod.getUri();
  await connectDB(uri);

  const summary = await seedDatabase({ clearExisting: true });
  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(`PulseBoard demo API running on http://localhost:${env.port}`);
    console.log(`Using temporary in-memory MongoDB (${uri})`);
    console.log(`Seeded demo login: ${summary.userEmail} / ${summary.userPassword}`);
  });

  const shutdown = async () => {
    server.close(async () => {
      await disconnectDB();
      await mongod.stop();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startDemo().catch((err) => {
  console.error('Demo startup failed:', err);
  process.exit(1);
});
