const assert = require('node:assert/strict');
const test = require('node:test');

const {
  canonicalKey,
  fingerprintValue,
  safeUrl,
} = require('./careersSync');

test('Career source helpers validate URLs and create stable provenance keys', () => {
  assert.equal(canonicalKey('Example Health', 'https://www.example-health.com/careers'), 'domain:example-health.com');
  assert.equal(canonicalKey('Example Health'), 'name:example-health');
  assert.equal(safeUrl('https://example.com/jobs/123'), 'https://example.com/jobs/123');
  assert.equal(safeUrl('javascript:alert(1)'), null);
});

test('Career vacancy fingerprints are stable and source-specific', () => {
  const first = fingerprintValue('greenhouse|nurse|london|https://example.com/job/1');
  const second = fingerprintValue('greenhouse|nurse|london|https://example.com/job/1');
  const different = fingerprintValue('lever|nurse|london|https://example.com/job/1');

  assert.equal(first, second);
  assert.notEqual(first, different);
  assert.match(first, /^[a-f0-9]{64}$/);
});
