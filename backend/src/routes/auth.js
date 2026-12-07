const express = require('express');
const bcrypt = require('bcryptjs');
const multer = require('multer');
const rateLimit = require('express-rate-limit');
const { z } = require('zod');
const User = require('../models/User');
const Application = require('../models/Application');
const StudentResume = require('../models/StudentResume');
const { authenticate, requireRole, issueSession, clearSession } = require('../middleware/auth');
const { asyncRoute, validate } = require('../utils/validation');
const { maximumResumeBytes, isSupportedResume, safeResumeFileName } = require('../utils/resume');

const router = express.Router();
const uploadResume = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: maximumResumeBytes, files: 1 },
  fileFilter: (req, file, callback) => {
    if (file.mimetype !== 'application/pdf' || !file.originalname.toLowerCase().endsWith('.pdf')) {
      const error = new Error('Upload a PDF resume file.');
      error.status = 400;
      return callback(error);
    }
    return callback(null, true);
  }
}).single('resume');
const parseResumeUpload = (req, res, next) => uploadResume(req, res, (error) => {
  if (!error) return next();
  if (error instanceof multer.MulterError) {
    const status = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    return res.status(status).json({
      message: status === 413 ? 'Resume files must be 5 MB or smaller.' : 'The resume upload was invalid.'
    });
  }
  return next(error);
});
const resumeUploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many resume uploads. Please wait before trying again.' }
});

function isHttpUrl(value) {
  if (!value) return true;
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

function sendResumeFile(res, resume) {
  const fileName = safeResumeFileName(resume.fileName);
  res.set({
    'Content-Type': 'application/pdf',
    'Content-Disposition': `attachment; filename="${fileName}"`,
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff'
  });
  return res.send(resume.data);
}

async function removeIfUnattached(resumeId) {
  if (!resumeId || await Application.exists({ resumeFileId: resumeId })) return true;
  try {
    await StudentResume.deleteOne({ _id: resumeId });
    return true;
  } catch (error) {
    console.error('Unable to remove a replaced resume file:', error.message);
    return false;
  }
}

const registrationSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(80),
  email: z.string().trim().email().max(254),
  password: z.string().min(10, 'Password must be at least 10 characters.').max(128),
  role: z.enum(['student', 'employer']),
  school: z.string().trim().max(120).optional(),
  major: z.string().trim().max(100).optional(),
  graduationYear: z.preprocess((value) => value === '' ? undefined : value, z.coerce.number().int().min(2020).max(2100).optional()),
  company: z.string().trim().max(120).optional()
}).refine((data) => data.role !== 'employer' || Boolean(data.company), {
  message: 'Company name is required for employer accounts.',
  path: ['company']
});
const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(128)
});

function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    school: user.school,
    major: user.major,
    graduationYear: user.graduationYear,
    bio: user.bio || '',
    portfolioUrl: user.portfolioUrl || '',
    linkedinUrl: user.linkedinUrl || '',
    resumeUrl: user.resumeUrl || '',
    resumeFileName: user.resumeFileName || '',
    resumeUploadedAt: user.resumeUploadedAt || null,
    skills: user.skills || [],
    company: user.company,
    companyWebsite: user.companyWebsite || '',
    companyDescription: user.companyDescription || '',
    companyLinkedIn: user.companyLinkedIn || '',
    industry: user.industry || '',
    companySize: user.companySize || ''
  };
}

router.post('/register', asyncRoute(async (req, res) => {
  const data = validate(registrationSchema, req.body);
  const existing = await User.exists({ email: data.email.toLowerCase() });
  if (existing) return res.status(409).json({ message: 'An account with this email already exists.' });

  const user = await User.create({
    ...data,
    email: data.email.toLowerCase(),
    passwordHash: await bcrypt.hash(data.password, 12)
  });
  issueSession(res, user);
  return res.status(201).json({ user: publicUser(user) });
}));

router.post('/login', asyncRoute(async (req, res) => {
  const data = validate(loginSchema, req.body);
  const user = await User.findOne({ email: data.email.toLowerCase() }).select('+passwordHash');
  if (!user || !(await bcrypt.compare(data.password, user.passwordHash))) {
    return res.status(401).json({ message: 'Email or password is incorrect.' });
  }
  issueSession(res, user);
  return res.json({ user: publicUser(user) });
}));

router.post('/logout', (req, res) => {
  clearSession(res);
  res.status(204).end();
});

