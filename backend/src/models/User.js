const mongoose = require('mongoose');

const leetcodeProgressSchema = new mongoose.Schema({
  questionId: { type: String, required: true, trim: true },
  completedAt: { type: Date, required: true, default: Date.now }
}, { _id: false });

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ['student', 'employer'], required: true },
  school: { type: String, trim: true, maxlength: 120 },
  major: { type: String, trim: true, maxlength: 100 },
  graduationYear: { type: Number, min: 2020, max: 2100 },
  bio: { type: String, trim: true, maxlength: 1000, default: '' },
  portfolioUrl: { type: String, trim: true, maxlength: 250, default: '' },
  linkedinUrl: { type: String, trim: true, maxlength: 250, default: '' },
  resumeUrl: { type: String, trim: true, maxlength: 500, default: '' },
  resumeFileId: { type: mongoose.Schema.Types.ObjectId, ref: 'StudentResume', default: null },
  resumeFileName: { type: String, trim: true, maxlength: 120, default: '' },
  resumeUploadedAt: { type: Date, default: null },
  skills: [{ type: String, trim: true, maxlength: 40 }],
  company: { type: String, trim: true, maxlength: 120 },
  companyWebsite: { type: String, trim: true, maxlength: 250, default: '' },
  companyDescription: { type: String, trim: true, maxlength: 2000, default: '' },
  companyLinkedIn: { type: String, trim: true, maxlength: 250, default: '' },
  industry: { type: String, trim: true, maxlength: 80, default: '' },
  companySize: { type: String, trim: true, maxlength: 40, default: '' },
  savedJobs: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Job' }],
  leetcodeProgress: { type: [leetcodeProgressSchema], default: [] }
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);
