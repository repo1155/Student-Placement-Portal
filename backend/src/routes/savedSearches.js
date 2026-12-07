const express = require('express');
const { z } = require('zod');
const SavedSearch = require('../models/SavedSearch');
const { authenticate, requireRole } = require('../middleware/auth');
const { asyncRoute, validate } = require('../utils/validation');
const { config } = require('../config');

const router = express.Router();
router.use(authenticate, requireRole('student'));

const searchFields = {
  query: z.string().trim().max(100).optional().default(''),
  category: z.string().trim().max(60).optional().default(''),
  workMode: z.enum(['', 'Remote', 'Hybrid', 'On-site']).optional().default(''),
  emailAlerts: z.boolean().optional().default(false)
};

router.get('/', asyncRoute(async (req, res) => {
  const searches = await SavedSearch.find({ student: req.user.id }).sort({ createdAt: -1 }).lean();
  res.json({ searches, emailAlertsConfigured: config.smtp.configured });
}));

router.post('/', asyncRoute(async (req, res) => {
  const data = validate(z.object(searchFields).refine(
    (value) => Boolean(value.query || value.category || value.workMode),
    'Add a keyword, category, or work mode to save a search.'
  ), req.body);
  const search = await SavedSearch.create({ ...data, student: req.user.id });
  res.status(201).json({
    search,
    emailAlertsConfigured: config.smtp.configured,
    emailAlertsMessage: data.emailAlerts && !config.smtp.configured
      ? 'Saved successfully. Email alerts require SMTP configuration.'
      : undefined
  });
}));

router.patch('/:id', asyncRoute(async (req, res) => {
  const data = validate(z.object({ emailAlerts: z.boolean() }), req.body);
  const search = await SavedSearch.findOneAndUpdate(
    { _id: req.params.id, student: req.user.id },
    { emailAlerts: data.emailAlerts },
    { new: true, runValidators: true }
  ).lean();
  if (!search) return res.status(404).json({ message: 'Saved search not found.' });
  res.json({
    search,
    emailAlertsConfigured: config.smtp.configured,
    emailAlertsMessage: data.emailAlerts && !config.smtp.configured
      ? 'Email alerts require SMTP configuration.'
      : undefined
  });
}));

router.delete('/:id', asyncRoute(async (req, res) => {
  const search = await SavedSearch.findOneAndDelete({ _id: req.params.id, student: req.user.id });
  if (!search) return res.status(404).json({ message: 'Saved search not found.' });
  res.status(204).end();
}));

module.exports = router;
