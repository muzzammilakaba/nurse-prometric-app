const { createHmac, timingSafeEqual } = require('node:crypto')

const PAYSTACK_PRODUCT_ID = 'prometric-mock-exam'
const PAYSTACK_EXAM_NAME = 'UAE, Qatar, Saudi Arabia Prometric Mock Exam'
const PAYSTACK_CURRENCY = 'USD'
const EXAM_PACKAGES = Object.freeze([
  Object.freeze({
    id: 'single-test',
    name: 'Single Test',
    credits: 1,
    amountMinor: 999,
    effectivePriceMinor: 999,
    savingsMinor: 0,
    recommended: false,
  }),
  Object.freeze({
    id: 'three-tests',
    name: 'Three Tests',
    credits: 3,
    amountMinor: 2499,
    effectivePriceMinor: 833,
    savingsMinor: 500,
    recommended: false,
  }),
  Object.freeze({
    id: 'five-tests',
    name: 'Five Tests',
    credits: 5,
    amountMinor: 3499,
    effectivePriceMinor: 700,
    savingsMinor: 1500,
    recommended: true,
  }),
  Object.freeze({
    id: 'ten-tests',
    name: 'Ten Tests',
    credits: 10,
    amountMinor: 5999,
    effectivePriceMinor: 600,
    savingsMinor: 3991,
    recommended: false,
  }),
])

function getExamPackage(packageId) {
  return EXAM_PACKAGES.find((examPackage) => examPackage.id === packageId) || null
}

async function requestPaystack(path, { secretKey, fetchImpl = fetch, method = 'GET', body }) {
  if (!secretKey) throw new Error('Paystack secret key is not configured.')

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 15000)
  let response
  let result

  try {
    response = await fetchImpl(`https://api.paystack.co${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${secretKey}`,
        'Content-Type': 'application/json',
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    })
    result = await response.json()
  } catch (error) {
    throw new Error(`Paystack request failed: ${error.message}`)
  } finally {
    clearTimeout(timeout)
  }

  if (!response.ok || result?.status !== true || !result.data) {
    throw new Error(result?.message || 'Paystack did not accept the request.')
  }
  return result.data
}

function initializePaystackTransaction({ email, reference, callbackUrl, userId, packageId, secretKey, fetchImpl }) {
  const examPackage = getExamPackage(packageId)
  if (!examPackage) throw new Error('A valid examination credit package is required.')
  return requestPaystack('/transaction/initialize', {
    secretKey,
    fetchImpl,
    method: 'POST',
    body: {
      email,
      amount: examPackage.amountMinor,
      currency: PAYSTACK_CURRENCY,
      reference,
      callback_url: callbackUrl,
      channels: ['card'],
      metadata: {
        product_id: PAYSTACK_PRODUCT_ID,
        product_name: PAYSTACK_EXAM_NAME,
        user_id: userId,
        package_id: examPackage.id,
        credits: examPackage.credits,
      },
    },
  })
}

function verifyPaystackTransaction(reference, { secretKey, fetchImpl }) {
  return requestPaystack(`/transaction/verify/${encodeURIComponent(reference)}`, {
    secretKey,
    fetchImpl,
  })
}

function verifiedTransactionMatches(data, payment) {
  const metadata = typeof data?.metadata === 'string'
    ? (() => {
      try {
        return JSON.parse(data.metadata)
      } catch {
        return null
      }
    })()
    : data?.metadata

  return data?.status === 'success' &&
    Number.isSafeInteger(Number(data.id)) &&
    Number(data.id) > 0 &&
    data.reference === payment.reference &&
    payment.product_id === PAYSTACK_PRODUCT_ID &&
    Number(data.amount) === Number(payment.amount_minor) &&
    data.currency === payment.currency &&
    payment.currency === PAYSTACK_CURRENCY &&
    String(data.customer?.email || '').trim().toLowerCase() === String(payment.email || '').trim().toLowerCase() &&
    metadata?.product_id === PAYSTACK_PRODUCT_ID &&
    metadata?.user_id === payment.user_id &&
    (payment.package_id === 'legacy-single'
      ? !metadata?.package_id
      : metadata?.package_id === payment.package_id)
}

function verifyPaystackWebhookSignature(rawBody, signature, webhookSecret) {
  if (!Buffer.isBuffer(rawBody) || typeof signature !== 'string' || !/^[a-f\d]{128}$/i.test(signature) || !webhookSecret) {
    return false
  }

  const expected = createHmac('sha512', webhookSecret).update(rawBody).digest()
  const received = Buffer.from(signature, 'hex')
  return received.length === expected.length && timingSafeEqual(received, expected)
}

module.exports = {
  PAYSTACK_PRODUCT_ID,
  PAYSTACK_EXAM_NAME,
  PAYSTACK_CURRENCY,
  EXAM_PACKAGES,
  getExamPackage,
  initializePaystackTransaction,
  verifyPaystackTransaction,
  verifiedTransactionMatches,
  verifyPaystackWebhookSignature,
}
