// Starts the API on a port. If MONGO_URI is not set (no local MongoDB), it falls
// back to an in-memory MongoDB and seeds the demo users, so `npm start` and
// `npm run test:api` work on a laptop without a database installed.
const mongoose = require('mongoose');
const createApp = require('./src/app');
const { logger } = require('./src/utils/logger');
const { seed } = require('./scripts/seed');

const PORT = Number(process.env.PORT) || 3000;

async function main() {
  let uri = process.env.MONGO_URI;
  let memory;
  if (!uri) {
    const { MongoMemoryServer } = require('mongodb-memory-server');
    memory = await MongoMemoryServer.create();
    uri = memory.getUri('crs_dev');
    logger.warn('MONGO_URI not set: using an in-memory MongoDB (data is lost on exit)');
  }
  await mongoose.connect(uri);
  if (memory || process.env.SEED_ON_START === '1') await seed();

  const app = await createApp();
  const server = app.listen(PORT, () => logger.info({ port: PORT }, 'crs-api listening'));

  const stop = async () => {
    server.close();
    await mongoose.disconnect();
    if (memory) await memory.stop();
    process.exit(0);
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}

main().catch(err => {
  logger.fatal({ err }, 'failed to start');
  process.exit(1);
});
