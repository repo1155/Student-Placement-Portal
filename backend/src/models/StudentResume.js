const mongoose = require('mongoose');

const studentResumeSchema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  fileName: { type: String, required: true, maxlength: 120 },
  contentType: { type: String, enum: ['application/pdf'], default: 'application/pdf' },
  size: { type: Number, required: true, max: 5 * 1024 * 1024 },
  data: { type: Buffer, required: true, select: false }
}, { timestamps: true });

module.exports = mongoose.model('StudentResume', studentResumeSchema);
