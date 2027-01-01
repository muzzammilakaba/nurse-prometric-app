import { useCallback, useEffect, useState } from 'react'
import DivisionSectionNav from './DivisionSectionNav.jsx'

const emptySupplier = {
  businessName: '',
  supplierCategory: '',
  registrationNumber: '',
  countryCode: 'NG',
  stateName: '',
  lgaName: '',
  exportExperience: false,
}

const emptyBuyer = {
  companyName: '',
  countryCode: 'NG',
  businessRegistration: '',
  industry: '',
  website: '',
  publicDescription: '',
}

const emptyListing = {
  commodityId: '',
  title: '',
  description: '',
  grade: '',
  availableQuantity: '',
  quantityUnit: '',
  minimumOrderQuantity: '',
  indicativePrice: '',
  priceCurrency: 'USD',
  originLocation: '',
}

const emptyRfq = {
  commodityId: '',
  title: '',
  quantity: '',
  quantityUnit: '',
  grade: '',
  deliveryLocation: '',
  deliveryDeadline: '',
  incoterm: '',
}

function errorMessage(error) {
  return error.response?.data?.message || 'The request could not be completed. Please try again.'
}

function StatusBadge({ children }) {
  return <span className="ag-status">{String(children || '').replaceAll('_', ' ')}</span>
}

