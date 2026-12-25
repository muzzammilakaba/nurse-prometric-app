const assert = require('node:assert/strict')
const { createHmac } = require('node:crypto')
const test = require('node:test')
const {
  PAYSTACK_CURRENCY,
  PAYSTACK_PRODUCT_ID,
  EXAM_PACKAGES,
  getExamPackage,
  initializePaystackTransaction,
  verifiedTransactionMatches,
  verifyPaystackTransaction,
  verifyPaystackWebhookSignature,
} = require('./paystack')

test('exposes the four exact USD examination credit packages', () => {
  assert.deepEqual(EXAM_PACKAGES.map(({ id, credits, amountMinor, effectivePriceMinor, savingsMinor, recommended }) => ({
    id,
    credits,
    amountMinor,
    effectivePriceMinor,
    savingsMinor,
    recommended,
  })), [
    { id: 'single-test', credits: 1, amountMinor: 999, effectivePriceMinor: 999, savingsMinor: 0, recommended: false },
    { id: 'three-tests', credits: 3, amountMinor: 2499, effectivePriceMinor: 833, savingsMinor: 500, recommended: false },
    { id: 'five-tests', credits: 5, amountMinor: 3499, effectivePriceMinor: 700, savingsMinor: 1500, recommended: true },
    { id: 'ten-tests', credits: 10, amountMinor: 5999, effectivePriceMinor: 600, savingsMinor: 3991, recommended: false },
  ])
})

test('initializes a server-priced USD card transaction without accepting client pricing', async () => {
  const requests = []
  const fetchImpl = async (url, options) => {
    requests.push({ url, options, body: JSON.parse(options.body) })
    return {
      ok: true,
      json: async () => ({ status: true, data: { authorization_url: 'https://checkout.paystack.com/example' } }),
    }
  }

  for (const [index, examPackage] of EXAM_PACKAGES.entries()) {
    await initializePaystackTransaction({
      email: 'candidate@example.com',
      reference: `NIGRUM-test-reference-${index}`,
      callbackUrl: 'https://nigrum.example/?payment=return',
      userId: 'candidate-id',
      packageId: examPackage.id,
      secretKey: 'sk_test_example',
      fetchImpl,
    })
  }

  assert.equal(requests.length, EXAM_PACKAGES.length)
  for (const [index, examPackage] of EXAM_PACKAGES.entries()) {
    const request = requests[index]
    assert.equal(request.url, 'https://api.paystack.co/transaction/initialize')
    assert.equal(request.options.headers.Authorization, 'Bearer sk_test_example')
    assert.equal(request.body.amount, examPackage.amountMinor)
    assert.equal(request.body.currency, PAYSTACK_CURRENCY)
    assert.deepEqual(request.body.channels, ['card'])
    assert.equal(request.body.metadata.product_id, PAYSTACK_PRODUCT_ID)
    assert.equal(request.body.metadata.user_id, 'candidate-id')
    assert.equal(request.body.metadata.package_id, examPackage.id)
    assert.equal(request.body.metadata.credits, examPackage.credits)
  }

  assert.throws(() => initializePaystackTransaction({
    email: 'candidate@example.com',
    reference: 'NIGRUM-invalid-reference',
    callbackUrl: 'https://nigrum.example/?payment=return',
    userId: 'candidate-id',
    packageId: 'not-a-package',
    secretKey: 'sk_test_example',
    fetchImpl,
  }), /valid examination credit package/)
  assert.equal(getExamPackage('five-tests').amountMinor, 3499)
})

test('verifies a transaction using the encoded reference and server secret', async () => {
  let request
  const transaction = { status: 'success', reference: 'NIGRUM-ref with space' }
  const result = await verifyPaystackTransaction(transaction.reference, {
    secretKey: 'sk_test_example',
    fetchImpl: async (url, options) => {
      request = { url, options }
      return { ok: true, json: async () => ({ status: true, data: transaction }) }
    },
  })

  assert.equal(request.url, 'https://api.paystack.co/transaction/verify/NIGRUM-ref%20with%20space')
  assert.equal(request.options.headers.Authorization, 'Bearer sk_test_example')
  assert.deepEqual(result, transaction)
})

test('validates reference, success status, amount, currency, email, and product ownership', () => {
  const payment = {
    reference: 'NIGRUM-test-reference',
    user_id: 'candidate-id',
    email: 'candidate@example.com',
    product_id: PAYSTACK_PRODUCT_ID,
    package_id: 'five-tests',
    amount_minor: 3499,
    currency: PAYSTACK_CURRENCY,
  }
  const transaction = {
    id: 123456,
    status: 'success',
    reference: payment.reference,
    amount: 3499,
    currency: PAYSTACK_CURRENCY,
    customer: { email: payment.email },
    metadata: { product_id: PAYSTACK_PRODUCT_ID, user_id: payment.user_id, package_id: payment.package_id },
  }

  assert.equal(verifiedTransactionMatches(transaction, payment), true)
  assert.equal(verifiedTransactionMatches({ ...transaction, amount: 150000 }, payment), false)
  assert.equal(verifiedTransactionMatches({ ...transaction, currency: 'NGN' }, payment), false)
  assert.equal(verifiedTransactionMatches({ ...transaction, status: 'pending' }, payment), false)
  assert.equal(verifiedTransactionMatches({ ...transaction, reference: 'other' }, payment), false)
  assert.equal(verifiedTransactionMatches(transaction, { ...payment, product_id: 'other' }), false)
  assert.equal(verifiedTransactionMatches(transaction, { ...payment, amount_minor: 150000 }), false)
  assert.equal(verifiedTransactionMatches({ ...transaction, id: undefined }, payment), false)
  assert.equal(verifiedTransactionMatches({
    ...transaction,
    amount: 1500,
    metadata: { product_id: PAYSTACK_PRODUCT_ID, user_id: payment.user_id },
  }, {
    ...payment,
    package_id: 'legacy-single',
    amount_minor: 1500,
  }), true)
})

test('verifies Paystack webhook signatures against the original request bytes', () => {
  const secret = 'sk_test_webhook_secret'
  const rawBody = Buffer.from('{"event":"charge.success","data":{"reference":"NIGRUM-1"}}')
  const signature = createHmac('sha512', secret).update(rawBody).digest('hex')

  assert.equal(verifyPaystackWebhookSignature(rawBody, signature, secret), true)
  assert.equal(verifyPaystackWebhookSignature(rawBody, `${signature.slice(0, -1)}0`, secret), false)
  assert.equal(verifyPaystackWebhookSignature(rawBody.toString(), signature, secret), false)
})
