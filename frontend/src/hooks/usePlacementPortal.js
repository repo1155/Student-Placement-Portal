import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../api';

export default function usePlacementPortal() {
  const [user, setUser] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [applications, setApplications] = useState([]);
  const [savedJobs, setSavedJobs] = useState([]);
  const [employerJobs, setEmployerJobs] = useState([]);
  const [applicants, setApplicants] = useState({});
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [sortOrder, setSortOrder] = useState('recommended');
  const [category, setCategory] = useState('All roles');
  const [workMode, setWorkMode] = useState('');
  const [modal, setModal] = useState('');
  const [applyJob, setApplyJob] = useState(null);
  const [pendingApply, setPendingApply] = useState(null);
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [totalJobs, setTotalJobs] = useState(0);
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');
  const [authReady, setAuthReady] = useState(false);

  const loadJobs = useCallback(async (requestedPage = 1) => {
    if (requestedPage === 1) setLoading(true);
    else setLoadingMore(true);
    setError('');
    try {
      const params = new URLSearchParams();
      params.set('page', String(requestedPage));
      if (sortOrder === 'recent') params.set('sort', 'recent');
      if (search) params.set('search', search);
      if (category !== 'All roles') params.set('category', category);
      if (workMode) params.set('workMode', workMode);
      const result = await api(`/jobs?${params}`);
      setJobs((previous) => requestedPage === 1 ? result.jobs : [...previous, ...result.jobs]);
      setTotalJobs(result.pagination.total);
      setPage(requestedPage);
      setHasMore(requestedPage < result.pagination.pages);
    } catch (err) {
      setError(err.message);
    } finally {
      if (requestedPage === 1) setLoading(false);
      else setLoadingMore(false);
    }
  }, [search, category, workMode, sortOrder]);

  const loadUserData = useCallback(async (activeUser) => {
    if (!activeUser) return;
    try {
      if (activeUser.role === 'student') {
        const [applicationResult, savedResult] = await Promise.all([api('/applications/mine'), api('/saved')]);
        setApplications(applicationResult.applications);
        setSavedJobs(savedResult.jobs);
      } else {
        const result = await api('/jobs/mine');
        setEmployerJobs(result.jobs);
        const entries = await Promise.all(result.jobs.map(async (job) => {
          const data = await api(`/jobs/${job._id}/applications`);
          return [job._id, data.applications];
        }));
        setApplicants(Object.fromEntries(entries));
      }
    } catch (err) {
      setNotice(err.message);
    }
  }, []);

  useEffect(() => { loadJobs(); }, [loadJobs]);
  useEffect(() => {
    api('/auth/me').then((result) => {
      setUser(result.user);
      return loadUserData(result.user);
    }).catch((err) => {
      if (err.message !== 'Please sign in to continue.' && err.message !== 'Your session has expired. Please sign in again.') setNotice(err.message);
    }).finally(() => setAuthReady(true));
  }, [loadUserData]);

  const appliedIds = useMemo(() => new Set(applications.map((application) => application.job?._id)), [applications]);
  const savedIds = useMemo(() => new Set(savedJobs.map((job) => job._id)), [savedJobs]);

  const onAuthSuccess = (nextUser) => {
    setUser(nextUser);
    setModal('');
    loadUserData(nextUser);
    if (pendingApply && nextUser.role === 'student') {
      setApplyJob(pendingApply);
      setPendingApply(null);
    } else if (pendingApply) {
      setPendingApply(null);
      setNotice('You need a student account to apply for an opportunity.');
    }
  };

  const beginApply = (job) => {
    if (user?.role === 'employer') return setNotice('Switch to a student account to apply for opportunities.');
    if (appliedIds.has(job._id)) return;
    if (!user) {
      setPendingApply(job);
      setModal('login');
      return;
    }
    setApplyJob(job);
  };

  const signOut = async () => {
    try {
      await api('/auth/logout', { method: 'POST' });
      setUser(null);
      setApplications([]);
      setSavedJobs([]);
      setEmployerJobs([]);
      setApplicants({});
      return true;
    } catch (err) {
      setNotice(err.message);
      return false;
    }
  };

  const saveJob = async (job) => {
    if (!user) return setModal('login');
    if (user.role !== 'student') return setNotice('Saved opportunities are available with a student account.');
    try {
      if (savedIds.has(job._id)) {
        await api(`/saved/${job._id}`, { method: 'DELETE' });
        setSavedJobs((previous) => previous.filter((saved) => saved._id !== job._id));
      } else {
        await api(`/saved/${job._id}`, { method: 'POST' });
        setSavedJobs((previous) => [job, ...previous]);
      }
    } catch (err) {
      setNotice(err.message);
    }
  };

  const changeApplicationStatus = async (id, status, jobId) => {
    try {
      const { application, notification } = await api(`/applications/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
      setApplicants((previous) => ({
        ...previous,
        [jobId]: previous[jobId].map((item) => item._id === id ? { ...item, ...application, status } : item)
      }));
      setNotice(notification?.message || (notification?.sent
        ? 'Application status updated and student notified by email.'
        : 'Application status updated.'));
    } catch (err) {
      setNotice(err.message);
    }
  };

  const manageApplicant = async (id, updates, jobId) => {
    try {
      const { application } = await api(`/applications/${id}/management`, {
        method: 'PATCH',
        body: JSON.stringify(updates)
      });
      setApplicants((previous) => ({
        ...previous,
        [jobId]: previous[jobId].map((item) => item._id === id ? { ...item, ...application } : item)
      }));
      setNotice('Candidate notes saved.');
      return true;
    } catch (err) {
      setNotice(err.message);
      return false;
    }
  };

  const saveSearch = async (criteria) => {
    try {
      const result = await api('/saved-searches', {
        method: 'POST',
        body: JSON.stringify({ ...criteria, emailAlerts: true })
      });
      setNotice(result.emailAlertsMessage || 'Search saved. Manage email alerts from your profile.');
    } catch (err) {
      setNotice(err.message);
    }
  };

  const changeListingStatus = (id, status) => {
    setEmployerJobs((previous) => previous.map((job) => job._id === id ? { ...job, status } : job));
  };

  const onJobCreated = (job, emailNotifications) => {
    setEmployerJobs((previous) => [{ ...job, applicationCount: 0 }, ...previous]);
    setApplicants((previous) => ({ ...previous, [job._id]: [] }));
    const alertMessage = emailNotifications?.message
      || (emailNotifications?.failed ? `${emailNotifications.failed} saved-search email alert(s) could not be delivered.` : '');
    const deliveryMessage = alertMessage
      || (emailNotifications?.sent
        ? `${emailNotifications.sent} matching email alert(s) sent.`
        : 'No matching saved-search alerts were sent.');
    setNotice(`Your opportunity is live. ${deliveryMessage}`);
  };

  const onApplicationSubmitted = (job) => {
    setApplications((previous) => [{
      _id: `new-${job._id}`,
      job,
      status: 'submitted',
      createdAt: new Date().toISOString()
    }, ...previous]);
    setNotice('Application submitted! Fingers crossed for your next step.');
  };

  const updateUser = (updatedUser) => setUser(updatedUser);

  return {
    user, jobs, applications, savedJobs, employerJobs, applicants, authReady,
    search, setSearch, searchInput, setSearchInput, sortOrder, setSortOrder, category, setCategory,
    workMode, setWorkMode, modal, setModal, applyJob, setApplyJob,
    notice, setNotice, loading, loadingMore, hasMore, totalJobs, page, error, loadJobs, loadUserData,
    appliedIds, savedIds, onAuthSuccess, updateUser, beginApply, signOut, saveJob,
    changeApplicationStatus, manageApplicant, saveSearch, changeListingStatus, onJobCreated, onApplicationSubmitted
  };
}
