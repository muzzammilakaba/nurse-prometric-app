import { useCallback, useEffect, useState } from 'react'
import DivisionSectionNav from './DivisionSectionNav.jsx'

const errorMessage = (error) => error.response?.data?.message || 'The request could not be completed. Please try again.'
const readable = (value) => String(value || '').replaceAll('_', ' ')

function HousingWorkspace({ api, user }) {
  const [data, setData] = useState(null)
  const [adminProviders, setAdminProviders] = useState([])
  const [adminProperties, setAdminProperties] = useState([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [providerForm, setProviderForm] = useState({ providerType: 'owner', displayName: user.displayName || '', agencyName: '', countryCode: 'NG' })
  const [seekerForm, setSeekerForm] = useState({ displayName: user.displayName || '', countryCode: 'NG', preferredLocation: '' })
  const [propertyForm, setPropertyForm] = useState({
    title: '', description: '', propertyType: 'Apartment', listingType: 'rent',
    countryCode: 'NG', city: '', neighborhood: '', privateAddress: '',
    price: '', priceCurrency: 'NGN', bedrooms: '', bathrooms: '',
  })
  const [inquiriesByProperty, setInquiriesByProperty] = useState({})
  const [inquiryMessages, setInquiryMessages] = useState({})
  const [passportCode, setPassportCode] = useState('')
  const [passport, setPassport] = useState(null)
  const [assessmentForms, setAssessmentForms] = useState({})
  const [verificationRefs, setVerificationRefs] = useState({})

  const load = useCallback(async () => {
    try {
      const [profiles, providers, properties] = await Promise.all([
        api.get('/housing/me'),
        api.get('/housing/providers'),
        api.get('/housing/properties'),
      ])
      const next = {
        provider: profiles.data.provider,
        seeker: profiles.data.seeker,
        providers: providers.data.providers,
        properties: properties.data.properties,
        mineProperties: [],
        inquiries: [],
      }
      const extra = []
      if (next.provider) extra.push(api.get('/housing/properties?mine=true').then(async (result) => {
        next.mineProperties = result.data.properties
        const inquiries = await Promise.all(next.mineProperties.map((property) =>
          api.get(`/housing/properties/${property.id}/inquiries`).then((response) => [property.id, response.data.inquiries]),
        ))
        setInquiriesByProperty(Object.fromEntries(inquiries))
      }))
      if (next.seeker) extra.push(api.get('/housing/inquiries/mine').then((result) => { next.inquiries = result.data.inquiries }))
      if (user.role === 'admin') {
        extra.push(
          api.get('/admin/housing/providers').then((result) => { setAdminProviders(result.data.providers) }),
          api.get('/admin/housing/properties').then((result) => { setAdminProperties(result.data.properties) }),
        )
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

  const perform = async (action, message) => {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await action()
      if (await load()) setNotice(message)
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

  const saveProvider = (event) => {
    event.preventDefault()
    perform(() => api.post('/housing/providers', providerForm), 'Property provider profile submitted for review.')
  }

  const saveSeeker = (event) => {
    event.preventDefault()
    perform(() => api.post('/housing/seekers', seekerForm), 'Property seeker profile saved.')
  }

  const saveProperty = (event) => {
    event.preventDefault()
    perform(() => api.post('/housing/properties', propertyForm), 'Property draft submitted for verification.')
    setPropertyForm((current) => ({ ...current, title: '', description: '', city: '', neighborhood: '', privateAddress: '', price: '', bedrooms: '', bathrooms: '' }))
  }

  const submitInquiry = (propertyId) => perform(
    () => api.post(`/housing/properties/${propertyId}/inquiries`, { message: inquiryMessages[propertyId] || '' }),
    'Your inquiry was sent to the property provider.',
  )

  const reviewProvider = (provider, status) => perform(
    () => api.patch(`/admin/housing/providers/${provider.id}/verification`, { status }),
    `Provider marked ${readable(status)}.`,
  )

  const reviewProperty = (property, status) => perform(
    () => api.patch(`/admin/housing/properties/${property.id}/verification`, {
      status,
      verificationReference: verificationRefs[property.id] || '',
    }),
    `Property marked ${readable(status)}.`,
  )

  const recordAssessment = (propertyId) => (event) => {
    event.preventDefault()
    const form = assessmentForms[propertyId]
    perform(() => api.post(`/admin/housing/properties/${propertyId}/assessments`, form), 'Assessment evidence recorded.')
  }

  const findPassport = async (event) => {
    event.preventDefault()
    setError('')
    setPassport(null)
    try {
      const result = await api.get(`/housing/passports/${encodeURIComponent(passportCode.trim())}`)
      setPassport(result.data.passport)
    } catch (passportError) {
      setError(errorMessage(passportError))
    }
  }

  if (loading) return <p className="ag-loading" role="status">Loading Housing workspace…</p>
  if (!data) return <section className="division-notice" role="alert"><p>{error}</p><button type="button" onClick={load}>Try again</button></section>

  const sections = [
    { id: 'housing-profiles', label: 'Profiles' },
    ...(data.provider ? [{ id: 'housing-provider', label: 'Provider tools' }] : []),
    ...(data.seeker ? [{ id: 'housing-inquiries', label: 'My inquiries' }] : []),
    { id: 'housing-discovery', label: 'Property listings' },
    { id: 'housing-passport', label: 'Property passport' },
    ...(user.role === 'admin' ? [{ id: 'housing-admin', label: 'Administration' }] : []),
  ]

  return (
    <div className="ag-workspace housing-workspace">
      {error && <div className="ag-feedback error" role="alert">{error}</div>}
      {notice && <div className="ag-feedback success" role="status">{notice}</div>}
      <section className="division-notice ag-intro">
        <div><p className="ecosystem-kicker">HOUSING WORKSPACE</p><h2>Discover a place to call home</h2>
          <p>Browse verified property records, contact owners or agents, and manage your own listings and inquiries.</p></div>
      </section>
      <DivisionSectionNav sections={sections} />

      <section className="ag-panel" id="housing-profiles">
        <div className="ag-panel-heading"><div><p className="ecosystem-kicker">ACCOUNT SETUP</p><h2>Property provider &amp; seeker profiles</h2></div><p>One account can represent a provider, a seeker, or both.</p></div>
        <div className="ag-two-columns">
          <div className="ag-card"><h3>Owner or agent profile</h3>
            {data.provider ? <p>{data.provider.display_name} · {readable(data.provider.provider_type)} · <span className="ag-status">{readable(data.provider.verification_status)}</span></p> : (
              <form className="ag-form" onSubmit={saveProvider}>
                <label>Profile type<select name="providerType" value={providerForm.providerType} onChange={updateForm(setProviderForm)}><option value="owner">Property owner</option><option value="agent">Housing agent</option></select></label>
                <label>Name<input name="displayName" minLength="2" maxLength="200" required value={providerForm.displayName} onChange={updateForm(setProviderForm)} /></label>
                {providerForm.providerType === 'agent' && <label>Agency name<input name="agencyName" maxLength="200" value={providerForm.agencyName} onChange={updateForm(setProviderForm)} /></label>}
                <label>Country code<input name="countryCode" pattern="[A-Za-z]{2}" maxLength="2" required value={providerForm.countryCode} onChange={updateForm(setProviderForm)} /></label>
                <button disabled={busy}>Submit provider profile</button>
              </form>
            )}
          </div>
          <div className="ag-card"><h3>Property seeker profile</h3>
            {data.seeker ? <p>{data.seeker.display_name} · {data.seeker.preferred_location || 'No preferred location set'}</p> : (
              <form className="ag-form" onSubmit={saveSeeker}>
                <label>Name<input name="displayName" minLength="2" maxLength="200" required value={seekerForm.displayName} onChange={updateForm(setSeekerForm)} /></label>
                <div className="ag-form-row"><label>Country code<input name="countryCode" pattern="[A-Za-z]{2}" maxLength="2" value={seekerForm.countryCode} onChange={updateForm(setSeekerForm)} /></label><label>Preferred city/area<input name="preferredLocation" maxLength="200" value={seekerForm.preferredLocation} onChange={updateForm(setSeekerForm)} /></label></div>
                <button disabled={busy}>Save seeker profile</button>
              </form>
            )}
          </div>
        </div>
      </section>

      {data.provider && <section className="ag-panel" id="housing-provider">
        <div className="ag-panel-heading"><div><p className="ecosystem-kicker">OWNER &amp; AGENT TOOLS</p><h2>Property listings &amp; inquiries</h2></div><span className="ag-status">{readable(data.provider.verification_status)}</span></div>
        <div className="ag-card"><h3>Create a property draft</h3>
          {data.provider.verification_status !== 'verified' ? <p>Provider verification is required before creating a property listing.</p> : (
            <form className="ag-form" onSubmit={saveProperty}>
              <label>Listing title<input name="title" minLength="3" maxLength="200" required value={propertyForm.title} onChange={updateForm(setPropertyForm)} /></label>
              <label>Description<textarea name="description" minLength="20" maxLength="5000" rows="4" required value={propertyForm.description} onChange={updateForm(setPropertyForm)} /></label>
              <div className="ag-form-row"><label>Property type<input name="propertyType" minLength="2" maxLength="80" required value={propertyForm.propertyType} onChange={updateForm(setPropertyForm)} /></label><label>Listing type<select name="listingType" value={propertyForm.listingType} onChange={updateForm(setPropertyForm)}><option value="rent">For rent</option><option value="sale">For sale</option></select></label></div>
              <div className="ag-form-row"><label>Country<input name="countryCode" pattern="[A-Za-z]{2}" maxLength="2" required value={propertyForm.countryCode} onChange={updateForm(setPropertyForm)} /></label><label>City<input name="city" minLength="2" maxLength="100" required value={propertyForm.city} onChange={updateForm(setPropertyForm)} /></label></div>
              <div className="ag-form-row"><label>Neighborhood<input name="neighborhood" maxLength="100" value={propertyForm.neighborhood} onChange={updateForm(setPropertyForm)} /></label><label>Exact address (private)<input name="privateAddress" maxLength="300" value={propertyForm.privateAddress} onChange={updateForm(setPropertyForm)} /></label></div>
              <div className="ag-form-row"><label>Price<input type="number" min="0" step="0.01" name="price" value={propertyForm.price} onChange={updateForm(setPropertyForm)} /></label><label>Currency<input name="priceCurrency" pattern="[A-Za-z]{3}" maxLength="3" value={propertyForm.priceCurrency} onChange={updateForm(setPropertyForm)} /></label></div>
              <div className="ag-form-row"><label>Bedrooms<input type="number" min="0" max="100" name="bedrooms" value={propertyForm.bedrooms} onChange={updateForm(setPropertyForm)} /></label><label>Bathrooms<input type="number" min="0" max="100" name="bathrooms" value={propertyForm.bathrooms} onChange={updateForm(setPropertyForm)} /></label></div>
              <button disabled={busy}>Save property draft</button>
            </form>
          )}
        </div>
        <div className="ag-card"><h3>Your properties</h3>
          {data.mineProperties.length ? <ul className="ag-record-list">{data.mineProperties.map((property) => (
            <li className="ag-pipeline-job" key={property.id}><div><strong>{property.title} · {property.city}</strong><span>Passport {property.passport_code} · {readable(property.status)} · verification {readable(property.verification_status)}</span>{property.private_address && <span>Private address: {property.private_address}</span>}
              {property.status === 'draft' && <button type="button" disabled={busy || property.verification_status !== 'verified'} onClick={() => perform(() => api.post(`/housing/properties/${property.id}/publish`), 'Property published.')}>Publish listing</button>}
              {property.status === 'published' && <button type="button" className="ag-secondary-button" disabled={busy} onClick={() => perform(() => api.post(`/housing/properties/${property.id}/close`), 'Property listing closed.')}>Close listing</button>}
            </div>
              <div className="ag-pipeline-applications">{(property.assessments || []).map((assessment) => <p key={assessment.id} className="ag-assessment-summary">{readable(assessment.assessmentType)} · {readable(assessment.status)} · {assessment.providerName}{assessment.referenceNumber ? ` · Ref ${assessment.referenceNumber}` : ''}</p>)}
                {(inquiriesByProperty[property.id] || []).map((inquiry) => <article className="ag-candidate-application" key={inquiry.id}><div><strong>{inquiry.seeker_name} · {readable(inquiry.status)}</strong><span>{inquiry.seeker_email} · {inquiry.preferred_location || inquiry.country_code || 'Location not specified'}</span><p>{inquiry.message}</p></div><div className="ag-record-actions">{inquiry.status === 'submitted' && <button type="button" disabled={busy} onClick={() => perform(() => api.patch(`/housing/inquiries/${inquiry.id}/status`, { status: 'responded' }), 'Inquiry marked as responded.')}>Mark responded</button>}{inquiry.status !== 'closed' && <button type="button" className="ag-secondary-button" disabled={busy} onClick={() => perform(() => api.patch(`/housing/inquiries/${inquiry.id}/status`, { status: 'closed' }), 'Inquiry closed.')}>Close inquiry</button>}</div></article>)}
              </div>
            </li>
          ))}</ul> : <p>No properties listed yet.</p>}
        </div>
      </section>}

      {data.seeker && <section className="ag-panel" id="housing-inquiries"><p className="ecosystem-kicker">SEEKER ACTIVITY</p><h2>Your inquiries</h2>
        {data.inquiries.length ? <ul className="ag-record-list">{data.inquiries.map((inquiry) => <li key={inquiry.id}><div><strong>{inquiry.property_title}</strong><span>{inquiry.provider_name} · {inquiry.city} · {readable(inquiry.status)}</span><p>{inquiry.message}</p></div></li>)}</ul> : <p>You have not contacted a property provider yet.</p>}
      </section>}

      <section className="ag-panel" id="housing-discovery">
        <div className="ag-panel-heading"><div><p className="ecosystem-kicker">PROPERTY DISCOVERY</p><h2>Verified property listings</h2></div><span>{data.properties.length} properties</span></div>
        {data.seeker && <p className="ag-disclaimer">Sending an inquiry shares your name, account email address and message with the property's owner or agent. Exact street addresses are not displayed publicly.</p>}
        {data.properties.length ? <div className="ag-job-grid">{data.properties.map((property) => <article className="ag-card" key={property.id}>
          <span className="ag-status">{readable(property.listing_type)} · {readable(property.property_type)}</span><h3>{property.title}</h3><p className="ag-job-company">{property.city}{property.neighborhood ? ` · ${property.neighborhood}` : ''} · {property.country_code}</p><p>{property.description}</p>
          <span>{property.bedrooms ?? '—'} bedrooms · {property.bathrooms ?? '—'} bathrooms · {property.price != null ? `${property.price_currency} ${property.price}` : 'Price on request'}</span>
          <span>Provided by {property.provider_name} · Passport {property.passport_code}</span>
          {data.seeker && <div className="ag-job-apply"><textarea aria-label={`Message for ${property.title}`} rows="3" minLength="10" maxLength="2000" placeholder="Ask the owner or agent about this property (10+ characters)" value={inquiryMessages[property.id] || ''} onChange={(event) => setInquiryMessages((messages) => ({ ...messages, [property.id]: event.target.value }))} /><button type="button" disabled={busy || (inquiryMessages[property.id] || '').trim().length < 10} onClick={() => submitInquiry(property.id)}>Send inquiry</button></div>}
        </article>)}</div> : <p>No verified properties are currently listed.</p>}
      </section>

      <section className="ag-panel" id="housing-passport"><div><p className="ecosystem-kicker">PROPERTY PASSPORT</p><h2>Look up a passport</h2></div>
        <form className="ag-form ag-passport-search" onSubmit={findPassport}><label>Passport code<input required maxLength="32" value={passportCode} onChange={(event) => setPassportCode(event.target.value)} placeholder="NIG-HOME-…" /></label><button disabled={busy}>Find verified property</button></form>
        {passport && <div className="ag-card"><h3>{passport.title}</h3><p>{passport.property_type} · {passport.listing_type} · {passport.city}, {passport.country_code}</p><p>{passport.provider_name} · Verification reference: {passport.verification_reference}</p><p className="ag-disclaimer">The passport records listing details and a verification reference; it is not a land-title guarantee or legal opinion.</p></div>}
      </section>

      {user.role === 'admin' && <section className="ag-panel" id="housing-admin"><p className="ecosystem-kicker">ADMINISTRATION</p><h2>Provider &amp; property verification</h2>
        <div className="ag-card"><h3>Property owners and agents</h3>
          {adminProviders.length ? <ul className="ag-record-list">{adminProviders.map((provider) => <li key={provider.id}><div><strong>{provider.display_name} · {readable(provider.provider_type)}</strong><span>{provider.agency_name || 'Independent'} · {provider.country_code} · {provider.email}</span></div><div className="ag-record-actions"><button type="button" disabled={busy} onClick={() => reviewProvider(provider, 'under_review')}>Under review</button><button type="button" disabled={busy} onClick={() => reviewProvider(provider, 'verified')}>Verify</button><button type="button" className="ag-secondary-button" disabled={busy} onClick={() => reviewProvider(provider, 'rejected')}>Reject</button></div></li>)}</ul> : <p>No providers need review.</p>}
        </div>
        <div className="ag-card"><h3>Property records &amp; evidence</h3>
          {adminProperties.length ? <ul className="ag-record-list">{adminProperties.map((property) => {
            const form = assessmentForms[property.id] || { assessmentType: 'inspection', status: 'needs_follow_up', providerName: '', referenceNumber: '', evidenceUrl: '', findings: '' }
            return <li className="ag-assessment-row" key={property.id}><div><strong>{property.title} · {property.city} · {property.provider_name}</strong><span>Passport {property.passport_code} · {readable(property.verification_status)} · {property.private_address || 'Exact address not provided'}</span>
              {(property.assessments || []).map((assessment) => <span key={assessment.id}>{readable(assessment.assessmentType)} · {readable(assessment.status)} · {assessment.providerName}{assessment.referenceNumber ? ` · ${assessment.referenceNumber}` : ''}</span>)}
              <label className="ag-inline-reference">Verification reference<input maxLength="200" value={verificationRefs[property.id] || property.verification_reference || ''} onChange={(event) => setVerificationRefs((refs) => ({ ...refs, [property.id]: event.target.value }))} /></label>
              <div className="ag-record-actions"><button type="button" disabled={busy} onClick={() => reviewProperty(property, 'under_review')}>Under review</button><button type="button" disabled={busy || !(verificationRefs[property.id] || property.verification_reference)} onClick={() => reviewProperty(property, 'verified')}>Verify property</button><button type="button" className="ag-secondary-button" disabled={busy} onClick={() => reviewProperty(property, 'rejected')}>Reject</button></div>
            </div>
              <form className="ag-assessment-form" onSubmit={recordAssessment(property.id)}>
                <select aria-label="Property assessment type" value={form.assessmentType} onChange={(event) => setAssessmentForms((forms) => ({ ...forms, [property.id]: { ...form, assessmentType: event.target.value } }))}><option value="inspection">Inspection evidence</option><option value="ownership_evidence">Ownership evidence</option></select>
                <select aria-label="Property assessment result" value={form.status} onChange={(event) => setAssessmentForms((forms) => ({ ...forms, [property.id]: { ...form, status: event.target.value } }))}><option value="needs_follow_up">Needs follow-up</option><option value="evidence_recorded">Evidence recorded</option><option value="issue_found">Issue found</option></select>
                <input aria-label="Assessment provider" placeholder="Inspector / source" required maxLength="200" value={form.providerName} onChange={(event) => setAssessmentForms((forms) => ({ ...forms, [property.id]: { ...form, providerName: event.target.value } }))} />
                <input aria-label="Assessment reference" placeholder="Report reference" maxLength="200" value={form.referenceNumber} onChange={(event) => setAssessmentForms((forms) => ({ ...forms, [property.id]: { ...form, referenceNumber: event.target.value } }))} />
                <input aria-label="Assessment evidence URL" type="url" placeholder="Evidence URL" value={form.evidenceUrl} onChange={(event) => setAssessmentForms((forms) => ({ ...forms, [property.id]: { ...form, evidenceUrl: event.target.value } }))} />
                <input aria-label="Assessment notes" placeholder="Findings" maxLength="2000" value={form.findings} onChange={(event) => setAssessmentForms((forms) => ({ ...forms, [property.id]: { ...form, findings: event.target.value } }))} />
                <button type="submit" disabled={busy}>Record assessment</button>
              </form>
            </li>
          })}</ul> : <p>No property listings need review.</p>}
          <p className="ag-disclaimer">Verification references and evidence records are administrative records, not legal title guarantees or independent inspection certificates.</p>
        </div>
      </section>}

      <section className="ag-panel"><p className="ag-disclaimer">Neighborhood and housing-market intelligence is not linked to any external data source. Displayed prices are submitted by property providers and are not independently validated.</p></section>
    </div>
  )
}

export default HousingWorkspace
