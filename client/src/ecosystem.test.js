import assert from 'node:assert/strict'
import test from 'node:test'
import { getEcosystemRoute } from './ecosystem.js'

test('recognizes independent division dashboards and rejects unrelated paths', () => {
  for (const division of ['education', 'agriculture', 'recruitment', 'housing', 'stores']) {
    assert.equal(getEcosystemRoute(`/${division}/dashboard/`).division, division)
  }
  assert.equal(getEcosystemRoute('/divisions').path, '/divisions')
  assert.equal(getEcosystemRoute('/reset-password').path, '/reset-password')
  assert.equal(getEcosystemRoute('/education/admin').notFound, true)
  assert.equal(getEcosystemRoute('/unknown/dashboard').notFound, true)
})
