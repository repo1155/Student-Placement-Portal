import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Bell, BriefcaseBusiness, Check, ExternalLink, FileUp, Trash2, UserRound } from 'lucide-react';
import { api, API_URL } from '../../api';
import Button from '../../components/Button';

const emptyProfile = {
  name: '',
  school: '',
  major: '',
  graduationYear: '',
  bio: '',
  portfolioUrl: '',
  linkedinUrl: '',
  resumeUrl: '',
  resumeFileName: '',
  resumeUploadedAt: null,
  skills: []
};

function getCompleteness(profile) {
  const completed = [
    profile.name,
    profile.school,
    profile.major,
    profile.graduationYear,
    profile.bio,
    profile.portfolioUrl,
    profile.linkedinUrl,
    profile.resumeUrl || profile.resumeFileName,
    profile.skills?.length
  ].filter(Boolean).length;
  return Math.round(completed / 9 * 100);
}

export default function ProfilePage({ user, onUserUpdated, onNotice }) {
  const [profile, setProfile] = useState(emptyProfile);
  const [savedSearches, setSavedSearches] = useState([]);
  const [busy, setBusy] = useState(false);
  const [resumeBusy, setResumeBusy] = useState(false);
  const [loadingSearches, setLoadingSearches] = useState(true);
  const [emailAlertsConfigured, setEmailAlertsConfigured] = useState(false);
  const [error, setError] = useState('');
  const [resumeError, setResumeError] = useState('');
  const [searchError, setSearchError] = useState('');

  useEffect(() => {
    setProfile({
      name: user.name || '',
      school: user.school || '',
      major: user.major || '',
      graduationYear: user.graduationYear || '',
      bio: user.bio || '',
      portfolioUrl: user.portfolioUrl || '',
      linkedinUrl: user.linkedinUrl || '',
      resumeUrl: user.resumeUrl || '',
      resumeFileName: user.resumeFileName || '',
      resumeUploadedAt: user.resumeUploadedAt || null,
      skills: user.skills || []
    });
    api('/saved-searches')
      .then(({ searches, emailAlertsConfigured: configured }) => {
        setSavedSearches(searches);
        setEmailAlertsConfigured(configured);
      })
      .catch((err) => setSearchError(err.message))
      .finally(() => setLoadingSearches(false));
  }, [user]);

  const completeness = useMemo(() => getCompleteness(profile), [profile]);

  async function saveProfile(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const formData = new FormData(event.currentTarget);
    const data = Object.fromEntries(formData);
    data.graduationYear = data.graduationYear ? Number(data.graduationYear) : '';
    data.skills = String(data.skills || '').split(',').map((skill) => skill.trim()).filter(Boolean);
    try {
      const result = await api('/auth/me', { method: 'PATCH', body: JSON.stringify(data) });
      setProfile({
        name: result.user.name || '',
        school: result.user.school || '',
        major: result.user.major || '',
        graduationYear: result.user.graduationYear || '',
        bio: result.user.bio || '',
        portfolioUrl: result.user.portfolioUrl || '',
        linkedinUrl: result.user.linkedinUrl || '',
        resumeUrl: result.user.resumeUrl || '',
        resumeFileName: result.user.resumeFileName || '',
        resumeUploadedAt: result.user.resumeUploadedAt || null,
        skills: result.user.skills || []
      });
      onUserUpdated(result.user);
      onNotice('Your profile has been updated.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function uploadResume(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const file = new FormData(form).get('resume');
    if (!file || typeof file === 'string' || !file.size) {
      setResumeError('Choose a PDF resume to upload.');
      return;
    }
    setResumeBusy(true);
    setResumeError('');
    const body = new FormData();
    body.append('resume', file);
    try {
      const result = await api('/auth/me/resume', { method: 'POST', body });
      setProfile((previous) => ({
        ...previous,
        resumeFileName: result.user.resumeFileName || '',
        resumeUploadedAt: result.user.resumeUploadedAt || null
      }));
      onUserUpdated(result.user);
      form.reset();
      onNotice(result.warning || 'Your private PDF resume has been uploaded.');
    } catch (err) {
      setResumeError(err.message);
    } finally {
      setResumeBusy(false);
    }
  }

  async function deleteResume() {
    setResumeBusy(true);
    setResumeError('');
    try {
      const result = await api('/auth/me/resume', { method: 'DELETE' });
      setProfile((previous) => ({ ...previous, resumeFileName: '', resumeUploadedAt: null }));
      onUserUpdated(result.user);
      onNotice(result.warning || 'Your uploaded resume was removed from your profile.');
    } catch (err) {
      setResumeError(err.message);
    } finally {
      setResumeBusy(false);
    }
  }

  async function removeSearch(id) {
    setSearchError('');
    try {
      await api(`/saved-searches/${id}`, { method: 'DELETE' });
      setSavedSearches((previous) => previous.filter((search) => search._id !== id));
    } catch (err) {
      setSearchError(err.message);
    }
  }

  async function updateAlerts(search, emailAlerts) {
    setSearchError('');
    try {
      const result = await api(`/saved-searches/${search._id}`, {
        method: 'PATCH',
        body: JSON.stringify({ emailAlerts })
      });
      setSavedSearches((previous) => previous.map((item) => item._id === search._id ? result.search : item));
    } catch (err) {
      setSearchError(err.message);
    }
  }

  return <main className="dashboard-main profile-page">
    <div className="dashboard-heading">
      <div><div className="eyebrow">YOUR PATHWAY</div><h1>Student profile<span className="brand-dot">.</span></h1><p>Keep your details ready for your next opportunity.</p></div>
      <div className="profile-completion" aria-label={`Profile ${completeness}% complete`}>
        <div><strong>{completeness}%</strong><span>profile complete</span></div>
        <div className="profile-progress" role="progressbar" aria-label="Profile completeness" aria-valuenow={completeness} aria-valuemin="0" aria-valuemax="100"><span style={{ width: `${completeness}%` }} /></div>
      </div>
    </div>
    <div className="profile-layout">
      <section className="profile-panel">
        <div className="profile-panel-heading"><span className="profile-panel-icon"><UserRound size={17} /></span><div><h2>Your details</h2><p>A complete profile helps employers understand your goals.</p></div></div>
        <form className="form-stack profile-form" onSubmit={saveProfile}>
          <label>Full name<input name="name" autoComplete="name" defaultValue={profile.name} key={`name-${profile.name}`} required minLength="2" maxLength="80" /></label>
          <div className="input-row">
            <label>School<input name="school" autoComplete="organization" defaultValue={profile.school} key={`school-${profile.school}`} maxLength="120" placeholder="Your university" /></label>
            <label>Major or field of study<input name="major" defaultValue={profile.major} key={`major-${profile.major}`} maxLength="100" placeholder="e.g. Computer Science" /></label>
          </div>
          <div className="input-row">
            <label>Graduation year<input name="graduationYear" type="number" defaultValue={profile.graduationYear} key={`year-${profile.graduationYear}`} min="2020" max="2100" /></label>
            <label>Skills <span className="optional-label">comma separated</span><input name="skills" defaultValue={profile.skills.join(', ')} key={`skills-${profile.skills.join('-')}`} maxLength="600" placeholder="Research, Figma, Python" /></label>
          </div>
          <label>Profile summary<textarea name="bio" rows="4" defaultValue={profile.bio} key={`bio-${profile.bio}`} maxLength="1000" placeholder="Share what you’re studying, building, or looking for." /></label>
          <div className="input-row">
            <label>Portfolio link<input name="portfolioUrl" type="url" defaultValue={profile.portfolioUrl} key={`portfolio-${profile.portfolioUrl}`} maxLength="250" placeholder="https://…" /></label>
            <label>LinkedIn profile<input name="linkedinUrl" type="url" defaultValue={profile.linkedinUrl} key={`linkedin-${profile.linkedinUrl}`} maxLength="250" placeholder="https://linkedin.com/in/…" /></label>
          </div>
          <label>Resume link<input name="resumeUrl" type="url" defaultValue={profile.resumeUrl} key={`resume-${profile.resumeUrl}`} maxLength="500" placeholder="https://…" aria-describedby="resume-help" /></label>
          <p className="privacy-note" id="resume-help">Use a shareable link from your trusted storage provider. You choose whether to include it with each application.</p>
          {profile.resumeUrl && <a className="resume-preview" href={profile.resumeUrl} target="_blank" rel="noreferrer"><ExternalLink size={14} /> Open saved resume link</a>}
          {error && <div className="form-error" role="alert">{error}</div>}
          <Button className="profile-save" disabled={busy}>{busy ? 'Saving…' : 'Save profile'} <Check size={16} /></Button>
        </form>
        <div className="resume-upload-section">
          <div className="resume-upload-heading"><FileUp size={17} /><div><strong>Private PDF resume</strong><span>Stored securely with your account, max 5 MB.</span></div></div>
          {profile.resumeFileName && <div className="uploaded-resume">
            <a href={`${API_URL}/api/auth/me/resume`}><FileUp size={15} />{profile.resumeFileName}</a>
            <button type="button" className="icon-action" disabled={resumeBusy} onClick={deleteResume} aria-label="Remove uploaded resume"><Trash2 size={15} /></button>
          </div>}
          <form className="resume-upload-form" onSubmit={uploadResume}>
            <label>Choose a PDF file<input name="resume" type="file" accept=".pdf,application/pdf" /></label>
            <Button variant="outline" disabled={resumeBusy}>{resumeBusy ? 'Uploading…' : profile.resumeFileName ? 'Replace PDF' : 'Upload PDF'} <FileUp size={15} /></Button>
          </form>
          {resumeError && <div className="form-error" role="alert">{resumeError}</div>}
          {profile.resumeUploadedAt && <p className="privacy-note">Uploaded {new Date(profile.resumeUploadedAt).toLocaleDateString()}. New applications can attach this file; earlier applications retain their submitted copy.</p>}
        </div>
      </section>
      <section className="profile-panel saved-search-panel">
        <div className="profile-panel-heading"><span className="profile-panel-icon"><Bell size={17} /></span><div><h2>Saved searches</h2><p>Get notified when employers post roles that match.</p></div></div>
        {searchError && <div className="form-error" role="alert">{searchError}</div>}
        {loadingSearches ? <div className="profile-loading">Loading saved searches…</div> : savedSearches.length ? <div className="saved-search-list">
          {savedSearches.map((search) => <article className="saved-search-item" key={search._id}>
            <div className="saved-search-description">
              <strong>{search.query || 'All opportunities'}</strong>
              <span>{[search.category, search.workMode].filter(Boolean).join(' · ') || 'Any category or work style'}</span>
            </div>
            <label className="alert-toggle"><input type="checkbox" checked={search.emailAlerts} onChange={(event) => updateAlerts(search, event.target.checked)} /><span>Email alerts</span></label>
            <button className="icon-action" type="button" onClick={() => removeSearch(search._id)} aria-label={`Remove saved search ${search.query || 'All opportunities'}`}><Trash2 size={16} /></button>
          </article>)}
        </div> : <div className="saved-search-empty"><BriefcaseBusiness size={18} /><p>Save a search from opportunity discovery and matching roles will be listed here.</p></div>}
        <p className="profile-email-note"><Bell size={13} /> {emailAlertsConfigured
          ? 'Email alerts are enabled for saved searches you have switched on.'
          : 'Saved searches are ready, but email alerts require the portal’s mail service to be configured by its administrator.'}</p>
      </section>
    </div>
    <div className="profile-next-step"><span>Ready for a new opportunity?</span><a href="/applications">Track your applications <ArrowRight size={15} /></a></div>
  </main>;
}
