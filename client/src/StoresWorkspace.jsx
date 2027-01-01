import { useCallback, useEffect, useState } from 'react'
import DivisionSectionNav from './DivisionSectionNav.jsx'

const errorMessage = (error) => error.response?.data?.message || 'The request could not be completed. Please try again.'
const readable = (value) => String(value || '').replaceAll('_', ' ')
const money = (minor, currency) => `${currency} ${(Number(minor) / 100).toFixed(2)}`

function StoresWorkspace({ api, user }) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [vendorForm, setVendorForm] = useState({
    businessName: '', countryCode: 'NG', website: '', description: '',
  })
  const [customerForm, setCustomerForm] = useState({ displayName: user.displayName || '', countryCode: 'NG' })
  const [productForm, setProductForm] = useState({
    sku: '', title: '', description: '', category: '', price: '', currency: 'NGN', inventoryQuantity: '0',
  })
  const [stockForms, setStockForms] = useState({})
  const [cart, setCart] = useState({})
  const [addresses, setAddresses] = useState({})
  const [fulfilment, setFulfilment] = useState({})

  const load = useCallback(async () => {
    try {
      const [profiles, vendors, products] = await Promise.all([
        api.get('/stores/me'),
        api.get('/stores/vendors'),
        api.get('/stores/products'),
      ])
      const next = {
        ...profiles.data,
        vendors: vendors.data.vendors,
        products: products.data.products,
        mineProducts: [],
        orders: [],
        reviews: [],
      }
      const extra = []
      if (next.vendor) {
        extra.push(api.get('/stores/products?mine=true').then((result) => {
          next.mineProducts = result.data.products
        }))
      }
      if (next.vendor || next.customer) {
        extra.push(api.get('/stores/orders').then((result) => {
          next.orders = result.data.orders
        }))
      }
      if (user.role === 'admin') {
        extra.push(api.get('/admin/stores/vendors').then((result) => {
          next.reviews = result.data.vendors
        }))
      }
      await Promise.all(extra)
      setData(next)
      setError('')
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
      if (await load()) {
        setNotice(message)
        return true
      }
      return false
    } catch (actionError) {
      setError(errorMessage(actionError))
      return false
    } finally {
      setBusy(false)
    }
  }

  const updateForm = (setter) => (event) => {
    const { name, value } = event.target
    setter((current) => ({ ...current, [name]: value }))
  }

  const saveVendor = (event) => {
    event.preventDefault()
    perform(() => api.post('/stores/vendors', vendorForm), 'Vendor profile submitted for review.')
  }

  const saveCustomer = (event) => {
    event.preventDefault()
    perform(() => api.post('/stores/customers', customerForm), 'Customer profile saved.')
  }

  const createProduct = async (event) => {
    event.preventDefault()
    const saved = await perform(() => api.post('/stores/products', {
      ...productForm,
      price: Number(productForm.price),
      inventoryQuantity: Number(productForm.inventoryQuantity),
    }), 'Product draft created.')
    if (saved) {
      setProductForm((current) => ({ ...current, sku: '', title: '', description: '', category: '', price: '', inventoryQuantity: '0' }))
    }
  }

  const adjustStock = (product) => (event) => {
    event.preventDefault()
    const form = stockForms[product.id] || {}
    perform(
      () => api.patch(`/stores/products/${product.id}/inventory`, {
        quantity: Number(form.quantity),
        reason: form.reason || '',
      }),
      'Inventory count updated.',
    )
  }

  const placeOrder = (vendorId) => async (event) => {
    event.preventDefault()
    const items = data.products
      .filter((product) => product.vendor_id === vendorId && Number(cart[product.id]) > 0)
      .map((product) => ({ productId: product.id, quantity: Number(cart[product.id]) }))
    const placed = await perform(
      () => api.post('/stores/orders', { items, deliveryAddress: addresses[vendorId] || '' }),
      'Order placed. Payment is not connected; this order is not marked as paid.',
    )
    if (placed) {
      setCart((current) => {
        const next = { ...current }
        items.forEach((item) => { delete next[item.productId] })
        return next
      })
    }
  }

  const changeOrder = (order, status) => perform(
    () => api.patch(`/stores/orders/${order.id}/status`, {
      status,
      ...(fulfilment[order.id] || {}),
    }),
    `Order ${order.order_number} marked ${readable(status)}.`,
  )

  const reviewVendor = (vendor, status) => perform(
    () => api.patch(`/admin/stores/vendors/${vendor.id}/verification`, { status }),
    `${vendor.business_name} marked ${readable(status)}.`,
  )

  if (loading) return <p className="ag-loading" role="status">Loading Stores workspace…</p>
  if (!data) return <section className="division-notice" role="alert"><p>{error}</p><button type="button" onClick={load}>Try again</button></section>

  const productGroups = data.products.reduce((groups, product) => {
    groups[product.vendor_id] = groups[product.vendor_id] || { name: product.vendor_name, products: [] }
    groups[product.vendor_id].products.push(product)
    return groups
  }, {})
  const sections = [
    { id: 'stores-profiles', label: 'Profiles' },
    ...(data.vendor ? [{ id: 'stores-vendor', label: 'Vendor tools' }] : []),
    { id: 'stores-marketplace', label: 'Marketplace' },
    ...((data.vendor || data.customer) ? [{ id: 'stores-orders', label: 'Order history' }] : []),
    ...(user.role === 'admin' ? [{ id: 'stores-admin', label: 'Vendor review' }] : []),
  ]

  return (
    <div className="ag-workspace stores-workspace">
      {error && <div className="ag-feedback error" role="alert">{error}</div>}
      {notice && <div className="ag-feedback success" role="status">{notice}</div>}
      <section className="division-notice ag-intro">
        <div><p className="ecosystem-kicker">STORES WORKSPACE</p><h2>Discover products and manage orders</h2>
          <p>Verified vendors can publish products. Customers can place and track orders; payments and settlement are not connected.</p></div>
      </section>
      <DivisionSectionNav sections={sections} />

      <section className="ag-panel" id="stores-profiles">
        <div className="ag-panel-heading"><div><p className="ecosystem-kicker">ACCOUNT SETUP</p><h2>Vendor &amp; customer profiles</h2></div><p>One account can shop and sell.</p></div>
        <div className="ag-two-columns">
          <div className="ag-card"><h3>Vendor profile</h3>
            {data.vendor ? <p>{data.vendor.business_name} · <span className="ag-status">{readable(data.vendor.verification_status)}</span></p> : (
              <form className="ag-form" onSubmit={saveVendor}>
                <label>Business name<input name="businessName" minLength="2" maxLength="200" required value={vendorForm.businessName} onChange={updateForm(setVendorForm)} /></label>
                <div className="ag-form-row">
                  <label>Country code<input name="countryCode" pattern="[A-Za-z]{2}" maxLength="2" required value={vendorForm.countryCode} onChange={updateForm(setVendorForm)} /></label>
                  <label>Website<input name="website" type="url" maxLength="500" value={vendorForm.website} onChange={updateForm(setVendorForm)} /></label>
                </div>
                <label>Description<textarea name="description" maxLength="2000" rows="3" value={vendorForm.description} onChange={updateForm(setVendorForm)} /></label>
                <button disabled={busy}>Submit vendor profile</button>
              </form>
            )}
          </div>
          <div className="ag-card"><h3>Customer profile</h3>
            {data.customer ? <p>{data.customer.display_name} · {data.customer.country_code}</p> : (
              <form className="ag-form" onSubmit={saveCustomer}>
                <label>Name<input name="displayName" minLength="2" maxLength="200" required value={customerForm.displayName} onChange={updateForm(setCustomerForm)} /></label>
                <label>Country code<input name="countryCode" pattern="[A-Za-z]{2}" maxLength="2" required value={customerForm.countryCode} onChange={updateForm(setCustomerForm)} /></label>
                <button disabled={busy}>Save customer profile</button>
              </form>
            )}
          </div>
        </div>
      </section>

      {data.vendor && (
        <section className="ag-panel" id="stores-vendor">
          <div className="ag-panel-heading"><div><p className="ecosystem-kicker">VENDOR TOOLS</p><h2>Your product catalogue</h2></div><p>New products start as drafts and require verified vendor status to publish.</p></div>
          <div className="ag-card">
            <h3>Add a product</h3>
            <form className="ag-form" onSubmit={createProduct}>
              <div className="ag-form-row">
                <label>SKU<input name="sku" maxLength="80" required value={productForm.sku} onChange={updateForm(setProductForm)} /></label>
                <label>Product name<input name="title" minLength="2" maxLength="200" required value={productForm.title} onChange={updateForm(setProductForm)} /></label>
              </div>
              <div className="ag-form-row">
                <label>Category<input name="category" minLength="2" maxLength="100" required value={productForm.category} onChange={updateForm(setProductForm)} /></label>
                <label>Price<input name="price" type="number" min="0" step="0.01" required value={productForm.price} onChange={updateForm(setProductForm)} /></label>
                <label>Currency code<input name="currency" pattern="[A-Za-z]{3}" maxLength="3" required value={productForm.currency} onChange={updateForm(setProductForm)} /></label>
              </div>
              <label>Description<textarea name="description" maxLength="3000" rows="3" value={productForm.description} onChange={updateForm(setProductForm)} /></label>
              <label>Opening stock<input name="inventoryQuantity" type="number" min="0" step="1" required value={productForm.inventoryQuantity} onChange={updateForm(setProductForm)} /></label>
              <button disabled={busy}>Create product draft</button>
            </form>
          </div>
          <div className="ag-record-list">
            {data.mineProducts.map((product) => (
              <article className="ag-card" key={product.id}>
                <h3>{product.title}</h3>
                <p>{product.sku} · {product.category} · {product.currency} {product.price} · {product.inventory_quantity} in stock · {readable(product.status)}</p>
                {product.status === 'draft' && <button type="button" disabled={busy || data.vendor.verification_status !== 'verified'} onClick={() => perform(
                  () => api.post(`/stores/products/${product.id}/publish`),
                  'Product published.',
                )}>Publish product</button>}
                <form className="ag-form" onSubmit={adjustStock(product)}>
                  <div className="ag-form-row">
                    <label>New stock count<input type="number" min="0" step="1" required value={stockForms[product.id]?.quantity ?? product.inventory_quantity} onChange={(event) => setStockForms((current) => ({ ...current, [product.id]: { ...current[product.id], quantity: event.target.value } }))} /></label>
                    <label>Adjustment reason<input minLength="2" maxLength="300" required value={stockForms[product.id]?.reason || ''} onChange={(event) => setStockForms((current) => ({ ...current, [product.id]: { ...current[product.id], reason: event.target.value } }))} /></label>
                  </div>
                  <button disabled={busy || data.vendor.verification_status !== 'verified'}>Update stock</button>
                </form>
              </article>
            ))}
            {!data.mineProducts.length && <p>No products yet. Add a product above to start your catalogue.</p>}
          </div>
        </section>
      )}

      <section className="ag-panel" id="stores-marketplace">
        <div className="ag-panel-heading"><div><p className="ecosystem-kicker">MARKETPLACE</p><h2>Products from verified vendors</h2></div><p>Orders must be placed separately for each vendor.</p></div>
        {!data.customer && <p>Create a customer profile to place orders.</p>}
        {Object.entries(productGroups).map(([vendorId, group]) => (
          <div className="ag-card" key={vendorId}>
            <h3>{group.name}</h3>
            <div className="ag-record-list">
              {group.products.map((product) => (
                <article key={product.id}>
                  <h4>{product.title}</h4>
                  <p>{product.description || product.category} · {product.currency} {product.price} · {product.inventory_quantity} available</p>
                  {data.customer && <label>Quantity<input aria-label={`Quantity for ${product.title}`} type="number" min="0" max={product.inventory_quantity} value={cart[product.id] || ''} onChange={(event) => setCart((current) => ({ ...current, [product.id]: event.target.value }))} /></label>}
                </article>
              ))}
            </div>
            {data.customer && <form className="ag-form" onSubmit={placeOrder(vendorId)}>
              <label>Delivery address<textarea minLength="10" maxLength="500" required value={addresses[vendorId] || ''} onChange={(event) => setAddresses((current) => ({ ...current, [vendorId]: event.target.value }))} /></label>
              <button disabled={busy || !group.products.some((product) => Number(cart[product.id]) > 0)}>Place order (unpaid)</button>
            </form>}
          </div>
        ))}
        {!Object.keys(productGroups).length && <p>No products are currently available.</p>}
      </section>

      {(data.vendor || data.customer) && <section className="ag-panel" id="stores-orders">
        <div className="ag-panel-heading"><div><p className="ecosystem-kicker">ORDER HISTORY</p><h2>Your orders</h2></div><p>Payment processing is not connected.</p></div>
        <div className="ag-record-list">
          {data.orders.map((order) => (
            <article className="ag-card" key={order.id}>
              <h3>{order.order_number} · {readable(order.status)}</h3>
              <p>{order.is_customer ? `Vendor: ${order.vendor_name}` : `Customer: ${order.customer_name}`} · {money(order.total_minor, order.currency)} · {new Date(order.created_at).toLocaleString()}</p>
              <p>{order.delivery_address}</p>
              <ul>{order.items.map((item) => <li key={item.id}>{item.product_title} × {item.quantity} · {order.currency} {item.unit_price}</li>)}</ul>
              {order.events.map((item) => <p key={item.id}>Status: {readable(item.eventType)}{item.location ? ` · ${item.location}` : ''}{item.details ? ` · ${item.details}` : ''}</p>)}
              {order.is_customer && order.status === 'placed' && <button type="button" disabled={busy} onClick={() => changeOrder(order, 'cancelled')}>Cancel order</button>}
              {order.is_customer && order.status === 'dispatched' && <button type="button" disabled={busy} onClick={() => changeOrder(order, 'delivered')}>Mark delivered</button>}
              {!order.is_customer && ['placed', 'confirmed', 'processing'].includes(order.status) && (
                <div className="ag-form">
                  <div className="ag-form-row">
                    <label>Fulfilment location<input maxLength="200" value={fulfilment[order.id]?.location || ''} onChange={(event) => setFulfilment((current) => ({ ...current, [order.id]: { ...current[order.id], location: event.target.value } }))} /></label>
                    <label>Update details<input maxLength="1000" value={fulfilment[order.id]?.details || ''} onChange={(event) => setFulfilment((current) => ({ ...current, [order.id]: { ...current[order.id], details: event.target.value } }))} /></label>
                  </div>
                  <button type="button" disabled={busy} onClick={() => changeOrder(order, ({ placed: 'confirmed', confirmed: 'processing', processing: 'dispatched' })[order.status])}>
                    Mark {({ placed: 'confirmed', confirmed: 'processing', processing: 'dispatched' })[order.status]}
                  </button>
                </div>
              )}
            </article>
          ))}
          {!data.orders.length && <p>You have no orders yet.</p>}
        </div>
      </section>}

      {user.role === 'admin' && <section className="ag-panel" id="stores-admin">
        <div className="ag-panel-heading"><div><p className="ecosystem-kicker">ADMINISTRATION</p><h2>Vendor verification queue</h2></div></div>
        <div className="ag-record-list">
          {data.reviews.map((vendor) => <article className="ag-card" key={vendor.id}>
            <h3>{vendor.business_name}</h3><p>{vendor.email} · {vendor.country_code} · {readable(vendor.verification_status)}</p>
            {vendor.description && <p>{vendor.description}</p>}
            <div className="ag-record-actions">
              <button type="button" disabled={busy} onClick={() => reviewVendor(vendor, 'under_review')}>Under review</button>
              <button type="button" disabled={busy} onClick={() => reviewVendor(vendor, 'verified')}>Verify</button>
              <button type="button" disabled={busy} onClick={() => reviewVendor(vendor, 'rejected')}>Reject</button>
            </div>
          </article>)}
          {!data.reviews.length && <p>No vendor profiles are awaiting review.</p>}
        </div>
      </section>}
    </div>
  )
}

export default StoresWorkspace
