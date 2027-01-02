import assert from 'node:assert/strict'
import test from 'node:test'
import { getEcosystemRoute } from './ecosystem.js'

test('recognizes the Education dashboard and rejects removed division paths', () => {
  assert.equal(getEcosystemRoute('/education/dashboard/').division, 'education')
  assert.equal(getEcosystemRoute('/divisions').notFound, true)
  assert.equal(getEcosystemRoute('/reset-password').path, '/reset-password')
  assert.equal(getEcosystemRoute('/education/admin').notFound, true)
  assert.equal(getEcosystemRoute('/agriculture/dashboard').notFound, true)
  assert.equal(getEcosystemRoute('/recruitment/dashboard').notFound, true)
  assert.equal(getEcosystemRoute('/housing/dashboard').notFound, true)
  assert.equal(getEcosystemRoute('/stores/dashboard').notFound, true)
  assert.equal(getEcosystemRoute('/unknown/dashboard').notFound, true)
})
