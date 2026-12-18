// The service layer never sees req, yet its log lines carry the correlation id
// (AsyncLocalStorage, Activity 14.4).
const Course = require('../models/course.model');
const { HttpError } = require('../utils/errors');
const { logger } = require('../utils/logger');

async function list() {
  return Course.find().sort({ code: 1 });
}

async function getByCode(code) {
  const course = await Course.findOne({ code });
  if (!course) throw new HttpError(404, 'NOT_FOUND');
  return course;
}

async function create(data) {
  try {
    const course = await Course.create({ ...data, enrolled: 0 });
    logger.info({ event: 'db.course.saved', code: course.code }, 'db: course persisted');
    return course;
  } catch (err) {
    if (err.code === 11000) throw new HttpError(409, 'DUPLICATE_CODE');
    throw err;
  }
}

async function update(code, changes) {
  const course = await Course.findOneAndUpdate({ code }, { $set: changes }, { new: true, runValidators: true });
  if (!course) throw new HttpError(404, 'NOT_FOUND');
  logger.info({ event: 'db.course.updated', code, fields: Object.keys(changes) }, 'db: course updated');
  return course;
}

async function remove(code) {
  const { deletedCount } = await Course.deleteOne({ code });
  if (deletedCount === 0) throw new HttpError(404, 'NOT_FOUND');
  logger.info({ event: 'db.course.deleted', code }, 'db: course deleted');
}

module.exports = { list, getByCode, create, update, remove };
