const mongoose = require('mongoose');

const savedSearchSchema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  query: { type: String, trim: true, maxlength: 100, default: '' },
  category: { type: String, trim: true, maxlength: 60, default: '' },
  workMode: { type: String, enum: ['', 'Remote', 'Hybrid', 'On-site'], default: '' },
  emailAlerts: { type: Boolean, default: false }
}, { timestamps: true });

module.exports = mongoose.model('SavedSearch', savedSearchSchema);
