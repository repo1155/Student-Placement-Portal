import { useState } from 'react';
import { ArrowRight, ArrowUpRight, BriefcaseBusiness, MapPin, Plus, Search } from 'lucide-react';
import { api, API_URL } from '../../api';
import Button from '../../components/Button';
import { initials } from '../../utils/presentation';

export default function EmployerDashboard({ jobs, applicants, onCreate, onNotice, onListingStatus, onApplicationStatus, onManageApplicant }) {
  const [updatingListings, setUpdatingListings] = useState({});
  const [applicantQuery, setApplicantQuery] = useState('');
  const [applicantStatus, setApplicantStatus] = useState('');
  const [drafts, setDrafts] = useState({});
  const [savingApplicant, setSavingApplicant] = useState({});
  const applicantList = Object.values(applicants).flat();
  const openCount = jobs.filter((job) => job.status === 'open').length;
  const interviewCount = applicantList.filter((application) => application.status === 'interview').length;
  const offerCount = applicantList.filter((application) => application.status === 'offer').length;
  const normalizedQuery = applicantQuery.trim().toLowerCase();

  function visibleApplicants(applicationsForJob) {
    return applicationsForJob.filter((application) => {
      const student = application.student || {};
      const matchesStatus = !applicantStatus || application.status === applicantStatus;
      const matchesQuery = !normalizedQuery || [
        student.name, student.email, student.school, student.major, student.bio,
        ...(student.skills || []), ...(application.tags || [])
      ].filter(Boolean).join(' ').toLowerCase().includes(normalizedQuery);
      return matchesStatus && matchesQuery;
    });
  }

  function applicantDraft(application) {
    return drafts[application._id] || {
      employerNote: application.employerNote || '',
      tags: (application.tags || []).join(', ')
    };
  }

  async function saveApplicant(application, jobId) {
    const draft = applicantDraft(application);
    setSavingApplicant((previous) => ({ ...previous, [application._id]: true }));
    try {
      await onManageApplicant(application._id, {
        employerNote: draft.employerNote,
        tags: draft.tags.split(',').map((tag) => tag.trim()).filter(Boolean)
      }, jobId);
    } finally {
      setSavingApplicant((previous) => ({ ...previous, [application._id]: false }));
    }
  }

  async function updateListing(job, status) {
    setUpdatingListings((previous) => ({ ...previous, [job._id]: true }));
    try {
      await api(`/jobs/${job._id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
      onListingStatus(job._id, status);
    } catch (error) {
      onNotice(error.message);
    } finally {
      setUpdatingListings((previous) => ({ ...previous, [job._id]: false }));
    }
  }

  return <main className="dashboard-main">
    <div className="dashboard-heading">
      <div><div className="eyebrow">TALENT STARTS HERE</div><h1>Your listings<span className="brand-dot">.</span></h1><p>Help someone find their first yes.</p></div>
      <Button onClick={onCreate}><Plus size={17} /> Post a role</Button>
    </div>
    <section className="dashboard-stats" aria-label="Hiring overview">
      <article><span>All listings</span><strong>{jobs.length}</strong><small>Opportunities you’ve created</small></article>
      <article><span>Open roles</span><strong>{openCount}</strong><small>Currently accepting applications</small></article>
      <article><span>Applicants</span><strong>{applicantList.length}</strong><small>Candidates in your pipeline</small></article>
      <article><span>Interviews & offers</span><strong>{interviewCount + offerCount}</strong><small>{interviewCount} interviews · {offerCount} offers</small></article>
    </section>
    {jobs.length ? <>
      <div className="applicant-filters" role="search">
        <label className="applicant-search"><Search size={16} /><span className="visually-hidden">Search candidates</span><input value={applicantQuery} onChange={(event) => setApplicantQuery(event.target.value)} placeholder="Search candidates by name, school, or tag" /></label>
        <label className="applicant-status-filter">Filter by status
          <select value={applicantStatus} onChange={(event) => setApplicantStatus(event.target.value)}>
            <option value="">All statuses</option><option value="submitted">Submitted</option><option value="reviewing">In review</option><option value="interview">Interview</option><option value="offer">Offer</option><option value="rejected">Not selected</option>
          </select>
        </label>
      </div>
      <div className="employer-listings">
      {jobs.map((job) => {
        const jobApplicants = applicants[job._id] || [];
        const shownApplicants = visibleApplicants(jobApplicants);
        return <article className="employer-job" key={job._id}>
          <div className="employer-job-head">
            <div>
              <div className="job-company">{job.category} · {job.workMode}</div>
              <h3>{job.title}</h3>
              <div className="job-meta">
                <span><MapPin size={14} />{job.location}</span>
                <span><BriefcaseBusiness size={14} />{job.applicationCount} applicants</span>
              </div>
            </div>
            <select aria-label={`Listing status for ${job.title}`} value={job.status} disabled={updatingListings[job._id]} onChange={(event) => updateListing(job, event.target.value)}>
              <option value="open">Open</option><option value="closed">Closed</option>
            </select>
          </div>
          <div className="applicant-section">
            <div className="applicant-title">Applicants <span>{jobApplicants.length}</span></div>
            {shownApplicants.length ? shownApplicants.map((application) => {
              const draft = applicantDraft(application);
              return <article className="applicant-card" key={application._id}>
                <div className="applicant-row">
                  <div className="avatar">{initials(application.student?.name)}</div>
                  <div className="applicant-info">
                    <strong>{application.student?.name}</strong>
                    <span>{[application.student?.major, application.student?.school].filter(Boolean).join(' · ') || application.student?.email}</span>
                    {application.student?.bio && <span>{application.student.bio}</span>}
                    {application.student?.skills?.length > 0 && <span className="applicant-skills">Skills: {application.student.skills.join(' · ')}</span>}
                  </div>
                  {application.student?.portfolioUrl && <a className="resume-link" href={application.student.portfolioUrl} target="_blank" rel="noreferrer">Portfolio <ArrowUpRight size={13} /></a>}
                  {application.student?.linkedinUrl && <a className="resume-link" href={application.student.linkedinUrl} target="_blank" rel="noreferrer">LinkedIn <ArrowUpRight size={13} /></a>}
                  {application.resumeUrl && <a className="resume-link" href={application.resumeUrl} target="_blank" rel="noreferrer">Resume link <ArrowUpRight size={13} /></a>}
                  {application.resumeFileName && <a className="resume-link" href={`${API_URL}/api/applications/${application._id}/resume`}>Download {application.resumeFileName} <ArrowUpRight size={13} /></a>}
                  <select aria-label={`Application status for ${application.student?.name}`} value={application.status} onChange={(event) => onApplicationStatus(application._id, event.target.value, job._id)}>
                    <option value="submitted">Submitted</option><option value="reviewing">In review</option><option value="interview">Interview</option><option value="offer">Offer</option><option value="rejected">Not selected</option>
                  </select>
                </div>
                <div className="applicant-management">
                  <label>Internal note<textarea rows="2" maxLength="1000" value={draft.employerNote} onChange={(event) => setDrafts((previous) => ({ ...previous, [application._id]: { ...draft, employerNote: event.target.value } }))} placeholder="Add a private hiring-team note…" /></label>
                  <label>Tags<input value={draft.tags} maxLength="240" onChange={(event) => setDrafts((previous) => ({ ...previous, [application._id]: { ...draft, tags: event.target.value } }))} placeholder="e.g. Strong portfolio, Follow up" /></label>
                  <Button variant="outline" disabled={savingApplicant[application._id]} onClick={() => saveApplicant(application, job._id)}>{savingApplicant[application._id] ? 'Saving…' : 'Save notes'}</Button>
                </div>
              </article>;
            }) : jobApplicants.length ? <p className="no-applicants">No candidates match these filters.</p> : <p className="no-applicants">No applications yet. Share your role to get the word out.</p>}
          </div>
        </article>;
      })}
    </div></> : <div className="empty-state">
      <div className="empty-icon"><Plus /></div>
      <h3>Make your first opportunity count.</h3>
      <p>Great candidates are looking for a team like yours.</p>
      <Button onClick={onCreate}>Post your first role <ArrowRight size={16} /></Button>
    </div>}
  </main>;
}
