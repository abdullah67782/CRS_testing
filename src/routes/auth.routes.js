const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/user.model');
const { HttpError } = require('../utils/errors');
const { logger } = require('../utils/logger');
const { jwtSecret } = require('../config');

const router = express.Router();

router.post('/login', async (req, res) => {
  const { email, password } = req.body || {};
  if (typeof email !== 'string' || typeof password !== 'string') {
    const details = [];
    if (typeof email !== 'string') details.push({ field: 'email', message: 'is required' });
    if (typeof password !== 'string') details.push({ field: 'password', message: 'is required' });
    throw new HttpError(422, 'VALIDATION_FAILED', details);
  }
  const user = await User.findOne({ email: email.toLowerCase().trim() });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    logger.warn({ email }, 'login failed'); // never the password
    throw new HttpError(401, 'INVALID_CREDENTIALS');
  }
  const accessToken = jwt.sign(
    { sub: user.id, role: user.role, email: user.email }, jwtSecret(), { expiresIn: '15m' },
  );
  logger.info({ userId: user.id, role: user.role }, 'login succeeded');
  res.json({ accessToken });
});

module.exports = router;