router.get('/me', authenticate, (req, res) => {
  res.json({ user: publicUser(req.user) });
});

router.patch('/me', authenticate, requireRole('student', 'employer'), asyncRoute(async (req, res) => {
  const studentProfileSchema = z.object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(80).optional(),
    school: z.string().trim().max(120).optional(),
    major: z.string().trim().max(100).optional(),
    bio: z.string().trim().max(1000).optional(),
    portfolioUrl: z.string().trim().max(250).refine(isHttpUrl, 'Enter a valid HTTP or HTTPS URL.').optional(),
    linkedinUrl: z.string().trim().max(250).refine(isHttpUrl, 'Enter a valid HTTP or HTTPS URL.').optional(),
    graduationYear: z.preprocess(
      (value) => value === '' || value === null ? undefined : value,
      z.coerce.number().int().min(2020).max(2100).optional()
    ),
    resumeUrl: z.preprocess(
      (value) => value === '' || value === null ? '' : value,
      z.string().trim().max(500).refine(isHttpUrl, 'Enter a valid HTTP or HTTPS resume link.').optional()
    ),
    skills: z.array(z.string().trim().min(1).max(40)).max(30).optional()
  });
  const employerProfileSchema = z.object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(80).optional(),
    company: z.string().trim().min(2, 'Company name must be at least 2 characters.').max(120).optional(),
    companyWebsite: z.string().trim().max(250).refine(isHttpUrl, 'Enter a valid HTTP or HTTPS website URL.').optional(),
    companyDescription: z.string().trim().max(2000).optional(),
    companyLinkedIn: z.string().trim().max(250).refine(isHttpUrl, 'Enter a valid HTTP or HTTPS URL.').optional(),
    industry: z.string().trim().max(80).optional(),
    companySize: z.string().trim().max(40).optional()
  });
  const schema = req.user.role === 'student' ? studentProfileSchema : employerProfileSchema;
  const data = validate(
    schema.refine((value) => Object.keys(value).length > 0, 'At least one profile field is required.'),
    req.body
  );
  Object.assign(req.user, data);
  await req.user.save();
  res.json({ user: publicUser(req.user) });
}));

router.post('/me/resume', authenticate, requireRole('student'), resumeUploadLimiter, parseResumeUpload, asyncRoute(async (req, res) => {
  if (!req.file || !isSupportedResume(req.file)) {
    return res.status(400).json({ message: 'Upload a valid PDF resume file.' });
  }
  const previousResumeId = req.user.resumeFileId;
  const resume = await StudentResume.create({
    student: req.user.id,
    fileName: safeResumeFileName(req.file.originalname),
    contentType: 'application/pdf',
    size: req.file.size,
    data: req.file.buffer
  });
  req.user.resumeFileId = resume._id;
  req.user.resumeFileName = resume.fileName;
  req.user.resumeUploadedAt = resume.createdAt;
  try {
    await req.user.save();
  } catch (error) {
    await StudentResume.deleteOne({ _id: resume._id });
    throw error;
  }
  const previousResumeRemoved = await removeIfUnattached(previousResumeId);
  return res.status(201).json({
    user: publicUser(req.user),
    ...(previousResumeRemoved ? {} : { warning: 'The new resume was saved, but the previous private file could not be removed.' })
  });
}));

router.get('/me/resume', authenticate, requireRole('student'), asyncRoute(async (req, res) => {
  if (!req.user.resumeFileId) return res.status(404).json({ message: 'You do not have an uploaded resume.' });
  const resume = await StudentResume.findOne({
    _id: req.user.resumeFileId,
    student: req.user.id
  }).select('+data');
  if (!resume) return res.status(404).json({ message: 'Your uploaded resume could not be found.' });
  return sendResumeFile(res, resume);
}));

router.delete('/me/resume', authenticate, requireRole('student'), asyncRoute(async (req, res) => {
  const previousResumeId = req.user.resumeFileId;
  req.user.resumeFileId = null;
  req.user.resumeFileName = '';
  req.user.resumeUploadedAt = null;
  await req.user.save();
  const resumeRemoved = await removeIfUnattached(previousResumeId);
  return res.json({
    user: publicUser(req.user),
    ...(resumeRemoved ? {} : { warning: 'Your profile no longer uses this resume, but its private file could not be removed.' })
  });
}));

module.exports = router;
