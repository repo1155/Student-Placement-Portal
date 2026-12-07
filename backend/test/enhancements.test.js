const test = require('node:test');
const assert = require('node:assert/strict');
const app = require('../src/app');
const { config } = require('../src/config');
const {
  searchMatchesJob,
  notifyMatchingSearches,
  notifyApplicationStatus
} = require('../src/services/jobAlerts');
const User = require('../src/models/User');
const Application = require('../src/models/Application');
const StudentResume = require('../src/models/StudentResume');
const { maximumResumeBytes, isSupportedResume, safeResumeFileName } = require('../src/utils/resume');

async function withServer(context, callback) {
  const server = app.listen(0);
  context.after(() => new Promise((resolve) => server.close(resolve)));
  await new Promise((resolve) => server.once('listening', resolve));
  return callback(`http://127.0.0.1:${server.address().port}`);
}

test('saved-search matching checks category, work mode, and literal query text', () => {
  const job = {
    title: 'Frontend Engineer',
    company: 'Northstar',
    category: 'Engineering',
    location: 'Remote, US',
    workMode: 'Remote',
    skills: ['React', 'TypeScript']
  };
  assert.equal(searchMatchesJob({
    query: 'React', category: 'Engineering', workMode: 'Remote'
  }, job), true);
  assert.equal(searchMatchesJob({
    query: 'React Engineer', category: 'Engineering', workMode: 'Remote'
  }, job), true);
  assert.equal(searchMatchesJob({
    query: 'React', category: 'Design', workMode: 'Remote'
  }, job), false);
  assert.equal(searchMatchesJob({
    query: 'React|Designer', category: '', workMode: ''
  }, job), false);
  assert.equal(searchMatchesJob({
    query: '', category: '', workMode: 'Hybrid'
  }, job), false);
});

test('saved-search alert delivery reports unconfigured SMTP without querying or sending', {
  skip: config.smtp.configured
}, async () => {
  assert.deepEqual(await notifyMatchingSearches({}), {
    configured: false,
    sent: 0,
    failed: 0
  });
});

test('application status notifications clearly report when SMTP is not configured', {
  skip: config.smtp.configured
}, async () => {
  assert.deepEqual(await notifyApplicationStatus(
    'student@example.test',
    'Student Example',
    { title: 'Design Intern', company: 'Northstar' },
    'interview'
  ), {
    configured: false,
    sent: 0,
    failed: 0,
    message: 'Status updated. Email notifications require SMTP configuration.'
  });
});

test('student profile fields and application management/history are model-backed', () => {
  const user = new User({
    name: 'Student Example',
    email: 'student@example.test',
    passwordHash: 'hash',
    role: 'student',
    resumeUrl: 'https://example.test/resume',
    skills: ['React', 'Research']
  });
  assert.equal(user.validateSync(), undefined);
  assert.equal(user.resumeUrl, 'https://example.test/resume');
  assert.deepEqual(user.skills, ['React', 'Research']);

  const employer = new User({
    name: 'Employer Example',
    email: 'employer@example.test',
    passwordHash: 'hash',
    role: 'employer',
    company: 'Northstar',
    companyWebsite: 'https://northstar.example',
    companyDescription: 'A team building products for students.'
  });
  assert.equal(employer.validateSync(), undefined);
  assert.equal(employer.companyWebsite, 'https://northstar.example');
  assert.equal(employer.companyDescription, 'A team building products for students.');

  const application = new Application({
    job: '507f1f77bcf86cd799439011',
    student: '507f1f77bcf86cd799439012',
    status: 'interview',
    statusHistory: [{ status: 'submitted', changedAt: new Date('2026-01-01T00:00:00Z') }],
    employerNote: 'Discuss portfolio',
    tags: ['strong-fit']
  });
  assert.equal(application.validateSync(), undefined);
  assert.equal(application.statusHistory[0].status, 'submitted');
  assert.equal(application.employerNote, 'Discuss portfolio');
  assert.deepEqual(application.tags, ['strong-fit']);
});

test('resume validation accepts only bounded PDF files and sanitizes download names', () => {
  const file = {
    originalname: 'student resume.pdf',
    mimetype: 'application/pdf',
    buffer: Buffer.from('%PDF-1.7\nexample'),
    size: 16
  };
  assert.equal(isSupportedResume(file), true);
  assert.equal(isSupportedResume({ ...file, originalname: 'resume.txt' }), false);
  assert.equal(isSupportedResume({ ...file, mimetype: 'text/plain' }), false);
  assert.equal(isSupportedResume({ ...file, buffer: Buffer.from('not a PDF') }), false);
  assert.equal(isSupportedResume({ ...file, size: maximumResumeBytes + 1 }), false);
  assert.equal(safeResumeFileName('../../my resume".pdf'), 'my_resume_.pdf');

  const resume = new StudentResume({
    student: '507f1f77bcf86cd799439012',
    fileName: 'resume.pdf',
    size: maximumResumeBytes + 1,
    data: file.buffer
  });
  assert.ok(resume.validateSync());
  assert.equal(StudentResume.schema.path('data').options.select, false);
});

test('new profile, saved-search, and employer-management routes require authentication', async (context) => {
  await withServer(context, async (baseUrl) => {
    const requests = [
      ['PATCH', '/api/auth/me', { name: 'Student Name' }],
      ['GET', '/api/saved-searches'],
      ['POST', '/api/saved-searches', { query: 'engineer' }],
      ['PATCH', '/api/saved-searches/507f1f77bcf86cd799439011', { emailAlerts: true }],
      ['DELETE', '/api/saved-searches/507f1f77bcf86cd799439011'],
      ['PATCH', '/api/applications/507f1f77bcf86cd799439011/management', { employerNote: 'Follow up' }],
      ['POST', '/api/auth/me/resume'],
      ['GET', '/api/auth/me/resume'],
      ['DELETE', '/api/auth/me/resume'],
      ['GET', '/api/applications/507f1f77bcf86cd799439011/resume']
    ];
    for (const [method, path, body] of requests) {
      const response = await fetch(`${baseUrl}${path}`, {
        method,
        headers: body ? { 'Content-Type': 'application/json' } : {},
        ...(body ? { body: JSON.stringify(body) } : {})
      });
      assert.equal(response.status, 401, `${method} ${path}`);
    }
  });
});
