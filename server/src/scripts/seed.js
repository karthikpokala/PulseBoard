import { connectDB, disconnectDB } from '../config/db.js';
import { assertRequiredEnv, env } from '../config/env.js';
import { seedDatabase } from './seedData.js';

async function run() {
  assertRequiredEnv({ requireMongo: true });
  await connectDB(env.mongoUri);

  const reset = process.argv.includes('--reset');
  const summary = await seedDatabase({ clearExisting: reset });

  console.log('Seed complete:', summary);
  console.log(`Demo login: ${summary.userEmail} / ${summary.userPassword}`);
  await disconnectDB();
}

run().catch(async (err) => {
  console.error('Seed failed:', err.message);
  await disconnectDB();
  process.exit(1);
});
