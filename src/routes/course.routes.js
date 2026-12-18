const express = require('express');
const service = require('../services/course.service');
const { validateCourse } = require('../validation/course.validation');
const { authenticate, requireRole } = require('../middleware/auth');
const { HttpError } = require('../utils/errors');

const router = express.Router();

router.get('/', async (req, res) => {
  res.json({ data: await service.list() });
});

router.get('/:code', async (req, res) => {
  res.json({ data: await service.getByCode(req.params.code) });
});

router.post('/', authenticate, requireRole('teacher', 'admin'), async (req, res) => {
  const { value, details } = validateCourse(req.body);
  if (details.length) throw new HttpError(422, 'VALIDATION_FAILED', details);
  const course = await service.create(value);
  res.status(201).location(`${req.baseUrl}/${course.code}`).json({ data: course });
});

// Graded task 2: PATCH matrix
router.patch('/:code', authenticate, requireRole('teacher', 'admin'), async (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  if (body.code !== undefined) {
    throw new HttpError(422, 'READ_ONLY_FIELD', [{ field: 'code', message: 'cannot be changed' }]);
  }
  const { value, details } = validateCourse(body, {
    partial: true, fields: ['title', 'department', 'creditHours', 'capacity'],
  });
  if (details.length) throw new HttpError(422, 'VALIDATION_FAILED', details);
  res.json({ data: await service.update(req.params.code, value) });
});

router.delete('/:code', authenticate, requireRole('admin'), async (req, res) => {
  await service.remove(req.params.code);
  res.status(204).end();
});

module.exports = router;
