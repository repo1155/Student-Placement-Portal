const express = require('express');
const { z } = require('zod');
const Application = require('../models/Application');
const Job = require('../models/Job');
const StudentResume = require('../models/StudentResume');
const { authenticate, requireRole } = require('../middleware/auth');
const { asyncRoute, validate } = require('../utils/validation');
const { notifyApplicationStatus } = require('../services/jobAlerts');
const { safeResumeFileName } = require('../utils/resume');

const router = express.Router();

router.post('/jobs/:jobId/applications', authenticate, requireRole('student'), asyncRoute(async (req, res) => {
  const data = validate(z.object({
    coverLetter: z.string().trim().max(3000).optional().default(''),
    resumeUrl: z.string().trim().max(500).refine((value) => {
      if (!value) return true;
      try {
        return ['http:', 'https:'].includes(new URL(value).protocol);
      } catch {
        return false;
      }
    }, 'Enter a valid HTTP or HTTPS resume link.').optional().default(''),
    useUploadedResume: z.boolean().optional().default(false)
  }), req.body);
  const job = await Job.findOne({ _id: req.params.jobId, status: 'open' });
  if (!job) return res.status(404).json({ message: 'This opportunity is no longer open.' });
  if (data.useUploadedResume && !req.user.resumeFileId) {
    return res.status(400).json({ message: 'Upload a resume to your profile before attaching it.' });
  }
  const existing = await Application.exists({ job: job.id, student: req.user.id });
  if (existing) return res.status(409).json({ message: 'You have already applied to this opportunity.' });

  const application = await Application.create({
    coverLetter: data.coverLetter,
    resumeUrl: data.useUploadedResume ? '' : data.resumeUrl,
    resumeFileId: data.useUploadedResume ? req.user.resumeFileId : null,
    resumeFileName: data.useUploadedResume ? req.user.resumeFileName : '',
    job: job.id,
    student: req.user.id,
    statusHistory: [{ status: 'submitted', changedAt: new Date() }]
  });
  res.status(201).json({ application });
}));

router.get('/:id/resume', authenticate, requireRole('employer'), asyncRoute(async (req, res) => {
  const application = await Application.findById(req.params.id).populate('job', 'employer');
  if (!application || !application.job || application.job.employer.toString() !== req.user.id) {
    return res.status(404).json({ message: 'Application not found.' });
  }
  if (!application.resumeFileId) return res.status(404).json({ message: 'This application has no uploaded resume.' });
  const resume = await StudentResume.findOne({
    _id: application.resumeFileId,
    student: application.student
  }).select('+data');
  if (!resume) return res.status(404).json({ message: 'The attached resume file could not be found.' });

  res.set({
    'Content-Type': 'application/pdf',
    'Content-Disposition': `attachment; filename="${safeResumeFileName(application.resumeFileName || resume.fileName)}"`,
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff'
  });
  return res.send(resume.data);
}));

router.get('/mine', authenticate, requireRole('student'), asyncRoute(async (req, res) => {
  const records = await Application.find({ student: req.user.id })
    .populate({ path: 'job', populate: { path: 'employer', select: 'company' } })
    .sort({ createdAt: -1 }).lean();
  const applications = records.map((application) => {
    const { employerNote, tags, ...studentApplication } = application;
    return {
      ...studentApplication,
      statusHistory: application.statusHistory?.length
        ? application.statusHistory
        : [{ status: application.status, changedAt: application.updatedAt || application.createdAt }]
    };
  });
  res.json({ applications });
}));

async function findOwnedApplication(id, employerId) {
  const application = await Application.findById(id)
    .populate('job')
    .populate('student', 'name email');
  if (!application || !application.job || application.job.employer.toString() !== employerId) {
    return null;
  }
  return application;
}

function applyManagementFields(application, data) {
  if (Object.hasOwn(data, 'employerNote')) application.employerNote = data.employerNote;
  if (Object.hasOwn(data, 'tags')) application.tags = data.tags;
}

const managementFields = {
  employerNote: z.string().trim().max(1000).optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).optional()
};

router.patch('/:id/status', authenticate, requireRole('employer'), asyncRoute(async (req, res) => {
  const data = validate(z.object({
    status: z.enum(['reviewing', 'interview', 'offer', 'rejected']),
    ...managementFields
  }), req.body);
  const application = await findOwnedApplication(req.params.id, req.user.id);
  if (!application) return res.status(404).json({ message: 'Application not found.' });
  const statusChanged = application.status !== data.status;
  if (!application.statusHistory.length) {
    application.statusHistory.push({
      status: application.status,
      changedAt: application.updatedAt || application.createdAt
    });
  }
  if (application.status !== data.status) {
    application.status = data.status;
    application.statusHistory.push({ status: data.status, changedAt: new Date() });
  }
  applyManagementFields(application, data);
  await application.save();
  const notification = statusChanged
    ? await notifyApplicationStatus(application.student?.email, application.student?.name, application.job, data.status)
    : undefined;
  res.json({ application: application.toObject(), ...(notification ? { notification } : {}) });
}));

router.patch('/:id/management', authenticate, requireRole('employer'), asyncRoute(async (req, res) => {
  const data = validate(z.object(managementFields).refine(
    (value) => Object.keys(value).length > 0,
    'Provide an employer note or tags to update.'
  ), req.body);
  const application = await findOwnedApplication(req.params.id, req.user.id);
  if (!application) return res.status(404).json({ message: 'Application not found.' });
  applyManagementFields(application, data);
  await application.save();
  res.json({ application: application.toObject() });
}));

module.exports = router;
