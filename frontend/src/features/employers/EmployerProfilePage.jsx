import { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, Building2, Check, UserRound } from 'lucide-react';
import { api } from '../../api';
import Button from '../../components/Button';

const emptyProfile = {
  name: '',
  company: '',
  companyWebsite: '',
  companyDescription: '',
  companyLinkedIn: '',
  industry: '',
  companySize: ''
};

function getCompleteness(profile) {
  const completed = [
    profile.name,
    profile.company,
    profile.companyWebsite,
    profile.companyDescription,
    profile.companyLinkedIn,
    profile.industry,
    profile.companySize
  ].filter(Boolean).length;
  return Math.round(completed / 7 * 100);
}

export default function EmployerProfilePage({ user, onUserUpdated, onNotice }) {
  const [profile, setProfile] = useState(emptyProfile);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const completeness = useMemo(() => getCompleteness(profile), [profile]);

  useEffect(() => {
    setProfile({
      name: user.name || '',
      company: user.company || '',
      companyWebsite: user.companyWebsite || '',
      companyDescription: user.companyDescription || '',
      companyLinkedIn: user.companyLinkedIn || '',
      industry: user.industry || '',
      companySize: user.companySize || ''
    });
  }, [user]);

  async function saveProfile(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const data = Object.fromEntries(new FormData(event.currentTarget));
    try {
      const result = await api('/auth/me', { method: 'PATCH', body: JSON.stringify(data) });
      setProfile({
        name: result.user.name || '',
        company: result.user.company || '',
        companyWebsite: result.user.companyWebsite || '',
        companyDescription: result.user.companyDescription || '',
        companyLinkedIn: result.user.companyLinkedIn || '',
        industry: result.user.industry || '',
        companySize: result.user.companySize || ''
      });
      onUserUpdated(result.user);
      onNotice('Your employer profile has been updated.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return <main className="dashboard-main profile-page">
    <div className="dashboard-heading">
      <div><div className="eyebrow">YOUR COMPANY ON PATHWAY</div><h1>Employer profile<span className="brand-dot">.</span></h1><p>Help students get to know the people behind your opportunities.</p></div>
      <div className="profile-completion" aria-label={`Profile ${completeness}% complete`}>
        <div><strong>{completeness}%</strong><span>profile complete</span></div>
        <div className="profile-progress" role="progressbar" aria-label="Profile completeness" aria-valuenow={completeness} aria-valuemin="0" aria-valuemax="100"><span style={{ width: `${completeness}%` }} /></div>
      </div>
    </div>
    <div className="profile-layout employer-profile-layout">
      <section className="profile-panel">
        <div className="profile-panel-heading"><span className="profile-panel-icon"><Building2 size={17} /></span><div><h2>Company information</h2><p>These details appear on your public opportunity pages.</p></div></div>
        <form className="form-stack profile-form" onSubmit={saveProfile}>
          <label>Your name<input name="name" autoComplete="name" defaultValue={profile.name} key={`name-${profile.name}`} required minLength="2" maxLength="80" /></label>
          <label>Company name<input name="company" autoComplete="organization" defaultValue={profile.company} key={`company-${profile.company}`} required minLength="2" maxLength="120" /></label>
          <label>Company website <span className="optional-label">optional</span><input name="companyWebsite" type="url" defaultValue={profile.companyWebsite} key={`website-${profile.companyWebsite}`} maxLength="250" placeholder="https://company.example" /></label>
          <label>Company LinkedIn <span className="optional-label">optional</span><input name="companyLinkedIn" type="url" defaultValue={profile.companyLinkedIn} key={`linkedin-${profile.companyLinkedIn}`} maxLength="250" placeholder="https://linkedin.com/company/…" /></label>
          <div className="input-row">
            <label>Industry<input name="industry" defaultValue={profile.industry} key={`industry-${profile.industry}`} maxLength="80" placeholder="e.g. Health technology" /></label>
            <label>Company size<select name="companySize" defaultValue={profile.companySize} key={`size-${profile.companySize}`}>
              <option value="">Select size</option><option value="1-10">1-10 employees</option><option value="11-50">11-50 employees</option><option value="51-200">51-200 employees</option><option value="201-500">201-500 employees</option><option value="501-1000">501-1,000 employees</option><option value="1000+">1,000+ employees</option>
            </select></label>
          </div>
          <label>About your company<textarea name="companyDescription" rows="6" defaultValue={profile.companyDescription} key={`description-${profile.companyDescription}`} maxLength="2000" placeholder="What does your team do? What is it like to work with you?" /></label>
          <p className="privacy-note"><UserRound size={13} /> Signed in as {user.email}. Your email address is not shown on public opportunity pages.</p>
          {profile.companyWebsite && <a className="resume-preview" href={profile.companyWebsite} target="_blank" rel="noreferrer"><ArrowUpRight size={14} /> Open company website</a>}
          {error && <div className="form-error" role="alert">{error}</div>}
          <Button className="profile-save" disabled={busy}>{busy ? 'Saving…' : 'Save employer profile'} <Check size={16} /></Button>
        </form>
      </section>
      <aside className="profile-panel employer-profile-preview">
        <div className="profile-panel-heading"><span className="profile-panel-icon"><Building2 size={17} /></span><div><h2>How students will see you</h2><p>Your company profile appears alongside the roles you publish.</p></div></div>
        <div className="company-profile-card">
          <span className="eyebrow">MEET THE TEAM</span>
          <h3>{profile.company || 'Your company name'}</h3>
          <p>{profile.companyDescription || 'Add a short introduction to help students understand your team and workplace.'}</p>
          {profile.companyWebsite && <span className="company-profile-url">{profile.companyWebsite}</span>}
          {(profile.industry || profile.companySize) && <span className="company-profile-meta">{[profile.industry, profile.companySize && `${profile.companySize} employees`].filter(Boolean).join(' · ')}</span>}
          {profile.companyLinkedIn && <a className="company-website" href={profile.companyLinkedIn} target="_blank" rel="noreferrer">Company LinkedIn <ArrowUpRight size={14} /></a>}
        </div>
      </aside>
    </div>
  </main>;
}