function AgricultureWorkspace({ api, user }) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [supplierForm, setSupplierForm] = useState(emptySupplier)
  const [buyerForm, setBuyerForm] = useState(emptyBuyer)
  const [listingForm, setListingForm] = useState(emptyListing)
  const [rfqForm, setRfqForm] = useState(emptyRfq)
  const [bidForm, setBidForm] = useState({ rfqId: '', quantity: '', quantityUnit: '', unitPrice: '', priceCurrency: 'USD', deliveryDays: '' })
  const [inventoryForm, setInventoryForm] = useState({ commodityId: '', quantity: '', quantityUnit: '', originLocation: '', collectionDate: '', specificationsText: '' })
  const [shipmentForms, setShipmentForms] = useState({})
  const [assessmentForms, setAssessmentForms] = useState({})
  const [bidsByRfq, setBidsByRfq] = useState({})
  const [adminProfiles, setAdminProfiles] = useState([])
  const [adminBatches, setAdminBatches] = useState([])

  const load = useCallback(async () => {
    try {
      const [commodities, profiles, suppliers, buyers, listings, rfqs, orders] = await Promise.all([
        api.get('/agriculture/commodities'),
        api.get('/agriculture/me'),
        api.get('/agriculture/suppliers'),
        api.get('/agriculture/buyers'),
        api.get('/agriculture/listings'),
        api.get('/agriculture/rfqs'),
        api.get('/agriculture/orders'),
      ])
      const next = {
        commodities: commodities.data.commodities,
        supplier: profiles.data.supplier,
        buyer: profiles.data.buyer,
        suppliers: suppliers.data.suppliers,
        buyers: buyers.data.buyers,
        listings: listings.data.listings,
        rfqs: rfqs.data.rfqs,
        orders: orders.data.orders,
        mineListings: [],
        mineRfqs: [],
        mineBids: [],
        inventory: [],
      }
      const extra = []
      if (next.supplier) {
        extra.push(
          api.get('/agriculture/listings?mine=true').then((result) => { next.mineListings = result.data.listings }),
          api.get('/agriculture/bids/mine').then((result) => { next.mineBids = result.data.bids }),
          api.get('/agriculture/inventory').then((result) => { next.inventory = result.data.batches }),
        )
      }
      if (next.buyer) {
        extra.push(api.get('/agriculture/rfqs?mine=true').then((result) => { next.mineRfqs = result.data.rfqs }))
      }
      if (user.role === 'admin') {
        extra.push(
          api.get('/admin/agriculture/profiles').then((result) => { setAdminProfiles(result.data.profiles) }),
          api.get('/admin/agriculture/inventory').then((result) => { setAdminBatches(result.data.batches) }),
        )
      }
      await Promise.all(extra)
      setError('')
      setData(next)
      setListingForm((current) => ({ ...current, commodityId: current.commodityId || next.commodities[0]?.id || '' }))
      setRfqForm((current) => ({ ...current, commodityId: current.commodityId || next.commodities[0]?.id || '' }))
      setInventoryForm((current) => ({ ...current, commodityId: current.commodityId || next.commodities[0]?.id || '' }))
      setBidForm((current) => ({ ...current, rfqId: current.rfqId || next.rfqs[0]?.id || '' }))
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
      const refreshed = await load()
      if (successMessage && refreshed) setNotice(successMessage)
    } catch (actionError) {
      setError(errorMessage(actionError))
    } finally {
      setBusy(false)
    }
  }

  const submitProfile = (type) => async (event) => {
    event.preventDefault()
    const body = type === 'supplier' ? supplierForm : buyerForm
    await perform(() => api.post(`/agriculture/${type === 'supplier' ? 'suppliers' : 'buyers'}`, body), 'Your business profile has been saved for verification.')
  }

  const submitListing = async (event) => {
    event.preventDefault()
    await perform(() => api.post('/agriculture/listings', listingForm), 'Your listing has been saved as a draft.')
    setListingForm((current) => ({ ...emptyListing, commodityId: current.commodityId }))
  }

  const submitRfq = async (event) => {
    event.preventDefault()
    await perform(() => api.post('/agriculture/rfqs', rfqForm), 'Your procurement request has been saved as a draft.')
    setRfqForm((current) => ({ ...emptyRfq, commodityId: current.commodityId }))
  }

  const submitBid = async (event) => {
    event.preventDefault()
    const { rfqId, ...body } = bidForm
    await perform(() => api.post(`/agriculture/rfqs/${rfqId}/bids`, body), 'Your bid has been submitted.')
  }

  const submitInventory = async (event) => {
    event.preventDefault()
    const { specificationsText, ...body } = inventoryForm
    try {
      body.specifications = Object.fromEntries(
        specificationsText.split('\n').map((line) => line.split(':'))
          .filter(([key, value]) => key?.trim() && value?.trim())
          .map(([key, ...value]) => [key.trim(), value.join(':').trim()]),
      )
    } catch {
      setError('Use one specification per line in the format name: value.')
      return
    }
    await perform(() => api.post('/agriculture/inventory', body), 'The inventory batch was recorded for review.')
    setInventoryForm((current) => ({ ...current, quantity: '', quantityUnit: '', originLocation: '', collectionDate: '', specificationsText: '' }))
  }

  const publish = (path, label) => perform(() => api.post(path), `${label} is now published.`)

  const loadBids = async (rfqId) => {
    setBusy(true)
    setError('')
    try {
      await api.post(`/agriculture/rfqs/${rfqId}/matches`)
      const response = await api.get(`/agriculture/rfqs/${rfqId}/bids`)
      setBidsByRfq((current) => ({ ...current, [rfqId]: response.data.bids }))
    } catch (loadError) {
      setError(errorMessage(loadError))
    } finally {
      setBusy(false)
    }
  }

  const acceptBid = (rfqId, bidId) => perform(
    () => api.post(`/agriculture/rfqs/${rfqId}/orders`, { bidId }),
    'Purchase order created. No payment or settlement was taken.',
  )

  const changeOrder = (orderId, status) => perform(
    () => api.patch(`/agriculture/orders/${orderId}/status`, { status }),
    'Order status updated.',
  )

  const saveShipment = (orderId) => async (event) => {
    event.preventDefault()
    const body = shipmentForms[orderId] || {}
    await perform(() => api.post(`/agriculture/orders/${orderId}/shipment`, body), 'Shipment plan saved.')
  }

  const changeShipment = (shipmentId, status, orderId) => perform(
    () => api.patch(`/agriculture/shipments/${shipmentId}/status`, {
      status,
      location: shipmentForms[orderId]?.eventLocation || '',
      details: shipmentForms[orderId]?.eventDetails || '',
    }),
    'Shipment status recorded.',
  )

  const recordAssessment = (batchId) => async (event) => {
    event.preventDefault()
    const body = assessmentForms[batchId]
    await perform(() => api.post(`/admin/agriculture/inventory/${batchId}/assessments`, body), 'Assessment evidence recorded.')
  }

  const reviewProfile = (profile, status) => perform(
    () => api.patch(`/admin/agriculture/profiles/${profile.profile_type}/${profile.id}/verification`, { status }),
    `Profile marked ${status.replaceAll('_', ' ')}.`,
  )

  const updateForm = (setter) => (event) => {
    const { name, value, checked, type } = event.target
    setter((current) => ({ ...current, [name]: type === 'checkbox' ? checked : value }))
  }

  if (loading) return <p className="ag-loading" role="status">Loading Agriculture workspace…</p>
  if (!data) return <section className="division-notice" role="alert"><p>{error}</p><button type="button" onClick={load}>Try again</button></section>

  const commoditySelect = (value, onChange, name = 'commodityId') => (
    <label>Commodity
      <select name={name} required value={value} onChange={onChange}>
        {data.commodities.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select>
    </label>
  )
  const sections = [
    { id: 'agriculture-profiles', label: 'Business profiles' },
    ...(data.supplier ? [{ id: 'agriculture-supplier', label: 'Supplier tools' }] : []),
    ...(data.buyer ? [{ id: 'agriculture-buyer', label: 'Procurement' }] : []),
    ...(data.supplier ? [{ id: 'agriculture-bids', label: 'Bids sent' }] : []),
    { id: 'agriculture-orders', label: 'Orders' },
    { id: 'agriculture-marketplace', label: 'Marketplace' },
    ...(user.role === 'admin' ? [
      { id: 'agriculture-admin-profiles', label: 'Profile review' },
      { id: 'agriculture-admin-assessments', label: 'Quality records' },
    ] : []),
  ]

  return (
    <div className="ag-workspace">
      {error && <div className="ag-feedback error" role="alert">{error}</div>}
      {notice && <div className="ag-feedback success" role="status">{notice}</div>}
      <section className="division-notice ag-intro">
        <div><p className="ecosystem-kicker">AGRICULTURE WORKSPACE</p><h2>Trade with clarity</h2>
          <p>Manage your business profile, commodity listings, procurement requests, supplier bids and order progress.</p></div>
        <StatusBadge>{data.supplier?.verification_status || data.buyer?.verification_status || 'account setup'}</StatusBadge>
      </section>
      <DivisionSectionNav sections={sections} />

      <section className="ag-panel" id="agriculture-profiles">
        <div className="ag-panel-heading"><div><p className="ecosystem-kicker">GET STARTED</p><h2>Business profiles</h2></div><p>Verification is reviewed by an administrator before publishing or bidding.</p></div>
        <div className="ag-two-columns">
          <div className="ag-card">
            <h3>Supplier profile</h3>
            {data.supplier ? <p>{data.supplier.business_name} · <StatusBadge>{data.supplier.verification_status}</StatusBadge></p> : (
              <form className="ag-form" onSubmit={submitProfile('supplier')}>
                <label>Business name<input name="businessName" minLength="2" maxLength="200" required value={supplierForm.businessName} onChange={updateForm(setSupplierForm)} /></label>
                <label>Supplier category<input name="supplierCategory" minLength="2" maxLength="100" required placeholder="Farm, processor, cooperative…" value={supplierForm.supplierCategory} onChange={updateForm(setSupplierForm)} /></label>
                <label>Country code<input name="countryCode" pattern="[A-Za-z]{2}" maxLength="2" required value={supplierForm.countryCode} onChange={updateForm(setSupplierForm)} /></label>
                <label>Registration number<input name="registrationNumber" maxLength="100" value={supplierForm.registrationNumber} onChange={updateForm(setSupplierForm)} /></label>
                <div className="ag-form-row"><label>State<input name="stateName" maxLength="100" value={supplierForm.stateName} onChange={updateForm(setSupplierForm)} /></label><label>Local area<input name="lgaName" maxLength="100" value={supplierForm.lgaName} onChange={updateForm(setSupplierForm)} /></label></div>
                <label className="ag-checkbox"><input type="checkbox" name="exportExperience" checked={supplierForm.exportExperience} onChange={updateForm(setSupplierForm)} /> I have export experience</label>
                <button disabled={busy}>Submit supplier profile</button>
              </form>
            )}
          </div>
          <div className="ag-card">
            <h3>Buyer profile</h3>
            {data.buyer ? <p>{data.buyer.company_name} · <StatusBadge>{data.buyer.verification_status}</StatusBadge></p> : (
              <form className="ag-form" onSubmit={submitProfile('buyer')}>
                <label>Company name<input name="companyName" minLength="2" maxLength="200" required value={buyerForm.companyName} onChange={updateForm(setBuyerForm)} /></label>
                <label>Country code<input name="countryCode" pattern="[A-Za-z]{2}" maxLength="2" required value={buyerForm.countryCode} onChange={updateForm(setBuyerForm)} /></label>
                <label>Business registration<input name="businessRegistration" maxLength="100" value={buyerForm.businessRegistration} onChange={updateForm(setBuyerForm)} /></label>
                <label>Industry<input name="industry" maxLength="100" value={buyerForm.industry} onChange={updateForm(setBuyerForm)} /></label>
                <label>Website<input type="url" name="website" maxLength="500" placeholder="https://" value={buyerForm.website} onChange={updateForm(setBuyerForm)} /></label>
                <label>Public company description<textarea name="publicDescription" maxLength="1000" rows="3" value={buyerForm.publicDescription} onChange={updateForm(setBuyerForm)} /></label>
                <button disabled={busy}>Submit buyer profile</button>
              </form>
            )}
          </div>
        </div>
      </section>

      {data.supplier && (
        <section className="ag-panel" id="agriculture-supplier">
          <div className="ag-panel-heading"><div><p className="ecosystem-kicker">SUPPLIER WORKSPACE</p><h2>Listings &amp; inventory</h2></div><StatusBadge>{data.supplier.verification_status}</StatusBadge></div>
          <div className="ag-two-columns">
            <div className="ag-card">
              <h3>Create a commodity listing</h3>
              <form className="ag-form" onSubmit={submitListing}>
                {commoditySelect(listingForm.commodityId, updateForm(setListingForm))}
                <label>Listing title<input name="title" minLength="3" maxLength="200" required value={listingForm.title} onChange={updateForm(setListingForm)} /></label>
                <label>Description<textarea name="description" maxLength="2000" rows="3" value={listingForm.description} onChange={updateForm(setListingForm)} /></label>
                <div className="ag-form-row"><label>Available quantity<input type="number" name="availableQuantity" min="0.001" step="any" value={listingForm.availableQuantity} onChange={updateForm(setListingForm)} /></label><label>Unit<input name="quantityUnit" maxLength="40" placeholder="kg, tonnes…" value={listingForm.quantityUnit} onChange={updateForm(setListingForm)} /></label></div>
                <div className="ag-form-row"><label>Grade<input name="grade" maxLength="100" value={listingForm.grade} onChange={updateForm(setListingForm)} /></label><label>Origin<input name="originLocation" maxLength="200" value={listingForm.originLocation} onChange={updateForm(setListingForm)} /></label></div>
                <div className="ag-form-row"><label>Minimum order<input type="number" name="minimumOrderQuantity" min="0.001" step="any" value={listingForm.minimumOrderQuantity} onChange={updateForm(setListingForm)} /></label><label>Indicative price<input type="number" name="indicativePrice" min="0" step="0.01" value={listingForm.indicativePrice} onChange={updateForm(setListingForm)} /></label></div>
                <label>Price currency<input name="priceCurrency" pattern="[A-Za-z]{3}" maxLength="3" value={listingForm.priceCurrency} onChange={updateForm(setListingForm)} /></label>
                <button disabled={busy}>Save draft listing</button>
              </form>
            </div>
            <div className="ag-card">
              <h3>Record an inventory batch</h3>
              {data.supplier.verification_status !== 'verified' ? <p>Inventory submission is enabled after supplier verification.</p> : (
                <form className="ag-form" onSubmit={submitInventory}>
                  {commoditySelect(inventoryForm.commodityId, updateForm(setInventoryForm))}
                  <div className="ag-form-row"><label>Quantity<input type="number" name="quantity" min="0.001" step="any" required value={inventoryForm.quantity} onChange={updateForm(setInventoryForm)} /></label><label>Unit<input name="quantityUnit" maxLength="40" required value={inventoryForm.quantityUnit} onChange={updateForm(setInventoryForm)} /></label></div>
                  <label>Origin<input name="originLocation" maxLength="200" value={inventoryForm.originLocation} onChange={updateForm(setInventoryForm)} /></label>
                  <label>Collection date<input type="date" name="collectionDate" value={inventoryForm.collectionDate} onChange={updateForm(setInventoryForm)} /></label>
                  <label>Batch specifications<textarea name="specificationsText" rows="3" placeholder={'Moisture: 8%\nHarvest: 2026'} value={inventoryForm.specificationsText} onChange={updateForm(setInventoryForm)} /></label>
                  <button disabled={busy}>Submit batch record</button>
                </form>
              )}
            </div>
          </div>
          <div className="ag-card ag-list-card"><h3>Your listings</h3>
            {data.mineListings.length ? <ul className="ag-record-list">{data.mineListings.map((item) => <li key={item.id}><div><strong>{item.title}</strong><span>{item.commodity_name} · {item.status}{item.available_quantity ? ` · ${item.available_quantity} ${item.quantity_unit || ''}` : ''}</span></div>{item.status === 'draft' && <button type="button" disabled={busy || data.supplier.verification_status !== 'verified'} onClick={() => publish(`/agriculture/listings/${item.id}/publish`, 'Listing')}>Publish</button>}</li>)}</ul> : <p>No listings yet. New listings are saved as drafts.</p>}
          </div>
          <div className="ag-card ag-list-card"><h3>Inventory passports &amp; assessments</h3>
            {data.inventory.length ? <ul className="ag-record-list">{data.inventory.map((item) => <li key={item.id}><div><strong>{item.commodity_name} · {item.quantity} {item.quantity_unit}</strong><span>Passport {item.passport_code} · {item.status} · {item.origin_location || 'Origin not specified'}</span>
              {item.assessments?.map((assessment) => <span key={assessment.id}>{assessment.assessmentType.replaceAll('_', ' ')}: {assessment.status.replaceAll('_', ' ')} · {assessment.providerName}{assessment.referenceNumber ? ` · Ref ${assessment.referenceNumber}` : ''}</span>)}
            </div><StatusBadge>{item.status}</StatusBadge></li>)}</ul> : <p>No inventory batches recorded.</p>}
            <p className="ag-disclaimer">Passports contain supplier-submitted batch details. Assessment entries record evidence references supplied for review; they are not a government certificate or independent laboratory guarantee.</p>
          </div>
        </section>
      )}

      {data.buyer && (
        <section className="ag-panel" id="agriculture-buyer">
          <div className="ag-panel-heading"><div><p className="ecosystem-kicker">BUYER WORKSPACE</p><h2>Procurement &amp; offers</h2></div><StatusBadge>{data.buyer.verification_status}</StatusBadge></div>
          <div className="ag-card">
            <h3>Create a procurement request</h3>
            <form className="ag-form ag-rfq-form" onSubmit={submitRfq}>
              {commoditySelect(rfqForm.commodityId, updateForm(setRfqForm))}
              <label>Request title<input name="title" minLength="3" maxLength="200" required value={rfqForm.title} onChange={updateForm(setRfqForm)} /></label>
              <div className="ag-form-row"><label>Quantity<input type="number" name="quantity" min="0.001" step="any" required value={rfqForm.quantity} onChange={updateForm(setRfqForm)} /></label><label>Unit<input name="quantityUnit" maxLength="40" required value={rfqForm.quantityUnit} onChange={updateForm(setRfqForm)} /></label></div>
              <div className="ag-form-row"><label>Grade<input name="grade" maxLength="100" value={rfqForm.grade} onChange={updateForm(setRfqForm)} /></label><label>Delivery location<input name="deliveryLocation" maxLength="200" value={rfqForm.deliveryLocation} onChange={updateForm(setRfqForm)} /></label></div>
              <div className="ag-form-row"><label>Delivery deadline<input type="date" name="deliveryDeadline" value={rfqForm.deliveryDeadline} onChange={updateForm(setRfqForm)} /></label><label>Incoterm<input name="incoterm" maxLength="20" placeholder="FOB, CIF…" value={rfqForm.incoterm} onChange={updateForm(setRfqForm)} /></label></div>
              <button disabled={busy}>Save request as draft</button>
            </form>
          </div>
          {data.supplier?.verification_status === 'verified' && data.rfqs.length > 0 && (
            <div className="ag-card">
              <h3>Submit a supplier bid</h3>
              <form className="ag-form ag-rfq-form" onSubmit={submitBid}>
                <label>Published request<select name="rfqId" required value={bidForm.rfqId} onChange={updateForm(setBidForm)}>{data.rfqs.map((rfq) => <option key={rfq.id} value={rfq.id}>{rfq.title} · {rfq.quantity} {rfq.quantity_unit}</option>)}</select></label>
                <div className="ag-form-row"><label>Quantity offered<input type="number" name="quantity" min="0.001" step="any" required value={bidForm.quantity} onChange={updateForm(setBidForm)} /></label><label>Unit<input name="quantityUnit" maxLength="40" required value={bidForm.quantityUnit} onChange={updateForm(setBidForm)} /></label></div>
                <div className="ag-form-row"><label>Unit price<input type="number" name="unitPrice" min="0" step="0.01" value={bidForm.unitPrice} onChange={updateForm(setBidForm)} /></label><label>Currency<input name="priceCurrency" pattern="[A-Za-z]{3}" maxLength="3" value={bidForm.priceCurrency} onChange={updateForm(setBidForm)} /></label></div>
                <label>Delivery time (days)<input type="number" name="deliveryDays" min="0" step="1" value={bidForm.deliveryDays} onChange={updateForm(setBidForm)} /></label>
                <button disabled={busy}>Submit bid</button>
              </form>
            </div>
          )}
          <div className="ag-card ag-list-card"><h3>Your procurement requests</h3>
            {data.mineRfqs.length ? <ul className="ag-record-list">{data.mineRfqs.map((rfq) => (
              <li className="ag-rfq-record" key={rfq.id}>
                <div><strong>{rfq.title}</strong><span>{rfq.commodity_name} · {rfq.quantity} {rfq.quantity_unit} · {rfq.status}</span></div>
                <div className="ag-record-actions">
                  {rfq.status === 'draft' && <button type="button" disabled={busy || data.buyer.verification_status !== 'verified'} onClick={() => publish(`/agriculture/rfqs/${rfq.id}/publish`, 'Procurement request')}>Publish</button>}
                  {rfq.status === 'published' && <button type="button" disabled={busy} onClick={() => loadBids(rfq.id)}>Review offers</button>}
                  {rfq.status === 'published' && <button type="button" className="ag-secondary-button" disabled={busy} onClick={() => perform(() => api.post(`/agriculture/rfqs/${rfq.id}/close`), 'Procurement request closed.')}>Close</button>}
                  {bidsByRfq[rfq.id]?.map((bid) => <div className="ag-bid-row" key={bid.id}><span>{bid.supplier_name} · {bid.quantity} {bid.quantity_unit}{bid.unit_price ? ` · ${bid.price_currency || ''} ${bid.unit_price}` : ''} · {bid.eligible ? `Match ${bid.score}` : 'Eligibility not established'}</span>{rfq.status === 'published' && !data.orders.some((order) => order.bid_id === bid.id) && <button type="button" disabled={busy || !bid.eligible} onClick={() => acceptBid(rfq.id, bid.id)}>Create order</button>}</div>)}
                </div>
              </li>
            ))}</ul> : <p>No procurement requests yet.</p>}
          </div>
        </section>
      )}

      {data.supplier && <section className="ag-panel" id="agriculture-bids"><p className="ecosystem-kicker">BIDS SENT</p><h2>Your bids</h2>
        {data.mineBids.length ? <ul className="ag-record-list">{data.mineBids.map((bid) => <li key={bid.id}><div><strong>{bid.rfq_title}</strong><span>{bid.commodity_name} · {bid.quantity} {bid.quantity_unit} · {bid.status}</span></div><StatusBadge>{bid.rfq_status}</StatusBadge></li>)}</ul> : <p>You have not submitted any bids yet.</p>}
      </section>}

      <section className="ag-panel" id="agriculture-orders"><p className="ecosystem-kicker">TRADE ORDERS</p><h2>Orders &amp; fulfilment</h2>
        {data.orders.length ? <ul className="ag-record-list">{data.orders.map((order) => (
          <li key={order.id}><div><strong>{order.rfq_title}</strong><span>{order.commodity_name} · {order.quantity} {order.quantity_unit} · {order.is_buyer ? `Supplier: ${order.supplier_name}` : `Buyer: ${order.buyer_name}`}</span><StatusBadge>{order.status}</StatusBadge>
            {order.shipment_id && <div className="ag-shipment-timeline"><strong>Shipment · {order.shipment_status.replaceAll('_', ' ')}</strong><span>{order.carrier_name || 'Carrier not provided'}{order.tracking_reference ? ` · ${order.tracking_reference}` : ''}</span><span>{order.shipment_origin || 'Origin pending'} → {order.shipment_destination || 'Destination pending'}</span>{order.shipment_events?.map((event) => <span key={event.id}>{event.eventType.replaceAll('_', ' ')}{event.location ? ` · ${event.location}` : ''}{event.details ? ` · ${event.details}` : ''}</span>)}</div>}
          </div>
            <div className="ag-record-actions">
              {!order.is_buyer && order.status === 'buyer_approved' && <button type="button" disabled={busy} onClick={() => changeOrder(order.id, 'supplier_accepted')}>Accept order</button>}
              {!order.is_buyer && order.status === 'supplier_accepted' && <button type="button" disabled={busy} onClick={() => changeOrder(order.id, 'in_fulfilment')}>Start fulfilment</button>}
              {!order.is_buyer && order.status === 'in_fulfilment' && <button type="button" disabled={busy} onClick={() => changeOrder(order.id, 'delivered')}>Mark delivered</button>}
              {order.is_buyer && order.status === 'delivered' && <button type="button" disabled={busy} onClick={() => changeOrder(order.id, 'completed')}>Confirm completion</button>}
              {order.is_buyer && order.status === 'buyer_approved' && <button type="button" className="ag-secondary-button" disabled={busy} onClick={() => changeOrder(order.id, 'cancelled')}>Cancel</button>}
              {!order.is_buyer && ['supplier_accepted', 'in_fulfilment'].includes(order.status) && (!order.shipment_id || order.shipment_status === 'planned') && <form className="ag-shipment-form" onSubmit={saveShipment(order.id)}>
                <input aria-label="Carrier name" placeholder="Carrier" maxLength="200" value={shipmentForms[order.id]?.carrierName || order.carrier_name || ''} onChange={(event) => setShipmentForms((forms) => ({ ...forms, [order.id]: { ...forms[order.id], carrierName: event.target.value } }))} />
                <input aria-label="Tracking reference" placeholder="Tracking reference" maxLength="200" value={shipmentForms[order.id]?.trackingReference || order.tracking_reference || ''} onChange={(event) => setShipmentForms((forms) => ({ ...forms, [order.id]: { ...forms[order.id], trackingReference: event.target.value } }))} />
                <input aria-label="Shipment origin" placeholder="Origin" maxLength="200" value={shipmentForms[order.id]?.originLocation || order.shipment_origin || ''} onChange={(event) => setShipmentForms((forms) => ({ ...forms, [order.id]: { ...forms[order.id], originLocation: event.target.value } }))} />
                <input aria-label="Shipment destination" placeholder="Destination" maxLength="200" value={shipmentForms[order.id]?.destinationLocation || order.shipment_destination || ''} onChange={(event) => setShipmentForms((forms) => ({ ...forms, [order.id]: { ...forms[order.id], destinationLocation: event.target.value } }))} />
                <input aria-label="Estimated delivery" type="date" value={shipmentForms[order.id]?.estimatedDelivery || (order.estimated_delivery ? String(order.estimated_delivery).slice(0, 10) : '')} onChange={(event) => setShipmentForms((forms) => ({ ...forms, [order.id]: { ...forms[order.id], estimatedDelivery: event.target.value } }))} />
                <button type="submit" disabled={busy}>Save shipment plan</button>
              </form>}
              {!order.is_buyer && order.shipment_id && ['planned', 'dispatched', 'in_transit'].includes(order.shipment_status) && <div className="ag-shipment-form">
                <input aria-label="Shipment event location" placeholder="Current location" maxLength="200" value={shipmentForms[order.id]?.eventLocation || ''} onChange={(event) => setShipmentForms((forms) => ({ ...forms, [order.id]: { ...forms[order.id], eventLocation: event.target.value } }))} />
                <input aria-label="Shipment event notes" placeholder="Event notes" maxLength="1000" value={shipmentForms[order.id]?.eventDetails || ''} onChange={(event) => setShipmentForms((forms) => ({ ...forms, [order.id]: { ...forms[order.id], eventDetails: event.target.value } }))} />
              </div>}
              {!order.is_buyer && order.shipment_id && order.shipment_status === 'planned' && <button type="button" disabled={busy} onClick={() => changeShipment(order.shipment_id, 'dispatched', order.id)}>Record dispatch</button>}
              {!order.is_buyer && order.shipment_id && order.shipment_status === 'dispatched' && <button type="button" disabled={busy} onClick={() => changeShipment(order.shipment_id, 'in_transit', order.id)}>Record in transit</button>}
              {!order.is_buyer && order.shipment_id && order.shipment_status === 'in_transit' && <button type="button" disabled={busy} onClick={() => changeShipment(order.shipment_id, 'delivered', order.id)}>Record shipment delivered</button>}
            </div>
          </li>
        ))}</ul> : <p>No trade orders yet. Orders created here record agreement status only; payment and settlement are not processed.</p>}
      </section>

      <section className="ag-panel" id="agriculture-marketplace">
        <div className="ag-panel-heading"><div><p className="ecosystem-kicker">COMMODITY MARKETPLACE</p><h2>Listings &amp; business directories</h2></div><span>{data.listings.length} listings · {data.suppliers.length} suppliers · {data.buyers.length} buyers</span></div>
        <div className="ag-two-columns">
          <div className="ag-card"><h3>Available listings</h3>
            {data.listings.length ? <ul className="ag-record-list">{data.listings.map((item) => <li key={item.id}><div><strong>{item.title}</strong><span>{item.commodity_name} · {item.supplier_name} · {item.origin_location || 'Origin not specified'}</span></div>{item.indicative_price != null && <StatusBadge>{item.price_currency} {item.indicative_price} indicative</StatusBadge>}</li>)}</ul> : <p>No published listings are available.</p>}
          </div>
          <div className="ag-card"><h3>Supplier directory</h3>
            {data.suppliers.length ? <ul className="ag-record-list">{data.suppliers.map((supplier) => <li key={supplier.id}><div><strong>{supplier.business_name}</strong><span>{supplier.supplier_category} · {supplier.country_code}{supplier.state_name ? ` · ${supplier.state_name}` : ''}</span></div><StatusBadge>{supplier.verification_status}</StatusBadge></li>)}</ul> : <p>No suppliers have completed review yet.</p>}
          </div>
          <div className="ag-card"><h3>Buyer directory</h3>
            {data.buyers.length ? <ul className="ag-record-list">{data.buyers.map((buyer) => <li key={buyer.id}><div><strong>{buyer.company_name}</strong><span>{buyer.industry || 'Buyer'} · {buyer.country_code}{buyer.public_description ? ` · ${buyer.public_description}` : ''}</span></div><StatusBadge>{buyer.verification_status}</StatusBadge></li>)}</ul> : <p>No buyers have completed review yet.</p>}
          </div>
        </div>
        <p className="ag-disclaimer">Indicative seller prices are not verified market benchmarks. External price feeds, buyer intelligence and carrier integrations are not connected; shipment status is user-entered.</p>
      </section>

      {user.role === 'admin' && <section className="ag-panel" id="agriculture-admin-profiles"><p className="ecosystem-kicker">ADMINISTRATION</p><h2>Agriculture profile review</h2>
        {adminProfiles.length ? <ul className="ag-record-list">{adminProfiles.map((profile) => <li key={`${profile.profile_type}-${profile.id}`}><div><strong>{profile.name} · {profile.profile_type}</strong><span>{profile.category || 'Category not provided'} · {profile.country_code} · {profile.email}</span></div><div className="ag-record-actions"><button type="button" disabled={busy} onClick={() => reviewProfile(profile, 'under_review')}>Under review</button><button type="button" disabled={busy} onClick={() => reviewProfile(profile, 'verified')}>Verify</button><button type="button" className="ag-secondary-button" disabled={busy} onClick={() => reviewProfile(profile, 'rejected')}>Reject</button></div></li>)}</ul> : <p>No profiles are waiting for review.</p>}
      </section>}

      {user.role === 'admin' && <section className="ag-panel" id="agriculture-admin-assessments"><p className="ecosystem-kicker">QUALITY &amp; EXPORT RECORDS</p><h2>Inventory assessment evidence</h2>
        {adminBatches.length ? <ul className="ag-record-list">{adminBatches.map((batch) => {
          const form = assessmentForms[batch.id] || { assessmentType: 'quality_inspection', status: 'needs_follow_up', providerName: '', referenceNumber: '', evidenceUrl: '', findings: '' }
          return <li className="ag-assessment-row" key={batch.id}><div><strong>{batch.commodity_name} · {batch.quantity} {batch.quantity_unit} · {batch.supplier_name}</strong><span>Passport {batch.passport_code} · {batch.status}</span>{batch.assessments?.map((assessment) => <span key={assessment.id}>{assessment.assessmentType.replaceAll('_', ' ')}: {assessment.status.replaceAll('_', ' ')} · {assessment.providerName}{assessment.referenceNumber ? ` · ${assessment.referenceNumber}` : ''}</span>)}</div>
            <form className="ag-assessment-form" onSubmit={recordAssessment(batch.id)}>
              <select aria-label="Assessment type" value={form.assessmentType} onChange={(event) => setAssessmentForms((forms) => ({ ...forms, [batch.id]: { ...form, assessmentType: event.target.value } }))}><option value="quality_inspection">Quality inspection</option><option value="export_compliance">Export compliance</option></select>
              <select aria-label="Assessment result" value={form.status} onChange={(event) => setAssessmentForms((forms) => ({ ...forms, [batch.id]: { ...form, status: event.target.value } }))}><option value="needs_follow_up">Needs follow-up</option><option value="evidence_recorded">Evidence recorded</option><option value="issue_found">Issue found</option></select>
              <input aria-label="Assessment provider" placeholder="Provider / authority" maxLength="200" required value={form.providerName} onChange={(event) => setAssessmentForms((forms) => ({ ...forms, [batch.id]: { ...form, providerName: event.target.value } }))} />
              <input aria-label="Assessment reference" placeholder="Report or permit reference" maxLength="200" value={form.referenceNumber} onChange={(event) => setAssessmentForms((forms) => ({ ...forms, [batch.id]: { ...form, referenceNumber: event.target.value } }))} />
              <input aria-label="Evidence URL" type="url" placeholder="Evidence URL" value={form.evidenceUrl} onChange={(event) => setAssessmentForms((forms) => ({ ...forms, [batch.id]: { ...form, evidenceUrl: event.target.value } }))} />
              <input aria-label="Assessment notes" placeholder="Review notes" maxLength="2000" value={form.findings} onChange={(event) => setAssessmentForms((forms) => ({ ...forms, [batch.id]: { ...form, findings: event.target.value } }))} />
              <button type="submit" disabled={busy}>Record assessment</button>
            </form>
          </li>
        })}</ul> : <p>No submitted inventory passports need review.</p>}
        <p className="ag-disclaimer">Records capture assessment evidence references; they do not represent automated or government certification.</p>
      </section>}
    </div>
  )
}

export default AgricultureWorkspace
