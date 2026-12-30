import { lazy, Suspense, useState } from 'react'
import { divisions } from './ecosystem.js'
import './Ecosystem.css'

const AgricultureWorkspace = lazy(() => import('./AgricultureWorkspace.jsx'))
const RecruitmentWorkspace = lazy(() => import('./RecruitmentWorkspace.jsx'))
const HousingWorkspace = lazy(() => import('./HousingWorkspace.jsx'))
const StoresWorkspace = lazy(() => import('./StoresWorkspace.jsx'))

function DivisionIcon({ name }) {
  const shapes = {
    book: <><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 1 4 17.5z" /><path d="M4 16.5A2.5 2.5 0 0 1 6.5 14H20M8 7h8M8 10h6" /></>,
    leaf: <><path d="M20 3C10 3 4 6 4 13a7 7 0 0 0 7 7c7 0 10-7 9-17Z" /><path d="M4 21c3-5 7-8 12-11" /></>,
    people: <><circle cx="9" cy="8" r="3" /><path d="M3 20v-1a6 6 0 0 1 12 0v1M16 5.5a3 3 0 0 1 0 5.8M18 14a5 5 0 0 1 3 5v1" /></>,
    house: <><path d="m3 10 9-7 9 7M5 9v11h14V9M9 20v-6h6v6" /></>,
    store: <><path d="M4 9v11h16V9M3 9l2-5h14l2 5M3 9c0 3 3 3 4.5 1C9 12 11 12 12 10c1 2 3 2 4.5 0C18 12 21 12 21 9M9 20v-6h6v6" /></>,
  }
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{shapes[name]}</svg>
}

function EcosystemHeader({ user, navigate, logout }) {
  return (
    <header className="ecosystem-header">
      <button className="ecosystem-brand" type="button" onClick={() => navigate('/divisions')} aria-label="Nigrum divisions home">
        <img src="/nigrum-logo.png" alt="" />
        <span><strong>NIGRUM</strong><small>One ecosystem. More possibilities.</small></span>
      </button>
      <div className="ecosystem-account">
        <span>{user.displayName || user.email}</span>
        <button type="button" onClick={logout}>Sign out</button>
      </div>
    </header>
  )
}

export function DivisionHome({ user, navigate, logout, message, tone, updateProfile }) {
  const [editing, setEditing] = useState(false)
  const [displayName, setDisplayName] = useState(user.displayName || '')
  const [profileError, setProfileError] = useState('')
  const [saving, setSaving] = useState(false)

  const saveProfile = async (event) => {
    event.preventDefault()
    setSaving(true)
    setProfileError('')
    try {
      await updateProfile(displayName)
      setEditing(false)
    } catch (error) {
      setProfileError(error.response?.data?.message || 'Your profile could not be updated.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className="ecosystem-shell">
      <EcosystemHeader user={user} navigate={navigate} logout={logout} />
      <div className="ecosystem-content">
        {message && <div className={`status-banner ${tone}`} role="status">{message}</div>}
        <div className="ecosystem-profile">
          {!editing ? <button type="button" onClick={() => setEditing(true)}>Edit profile</button> : (
            <form onSubmit={saveProfile}>
              <label>Account name<input autoComplete="name" minLength={2} maxLength={80} required value={displayName} onChange={(event) => setDisplayName(event.target.value)} /></label>
              <button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save name'}</button>
              <button type="button" onClick={() => { setEditing(false); setDisplayName(user.displayName || ''); setProfileError('') }}>Cancel</button>
              {profileError && <p role="alert">{profileError}</p>}
            </form>
          )}
        </div>
        <section className="ecosystem-hero">
          <div>
            <p className="ecosystem-kicker">WELCOME TO NIGRUM</p>
            <h1>One ecosystem.<br /><span>Many possibilities.</span></h1>
            <p>Choose a division to explore the tools and opportunities built for your journey.</p>
          </div>
          <div className="ecosystem-hero-mark" aria-hidden="true"><span>N</span><i /><i /><i /></div>
        </section>
        <div className="ecosystem-section-heading">
          <div><p className="ecosystem-kicker">YOUR ECOSYSTEM</p><h2>Explore our divisions</h2></div>
          <p>One account connects you to Nigrum.</p>
        </div>
        <section className="ecosystem-grid" aria-label="Nigrum divisions">
          {divisions.map((division) => (
            <article key={division.id} className={`ecosystem-card ecosystem-${division.id}`}>
              <div className="ecosystem-card-top">
                <span className="ecosystem-icon"><DivisionIcon name={division.icon} /></span>
                <span className="ecosystem-status">{division.status}</span>
              </div>
              <h3>Nigrum {division.name}</h3>
              <p>{division.description}</p>
              <button type="button" onClick={() => navigate(`/${division.id}/dashboard`)}>
                {division.action}<span aria-hidden="true">→</span>
              </button>
            </article>
          ))}
        </section>
      </div>
    </main>
  )
}

export function DivisionEnvironment({ divisionId, user, navigate, logout, api, message, tone }) {
  const division = divisions.find((item) => item.id === divisionId)

  return (
    <main className={`ecosystem-shell ecosystem-${division.id}`}>
      <EcosystemHeader user={user} navigate={navigate} logout={logout} />
      <div className="ecosystem-content division-environment">
        {message && <div className={`status-banner ${tone}`} role="status">{message}</div>}
        <button className="ecosystem-back" type="button" onClick={() => navigate('/divisions')}>← All divisions</button>
        <div className="division-intro">
          <span className="ecosystem-icon"><DivisionIcon name={division.icon} /></span>
          <div><p className="ecosystem-kicker">NIGRUM DIVISION</p><h1>Nigrum {division.name}</h1><p>{division.description}</p></div>
          <span className="ecosystem-status">{division.status}</span>
        </div>
        {divisionId === 'agriculture' ? (
          <Suspense fallback={<p className="ag-loading" role="status">Loading Agriculture tools…</p>}>
            <AgricultureWorkspace api={api} user={user} />
          </Suspense>
        ) : divisionId === 'recruitment' ? (
          <Suspense fallback={<p className="ag-loading" role="status">Loading Recruitment tools…</p>}>
            <RecruitmentWorkspace api={api} user={user} />
          </Suspense>
        ) : divisionId === 'housing' ? (
          <Suspense fallback={<p className="ag-loading" role="status">Loading Housing tools…</p>}>
            <HousingWorkspace api={api} user={user} />
          </Suspense>
        ) : divisionId === 'stores' ? (
          <Suspense fallback={<p className="ag-loading" role="status">Loading Stores tools…</p>}>
            <StoresWorkspace api={api} user={user} />
          </Suspense>
        ) : (
          <section className="division-notice">
            <h2>This division is in development</h2>
            <p>Its dashboard and workflows are not available yet. Your Nigrum account is ready when this division launches.</p>
          </section>
        )}
      </div>
    </main>
  )
}
