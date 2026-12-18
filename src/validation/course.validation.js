// Whitelist validation: only these fields ever reach the database, so a client
// cannot mass-assign "enrolled" or anything else.
const rules = {
  code: v => (typeof v === 'string' && /^[A-Z]{2,4}\d{3}$/.test(v)) || 'must look like CS101 (2-4 capitals, 3 digits)',
  title: v => (typeof v === 'string' && v.trim().length >= 3 && v.trim().length <= 120) || 'must be a string of 3-120 characters',
  department: v => (typeof v === 'string' && v.trim().length >= 2 && v.trim().length <= 50) || 'must be a string of 2-50 characters',
  creditHours: v => (Number.isInteger(v) && v >= 1 && v <= 6) || 'must be an integer from 1 to 6',
  capacity: v => (Number.isInteger(v) && v >= 1 && v <= 500) || 'must be an integer from 1 to 500',
};

function validateCourse(input, { partial = false, fields = Object.keys(rules) } = {}) {
  const body = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
  const value = {};
  const details = [];
  for (const field of fields) {
    if (body[field] === undefined) {
      if (!partial) details.push({ field, message: 'is required' });
      continue;
    }
    const ok = rules[field](body[field]);
    if (ok === true) value[field] = typeof body[field] === 'string' ? body[field].trim() : body[field];
    else details.push({ field, message: ok });
  }
  if (partial && details.length === 0 && Object.keys(value).length === 0) {
    details.push({ field: 'body', message: 'no updatable field given' });
  }
  return { value, details };
}

module.exports = { validateCourse };
