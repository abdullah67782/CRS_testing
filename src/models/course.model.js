const mongoose = require('mongoose');

const courseSchema = new mongoose.Schema({
  code: { type: String, required: true, unique: true },
  title: { type: String, required: true },
  department: { type: String, required: true },
  creditHours: { type: Number, required: true, min: 1, max: 6 },
  capacity: { type: Number, required: true, min: 1, max: 500 },
  enrolled: { type: Number, default: 0, min: 0 },
}, {
  timestamps: true,
  toJSON: {
    transform: (doc, ret) => ({
      code: ret.code, title: ret.title, department: ret.department,
      creditHours: ret.creditHours, capacity: ret.capacity, enrolled: ret.enrolled,
    }),
  },
});

module.exports = mongoose.models.Course || mongoose.model('Course', courseSchema);
