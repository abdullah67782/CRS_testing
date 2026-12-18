// Seeds demo accounts used by the Postman collection (never real credentials).
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const User = require('../src/models/user.model');

const DEMO_PASSWORD = 'password123';
const USERS = [
  { email: 'teacher@example.com', role: 'teacher' },
  { email: 'student@example.com', role: 'student' },
  { email: 'admin@example.com', role: 'admin' },
];

async function seed() {
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  for (const u of USERS) {
    await User.updateOne({ email: u.email }, { $set: { ...u, passwordHash } }, { upsert: true });
  }
  return USERS.length;
}

if (require.main === module) {
  (async () => {
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/crs_test');
    const n = await seed();
    console.log(`seeded ${n} demo users`);
    await mongoose.disconnect();
  })().catch(err => { console.error(err); process.exit(1); });
}

module.exports = { seed };
