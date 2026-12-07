const mongoose = require('mongoose');

const statusHistoryEntrySchema = new mongoose.Schema({
  status: {
    type: String,
    enum: ['submitted', 'reviewing', 'interview', 'offer', 'rejected'],
    required: true
  },
  changedAt: { type: Date, required: true, default: Date.now }
}, { _id: false });

const applicationSchema = new mongoose.Schema({
  job: { type: mongoose.Schema.Types.ObjectId, ref: 'Job', required: true, index: true },
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  coverLetter: { type: String, trim: true, maxlength: 3000, default: '' },
  resumeUrl: { type: String, trim: true, maxlength: 500, default: '' },
  resumeFileId: { type: mongoose.Schema.Types.ObjectId, ref: 'StudentResume', default: null },
  resumeFileName: { type: String, trim: true, maxlength: 120, default: '' },
  status: {
    type: String,
    enum: ['submitted', 'reviewing', 'interview', 'offer', 'rejected'],
    default: 'submitted'
  },
  statusHistory: { type: [statusHistoryEntrySchema], default: [] },
  employerNote: { type: String, trim: true, maxlength: 1000, default: '' },
  tags: [{ type: String, trim: true, maxlength: 40 }]
}, { timestamps: true });

applicationSchema.index({ job: 1, student: 1 }, { unique: true });

module.exports = mongoose.model('Application', applicationSchema);
