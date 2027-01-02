import { useCallback, useEffect, useState } from 'react'
import DivisionSectionNav from './DivisionSectionNav.jsx'

const employmentTypes = [
  ['full_time', 'Full-time'],
  ['part_time', 'Part-time'],
  ['contract', 'Contract'],
  ['temporary', 'Temporary'],
  ['internship', 'Internship'],
]

const errorMessage = (error) => error.response?.data?.message || 'The request could not be completed. Please try again.'
const readable = (value) => String(value || '').replaceAll('_', ' ')

function RecruitmentWorkspace({ api, user }) {
  const [data, setData] = useState(null)
  const [adminEmployers, setAdminEmployers] = useState([])
  const [globalJobs, setGlobalJobs] = useState([])
  const [employerDirectory, setEmployerDirectory] = useState([])
  const [savedJobs, setSavedJobs] = useState([])
  const [trackedApplications, setTrackedApplications] = useState([])
  const [careerFilters, setCareerFilters] = useState({ query: '', country: '', remote: false, visa: false, employmentType: '' })
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [candidateForm, setCandidateForm] = useState({ professionalSummary: '', skillsText: '', countryCode: '', location: '' })
  const [employerForm, setEmployerForm] = useState({ companyName: '', industry: '', countryCode: 'NG', website: '', description: '' })
  const [jobForm, setJobForm] = useState({ title: '', description: '', location: '', countryCode: 'NG', employmentType: 'full_time' })
  const [applicationText, setApplicationText] = useState({})
  const [interviewForms, setInterviewForms] = useState({})
  const [applicationsByJob, setApplicationsByJob] = useState({})

  const load = useCallback(async () => {
    try {
      const [profiles, employers, jobs, interviews, globalJobsResult, employerDirectoryResult, savedJobsResult, trackerResult] = await Promise.all([
        api.get('/recruitment/me'),
        api.get('/recruitment/employers'),
        api.get('/recruitment/jobs'),
        api.get('/recruitment/interviews/mine'),
        api.get('/careers/jobs'),
        api.get('/careers/employers'),
        api.get('/careers/saved'),
        api.get('/careers/application-tracker'),
      ])
      const next = {
        candidate: profiles.data.candidate,
        employer: profiles.data.employer,
        employers: employers.data.employers,
        jobs: jobs.data.jobs,
        mineJobs: [],
        applications: [],
        interviews: interviews.data.interviews,
      }
      setGlobalJobs(globalJobsResult.data.jobs)
      setEmployerDirectory(employerDirectoryResult.data.employers)
      setSavedJobs(savedJobsResult.data.jobs)
      setTrackedApplications(trackerResult.data.applications)
      const extra = []
      if (next.candidate) extra.push(api.get('/recruitment/applications/mine').then((result) => { next.applications = result.data.applications }))
      if (next.employer) {
        extra.push(api.get('/recruitment/jobs?mine=true').then(async (result) => {
          next.mineJobs = result.data.jobs
          const applications = await Promise.all(next.mineJobs.map((job) =>
            api.get(`/recruitment/jobs/${job.id}/applications`).then((response) => [job.id, response.data.applications]),
          ))
          setApplicationsByJob(Object.fromEntries(applications))
        }))
      }
      if (user.role === 'admin') {
        extra.push(api.get('/admin/recruitment/employers').then((result) => { setAdminEmployers(result.data.employers) }))
      }
      await Promise.all(extra)
      setError('')
      setData(next)
      return true
    } catch (loadError) {
      setError(errorMessage(loadError))
      return false
    } finally {
      setLoading(false)
    }
  }, [api, user.role])

  useEffect(() => { void Promise.resolve().then(load) }, [load])

  const perform = async (action, successMessage) => {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await action()
      if (await load()) setNotice(successMessage)
    } catch (actionError) {
      setError(errorMessage(actionError))
    } finally {
      setBusy(false)
    }
  }

  const updateForm = (setter) => (event) => {
    const { name, value } = event.target
    setter((current) => ({ ...current, [name]: value }))
  }

  const applyCareerFilters = async (event) => {
    event?.preventDefault()
    setBusy(true)
    setError('')
    try {
      const params = new URLSearchParams()
      if (careerFilters.query) params.set('query', careerFilters.query)
      if (careerFilters.country) params.set('country', careerFilters.country)
      if (careerFilters.remote) params.set('remote', 'true')
      if (careerFilters.visa) params.set('visa', 'true')
      if (careerFilters.employmentType) params.set('employmentType', careerFilters.employmentType)
      const result = await api.get(`/careers/jobs${params.size ? `?${params.toString()}` : ''}`)
      setGlobalJobs(result.data.jobs)
    } catch (filterError) {
      setError(errorMessage(filterError))
    } finally {
      setBusy(false)
    }
  }

  const saveCareerJob = (jobId) => perform(
    () => api.post(`/careers/jobs/${jobId}/save`),
    'Job saved.',
  )

  const unsaveCareerJob = (jobId) => perform(
    () => api.delete(`/careers/jobs/${jobId}/save`),
    'Job removed from saved jobs.',
  )

  const trackCareerApplication = (jobId, status = 'saved') => perform(
    () => api.post('/careers/application-tracker', { vacancyId: jobId, status }),
    'Application tracker updated.',
  )

  const saveCandidate = (event) => {
    event.preventDefault()
    const skills = candidateForm.skillsText.split(',').map((skill) => skill.trim()).filter(Boolean)
    perform(() => api.post('/recruitment/candidates', { ...candidateForm, skills }), 'Candidate profile saved.')
  }

  const saveEmployer = (event) => {
    event.preventDefault()
    perform(() => api.post('/recruitment/employers', employerForm), 'Employer profile submitted for review.')
  }

  const saveJob = (event) => {
    event.preventDefault()
    perform(() => api.post('/recruitment/jobs', jobForm), 'Job saved as a draft.')
    setJobForm((current) => ({ ...current, title: '', description: '', location: '' }))
  }

  const apply = (jobId) => perform(
    () => api.post(`/recruitment/jobs/${jobId}/applications`, { coverLetter: applicationText[jobId] || '' }),
    'Your application was submitted.',
  )

  const scheduleInterview = (applicationId) => (event) => {
    event.preventDefault()
    const form = interviewForms[applicationId]
    const date = new Date(form?.scheduledAt || '')
    if (Number.isNaN(date.valueOf())) {
      setError('Choose a valid interview time.')
      return
    }
    perform(
      () => api.post(`/recruitment/applications/${applicationId}/interviews`, {
        ...form,
        scheduledAt: date.toISOString(),
      }),
      'Interview scheduled.',
    )
  }

  const reviewEmployer = (employer, status) => perform(
    () => api.patch(`/admin/recruitment/employers/${employer.id}/verification`, { status }),
    `Employer marked ${readable(status)}.`,
  )

  if (loading) return <p className="ag-loading" role="status">Loading Careers workspace…</p>
  if (!data) return <section className="division-notice" role="alert"><p>{error}</p><button type="button" onClick={load}>Try again</button></section>

  const sections = [
    { id: 'careers-global', label: 'Global Jobs' },
    { id: 'careers-employers', label: 'Employer Directory' },
    { id: 'careers-saved', label: 'Saved Jobs' },
    { id: 'careers-tracker', label: 'Application Tracker' },
    { id: 'recruitment-profiles', label: 'Profiles' },
    ...(data.employer ? [{ id: 'recruitment-employer', label: 'Employer tools' }] : []),
    ...(data.candidate ? [{ id: 'recruitment-applications', label: 'My applications' }] : []),
    { id: 'recruitment-opportunities', label: 'Job opportunities' },
    ...((data.employer || data.candidate) ? [{ id: 'recruitment-interviews', label: 'Interviews' }] : []),
    ...(user.role === 'admin' ? [{ id: 'recruitment-admin', label: 'Employer review' }] : []),
  ]

  return (
    <div className="ag-workspace recruitment-workspace">
      {error && <div className="ag-feedback error" role="alert">{error}</div>}
      {notice && <div className="ag-feedback success" role="status">{notice}</div>}
      <section className="division-notice ag-intro">
        <div><p className="ecosystem-kicker">CAREERS WORKSPACE</p><h2>Find the right next step</h2>
          <p>Build a candidate profile, explore verified employers, publish job opportunities and manage applications and interviews.</p></div>
      </section>
      <DivisionSectionNav sections={sections} />

      <section className="ag-panel" id="careers-global">
        <div className="ag-panel-heading">
          <div><p className="ecosystem-kicker">GLOBAL JOB INTELLIGENCE</p><h2>Discover public vacancies</h2></div>
          <span>{globalJobs.length} listings</span>
        </div>
        <form className="ag-form" onSubmit={applyCareerFilters}>
          <div className="ag-form-row">
            <label>Search<input value={careerFilters.query} onChange={(event) => setCareerFilters((current) => ({ ...current, query: event.target.value }))} placeholder="Job title, skill or employer" /></label>
            <label>Country code<input value={careerFilters.country} maxLength="2" onChange={(event) => setCareerFilters((current) => ({ ...current, country: event.target.value.toUpperCase() }))} placeholder="NG" /></label>
          </div>
          <div className="ag-form-row">
            <label>Employment type<select value={careerFilters.employmentType} onChange={(event) => setCareerFilters((current) => ({ ...current, employmentType: event.target.value }))}><option value="">Any</option><option value="full_time">Full-time</option><option value="part_time">Part-time</option><option value="contract">Contract</option><option value="temporary">Temporary</option><option value="internship">Internship</option></select></label>
            <label className="ag-checkbox"><input type="checkbox" checked={careerFilters.remote} onChange={(event) => setCareerFilters((current) => ({ ...current, remote: event.target.checked }))} />Remote only</label>
          </div>
          <label className="ag-checkbox"><input type="checkbox" checked={careerFilters.visa} onChange={(event) => setCareerFilters((current) => ({ ...current, visa: event.target.checked }))} />Visa sponsorship stated</label>
          <button type="submit" disabled={busy}>Apply filters</button>
        </form>
        {globalJobs.length ? (
          <div className="ag-job-grid">
            {globalJobs.map((job) => (
              <article className="ag-card" key={job.id}>
                <span className="ag-status">{job.employment_type?.replaceAll('_', ' ') || 'employment type not stated'}</span>
                <h3>{job.title}</h3>
                <p className="ag-job-company">{job.employer_name || 'Employer source'} · {job.location || job.country_code || 'Location not stated'}</p>
                <p>{job.description ? `${job.description.slice(0, 260)}${job.description.length > 260 ? '…' : ''}` : 'No description provided.'}</p>
                <p className="ag-disclaimer">Source: {job.source_name} · Status: {job.status === 'source_confirmed' ? 'Source-confirmed active vacancy' : 'Unconfirmed'} · {job.remote ? 'Remote' : 'On-site/hybrid'}{job.visa_sponsorship === true ? ' · Visa sponsorship stated' : ''}</p>
                <div className="ag-record-actions">
                  {job.application_url && <a className="ag-secondary-button" href={job.application_url} target="_blank" rel="noreferrer">View / apply</a>}
                  {savedJobs.some((saved) => saved.id === job.id)
                    ? <button type="button" className="ag-secondary-button" disabled={busy} onClick={() => unsaveCareerJob(job.id)}>Unsave</button>
                    : <button type="button" disabled={busy} onClick={() => saveCareerJob(job.id)}>Save job</button>}
                  <button type="button" className="ag-secondary-button" disabled={busy} onClick={() => trackCareerApplication(job.id, 'saved')}>Track application</button>
                </div>
              </article>
            ))}
          </div>
        ) : <p>No source-confirmed global vacancies are available yet.</p>}
      </section>

      <section className="ag-panel" id="careers-employers">
        <div className="ag-panel-heading"><div><p className="ecosystem-kicker">EMPLOYER NETWORK</p><h2>Employer directory</h2></div><span>{employerDirectory.length} employers</span></div>
        {employerDirectory.length ? (
          <div className="ag-job-grid">
            {employerDirectory.map((employer) => (
              <article className="ag-card" key={employer.id}>
                <h3>{employer.name}</h3>
                <p>{employer.industry || 'Industry not stated'} · {employer.country_code || 'Country not stated'}</p>
                <p className="ag-disclaimer">{employer.verification_status.replaceAll('_', ' ')} · {employer.active_vacancies} active vacancy count</p>
                {employer.official_url && <a href={employer.official_url} target="_blank" rel="noreferrer">Official website</a>}
                {employer.career_url && <a href={employer.career_url} target="_blank" rel="noreferrer">Career page</a>}
              </article>
            ))}
          </div>
        ) : <p>No discovered employers are available yet.</p>}
      </section>

      <section className="ag-panel" id="careers-saved">
        <div className="ag-panel-heading"><div><p className="ecosystem-kicker">CANDIDATE ACTIVITY</p><h2>Saved Jobs</h2></div><span>{savedJobs.length} saved</span></div>
        {savedJobs.length ? <ul className="ag-record-list">{savedJobs.map((job) => (
          <li key={job.id}><div><strong>{job.title}</strong><span>{job.employer_name || 'Employer source'} · {job.location || 'Location not stated'}</span></div><div className="ag-record-actions">{job.application_url && <a className="ag-secondary-button" href={job.application_url} target="_blank" rel="noreferrer">View / apply</a>}<button type="button" className="ag-secondary-button" disabled={busy} onClick={() => unsaveCareerJob(job.id)}>Unsave</button></div></li>
        ))}</ul> : <p>Jobs you save will appear here.</p>}
      </section>

      <section className="ag-panel" id="careers-tracker">
        <div className="ag-panel-heading"><div><p className="ecosystem-kicker">APPLICATION TRACKER</p><h2>Your application activity</h2></div><span>{trackedApplications.length} tracked</span></div>
        {trackedApplications.length ? <ul className="ag-record-list">{trackedApplications.map((application) => (
          <li key={application.id}><div><strong>{application.title}</strong><span>{application.employer_name || 'Employer source'} · {application.status.replaceAll('_', ' ')}</span>{application.notes && <span>{application.notes}</span>}</div>{application.application_url && <a className="ag-secondary-button" href={application.application_url} target="_blank" rel="noreferrer">Open source application</a>}</li>
        ))}</ul> : <p>Track discovered vacancies from the Global Jobs section.</p>}
      </section>

      <section className="ag-panel" id="recruitment-profiles">
        <div className="ag-panel-heading"><div><p className="ecosystem-kicker">ACCOUNT SETUP</p><h2>Candidate &amp; employer profiles</h2></div><p>One account can represent a candidate, an employer, or both.</p></div>
        <div className="ag-two-columns">
          <div className="ag-card"><h3>Candidate profile</h3>
            {data.candidate ? <p>{data.candidate.location || 'Location not provided'} · {(data.candidate.skills || []).join(', ') || 'No skills listed'}</p> : (
              <form className="ag-form" onSubmit={saveCandidate}>
                <label>Professional summary<textarea name="professionalSummary" maxLength="2000" rows="4" value={candidateForm.professionalSummary} onChange={updateForm(setCandidateForm)} /></label>
                <label>Skills (comma-separated)<input name="skillsText" maxLength="1000" placeholder="Clinical research, project management…" value={candidateForm.skillsText} onChange={updateForm(setCandidateForm)} /></label>
                <div className="ag-form-row"><label>Country code<input name="countryCode" pattern="[A-Za-z]{2}" maxLength="2" value={candidateForm.countryCode} onChange={updateForm(setCandidateForm)} /></label><label>Location<input name="location" maxLength="200" value={candidateForm.location} onChange={updateForm(setCandidateForm)} /></label></div>
                <button disabled={busy}>Save candidate profile</button>
              </form>
            )}
          </div>
          <div className="ag-card"><h3>Employer profile</h3>
            {data.employer ? <p>{data.employer.company_name} · <span className="ag-status">{readable(data.employer.verification_status)}</span></p> : (
              <form className="ag-form" onSubmit={saveEmployer}>
                <label>Company name<input name="companyName" minLength="2" maxLength="200" required value={employerForm.companyName} onChange={updateForm(setEmployerForm)} /></label>
                <div className="ag-form-row"><label>Industry<input name="industry" maxLength="100" value={employerForm.industry} onChange={updateForm(setEmployerForm)} /></label><label>Country code<input name="countryCode" pattern="[A-Za-z]{2}" maxLength="2" required value={employerForm.countryCode} onChange={updateForm(setEmployerForm)} /></label></div>
                <label>Website<input type="url" name="website" maxLength="500" placeholder="https://" value={employerForm.website} onChange={updateForm(setEmployerForm)} /></label>
                <label>Company description<textarea name="description" maxLength="2000" rows="3" value={employerForm.description} onChange={updateForm(setEmployerForm)} /></label>
                <button disabled={busy}>Submit employer profile</button>
              </form>
            )}
          </div>
        </div>
      </section>

      {data.employer && <section className="ag-panel" id="recruitment-employer">
        <div className="ag-panel-heading"><div><p className="ecosystem-kicker">EMPLOYER TOOLS</p><h2>Jobs &amp; applicant pipeline</h2></div><span className="ag-status">{readable(data.employer.verification_status)}</span></div>
        <div className="ag-card"><h3>Create a job draft</h3>
          <form className="ag-form" onSubmit={saveJob}>
            <label>Job title<input name="title" minLength="3" maxLength="200" required value={jobForm.title} onChange={updateForm(setJobForm)} /></label>
            <label>Description<textarea name="description" minLength="20" maxLength="5000" rows="5" required value={jobForm.description} onChange={updateForm(setJobForm)} /></label>
            <div className="ag-form-row"><label>Location<input name="location" maxLength="200" value={jobForm.location} onChange={updateForm(setJobForm)} /></label><label>Country code<input name="countryCode" pattern="[A-Za-z]{2}" maxLength="2" required value={jobForm.countryCode} onChange={updateForm(setJobForm)} /></label></div>
            <label>Employment type<select name="employmentType" value={jobForm.employmentType} onChange={updateForm(setJobForm)}>{employmentTypes.map(([id, title]) => <option key={id} value={id}>{title}</option>)}</select></label>
            <button disabled={busy}>Save job draft</button>
          </form>
        </div>
        {data.mineJobs.length ? <ul className="ag-record-list">{data.mineJobs.map((job) => (
          <li className="ag-pipeline-job" key={job.id}><div><strong>{job.title}</strong><span>{job.location || job.country_code} · {readable(job.employment_type)} · {readable(job.status)}</span>
            {job.status === 'draft' && <button type="button" disabled={busy || data.employer.verification_status !== 'verified'} onClick={() => perform(() => api.post(`/recruitment/jobs/${job.id}/publish`), 'Job published.')}>Publish job</button>}
            {job.status === 'published' && <button type="button" className="ag-secondary-button" disabled={busy} onClick={() => perform(() => api.post(`/recruitment/jobs/${job.id}/close`), 'Job closed.')}>Close job</button>}
          </div>
            <div className="ag-pipeline-applications">{(applicationsByJob[job.id] || []).map((application) => (
              <article className="ag-candidate-application" key={application.id}>
                <div><strong>{application.candidate_name} · {readable(application.status)}</strong><span>{application.candidate_email} · {application.location || application.country_code || 'Location not provided'}</span><p>{application.professional_summary || 'No summary provided'}</p><span>Skills: {(application.skills || []).join(', ') || 'Not listed'}</span>{application.cover_letter && <p>{application.cover_letter}</p>}</div>
                <div className="ag-record-actions">
                  {application.status === 'submitted' && <button type="button" disabled={busy} onClick={() => perform(() => api.patch(`/recruitment/applications/${application.id}/status`, { status: 'shortlisted' }), 'Candidate shortlisted.')}>Shortlist</button>}
                  {['shortlisted', 'interview'].includes(application.status) && <form className="ag-interview-form" onSubmit={scheduleInterview(application.id)}>
                    <label>Interview time<input type="datetime-local" required value={interviewForms[application.id]?.scheduledAt || ''} onChange={(event) => setInterviewForms((forms) => ({ ...forms, [application.id]: { ...forms[application.id], scheduledAt: event.target.value } }))} /></label>
                    <label>Meeting URL<input type="url" maxLength="1000" value={interviewForms[application.id]?.meetingUrl || ''} onChange={(event) => setInterviewForms((forms) => ({ ...forms, [application.id]: { ...forms[application.id], meetingUrl: event.target.value } }))} /></label>
                    <label>Notes<input maxLength="1000" value={interviewForms[application.id]?.notes || ''} onChange={(event) => setInterviewForms((forms) => ({ ...forms, [application.id]: { ...forms[application.id], notes: event.target.value } }))} /></label>
                    <button disabled={busy}>Schedule interview</button>
                  </form>}
                  {!['offered', 'rejected'].includes(application.status) && <button type="button" className="ag-secondary-button" disabled={busy} onClick={() => perform(() => api.patch(`/recruitment/applications/${application.id}/status`, { status: 'offered' }), 'Offer recorded.')}>Mark offered</button>}
                  {!['offered', 'rejected'].includes(application.status) && <button type="button" className="ag-secondary-button" disabled={busy} onClick={() => perform(() => api.patch(`/recruitment/applications/${application.id}/status`, { status: 'rejected' }), 'Application declined.')}>Decline</button>}
                </div>
              </article>
            ))}</div>
          </li>
        ))}</ul> : <p>No job drafts yet.</p>}
      </section>}

      {data.candidate && <section className="ag-panel" id="recruitment-applications"><p className="ecosystem-kicker">CANDIDATE ACTIVITY</p><h2>Your applications</h2>
        {data.applications.length ? <ul className="ag-record-list">{data.applications.map((application) => <li key={application.id}><div><strong>{application.job_title}</strong><span>{application.employer_name} · {application.location || 'Location not specified'} · {readable(application.status)}</span></div>{['submitted', 'shortlisted'].includes(application.status) && <button type="button" className="ag-secondary-button" disabled={busy} onClick={() => perform(() => api.post(`/recruitment/applications/${application.id}/withdraw`), 'Application withdrawn.')}>Withdraw application</button>}</li>)}</ul> : <p>You have not applied to any jobs yet.</p>}
      </section>}

      <section className="ag-panel" id="recruitment-opportunities">
        <div className="ag-panel-heading"><div><p className="ecosystem-kicker">OPPORTUNITIES</p><h2>Published jobs</h2></div><span>{data.jobs.length} open roles</span></div>
        {data.candidate && <p className="ag-disclaimer">Applying shares your candidate profile, name, email address and cover letter with that job's employer.</p>}
        {data.jobs.length ? <div className="ag-job-grid">{data.jobs.map((job) => (
          <article className="ag-card" key={job.id}><span className="ag-status">{readable(job.employment_type)}</span><h3>{job.title}</h3><p className="ag-job-company">{job.employer_name} · {job.location || job.country_code}</p><p>{job.description}</p>
            {data.candidate && <div className="ag-job-apply"><textarea aria-label={`Cover letter for ${job.title}`} rows="3" maxLength="3000" placeholder="Optional cover letter" value={applicationText[job.id] || ''} onChange={(event) => setApplicationText((values) => ({ ...values, [job.id]: event.target.value }))} /><button type="button" disabled={busy} onClick={() => apply(job.id)}>Apply</button></div>}
          </article>
        ))}</div> : <p>No verified employers have published open roles.</p>}
        <p className="ag-disclaimer">Candidate matching, background checks, external recruitment intelligence and automated outreach are not enabled. Employer profile verification is separate from verifying individual job claims.</p>
      </section>

      {(data.employer || data.candidate) && <section className="ag-panel" id="recruitment-interviews"><p className="ecosystem-kicker">INTERVIEWS</p><h2>Scheduled interviews</h2>
        {data.interviews.length ? <ul className="ag-record-list">{data.interviews.map((interview) => <li key={interview.id}><div><strong>{interview.job_title} · {interview.employer_name}</strong><span>{new Date(interview.scheduled_at).toLocaleString()} · {readable(interview.status)}</span>{interview.meeting_url && <a href={interview.meeting_url} target="_blank" rel="noreferrer">Open meeting link</a>}{interview.notes && <span>{interview.notes}</span>}</div></li>)}</ul> : <p>No interviews are scheduled.</p>}
      </section>}

      {user.role === 'admin' && <section className="ag-panel" id="recruitment-admin"><p className="ecosystem-kicker">ADMINISTRATION</p><h2>Employer verification</h2>
        {adminEmployers.length ? <ul className="ag-record-list">{adminEmployers.map((employer) => <li key={employer.id}><div><strong>{employer.company_name} · {employer.industry || 'Industry not listed'}</strong><span>{employer.country_code} · {employer.email} · {readable(employer.verification_status)}</span><p>{employer.description}</p></div><div className="ag-record-actions"><button type="button" disabled={busy} onClick={() => reviewEmployer(employer, 'under_review')}>Under review</button><button type="button" disabled={busy} onClick={() => reviewEmployer(employer, 'verified')}>Verify</button><button type="button" className="ag-secondary-button" disabled={busy} onClick={() => reviewEmployer(employer, 'rejected')}>Reject</button></div></li>)}</ul> : <p>No employer profiles need review.</p>}
      </section>}
    </div>
  )
}

export default RecruitmentWorkspace
