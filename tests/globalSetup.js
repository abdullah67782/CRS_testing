// Uses MONGO_URI if you have a real test database (as in CI), otherwise starts
// an in-memory MongoDB so the suite runs anywhere.
module.exports = async () => {
  process.env.JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || 'test-secret';
  if (!process.env.MONGO_URI) {
    const { MongoMemoryServer } = require('mongodb-memory-server');
    const mongo = await MongoMemoryServer.create();
    globalThis.__MONGO__ = mongo;
    process.env.MONGO_URI = mongo.getUri('crs_test');
  }
};
