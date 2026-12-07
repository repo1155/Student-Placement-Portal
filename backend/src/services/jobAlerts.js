const nodemailer = require('nodemailer');
const SavedSearch = require('../models/SavedSearch');
const { config } = require('../config');

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function searchMatchesJob(search, job) {
  if (search.category && search.category.toLowerCase() !== job.category.toLowerCase()) return false;
  if (search.workMode && search.workMode !== job.workMode) return false;
  const terms = search.query.trim().split(/\s+/).filter(Boolean);
  if (!terms.length) return true;
  const searchableText = [job.title, job.company, job.category, job.location, ...(job.skills || [])]
    .join(' ')
    .toLowerCase();
  return terms.every((term) => new RegExp(escapeRegex(term), 'i').test(searchableText));
}

function createTransport() {
  if (!config.smtp.configured) return null;
  return nodemailer.createTransport({
    host: config.smtp.host,
    port: config.smtp.port,
    secure: config.smtp.secure,
    ...(config.smtp.user ? { auth: { user: config.smtp.user, pass: config.smtp.pass } } : {})
  });
}

async function notifyMatchingSearches(job) {
  if (!config.smtp.configured) return { configured: false, sent: 0, failed: 0 };

  const searches = await SavedSearch.find({ emailAlerts: true })
    .populate('student', 'name email')
    .lean();
  const notificationsByEmail = new Map();
  for (const search of searches) {
    if (!search.student?.email || !searchMatchesJob(search, job)) continue;
    notificationsByEmail.set(search.student.email, search.student);
  }

  if (!notificationsByEmail.size) return { configured: true, sent: 0, failed: 0 };
  const transport = createTransport();
  const siteUrl = config.clientOrigin.split(',')[0].trim().replace(/\/+$/, '');
  let sent = 0;
  let failed = 0;
  await Promise.all([...notificationsByEmail.values()].map(async (student) => {
    try {
      const delivery = await transport.sendMail({
        from: config.smtp.from,
        to: student.email,
        subject: `New opportunity: ${job.title}`,
        text: `Hi ${student.name},\n\nA new opportunity matching one of your saved searches is available:\n${job.title} at ${job.company}\n${job.location} · ${job.workMode}\n\n${job.description}\n\nView the opportunity: ${siteUrl}/jobs/${job._id}\n`
      });
      if (delivery.accepted?.includes(student.email)) sent += 1;
      else failed += 1;
    } catch (error) {
      failed += 1;
      console.error('Unable to deliver a saved-search email alert:', error.message);
    }
  }));
  return { configured: true, sent, failed };
}

async function notifyApplicationStatus(email, name, job, status) {
  if (!config.smtp.configured) {
    return {
      configured: false,
      sent: 0,
      failed: 0,
      message: 'Status updated. Email notifications require SMTP configuration.'
    };
  }
  if (!email) {
    return { configured: true, sent: 0, failed: 1, message: 'Status updated, but the student has no email address.' };
  }

  const statusLabels = {
    submitted: 'Application submitted',
    reviewing: 'Application in review',
    interview: 'Interview',
    offer: 'Offer',
    rejected: 'Application update'
  };
  const siteUrl = config.clientOrigin.split(',')[0].trim().replace(/\/+$/, '');
  try {
    const delivery = await createTransport().sendMail({
      from: config.smtp.from,
      to: email,
      subject: `${statusLabels[status] || 'Application update'}: ${job.title}`,
      text: `Hi ${name || 'there'},\n\nYour application for ${job.title} at ${job.company} has been updated: ${statusLabels[status] || status}.\n\nSign in to Pathway to see your application timeline: ${siteUrl}/applications\n`
    });
    const accepted = delivery.accepted?.some((recipient) => recipient.toLowerCase() === email.toLowerCase());
    return accepted
      ? { configured: true, sent: 1, failed: 0 }
      : { configured: true, sent: 0, failed: 1, message: 'Status updated, but the email provider did not accept the notification.' };
  } catch (error) {
    console.error('Unable to deliver an application status email:', error.message);
    return { configured: true, sent: 0, failed: 1, message: 'Status updated, but the email notification could not be delivered.' };
  }
}

module.exports = { searchMatchesJob, notifyMatchingSearches, notifyApplicationStatus };
