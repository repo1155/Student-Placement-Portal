const path = require('node:path');

const maximumResumeBytes = 5 * 1024 * 1024;

function isSupportedResume(file) {
  return Boolean(
    file
    && file.mimetype === 'application/pdf'
    && path.extname(file.originalname).toLowerCase() === '.pdf'
    && file.buffer?.subarray(0, 5).toString('ascii') === '%PDF-'
    && file.size <= maximumResumeBytes
  );
}

function safeResumeFileName(originalName) {
  const baseName = path.basename(originalName).replace(/[^\w.-]+/g, '_').slice(0, 100);
  return baseName.toLowerCase().endsWith('.pdf') ? baseName : `${baseName}.pdf`;
}

module.exports = { maximumResumeBytes, isSupportedResume, safeResumeFileName };
