const assert = require('node:assert/strict')
const test = require('node:test')
const { getPracticeQuestionQuota } = require('./practiceQuota')

test('allows distinct practice answers up to the 20-question limit', () => {
  assert.deepEqual(getPracticeQuestionQuota(19), {
    limit: 20,
    answeredCount: 19,
    remaining: 1,
    reached: false,
    allowed: true,
    unlimited: false,
  })
  assert.deepEqual(getPracticeQuestionQuota(20), {
    limit: 20,
    answeredCount: 20,
    remaining: 0,
    reached: true,
    allowed: false,
    unlimited: false,
  })
})

test('allows retries of an already-counted question after the limit is reached', () => {
  const quota = getPracticeQuestionQuota(20, true)

  assert.equal(quota.allowed, true)
  assert.equal(quota.answeredCount, 20)
  assert.equal(quota.remaining, 0)
})

test('grants administrators unlimited practice access', () => {
  assert.deepEqual(getPracticeQuestionQuota(25, false, true), {
    limit: null,
    answeredCount: 25,
    remaining: null,
    reached: false,
    allowed: true,
    unlimited: true,
  })
})
