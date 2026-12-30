const assert = require('node:assert/strict');
const test = require('node:test');
const { scoreSupplierBid } = require('./agricultureMatching');

const rfq = {
  id: 'rfq-1',
  quantity: '100',
  quantity_unit: 'kg',
  grade: 'A',
  specifications: {},
};
const bid = {
  rfq_id: 'rfq-1',
  quantity: '100',
  quantity_unit: 'kg',
  terms: { grade: 'A' },
  verification_status: 'verified',
};

test('scores only evidence actually available for an eligible bid', () => {
  const result = scoreSupplierBid(rfq, bid, []);
  assert.equal(result.eligible, true);
  assert.equal(result.score, 65);
  assert.equal(result.breakdown.qualityEvidence, 0);
  assert.equal(result.breakdown.locationDelivery, 0);
  assert.equal(result.breakdown.fulfilmentHistory, 0);
});

test('fails closed for insufficient quantity, mismatched units and grade', () => {
  const result = scoreSupplierBid(rfq, { ...bid, quantity: '90', quantity_unit: 'ton', terms: {} }, []);
  assert.equal(result.eligible, false);
  assert.equal(result.score, 0);
  assert.deepEqual(result.hardGateFailures, ['quantity_or_unit', 'grade']);
});

test('does not treat unverified specifications or mandatory certificates as satisfied', () => {
  const result = scoreSupplierBid(
    { ...rfq, specifications: { moisture: 'under 8%' } },
    bid,
    [{ id: 'certificate-1', mandatory: true }, { id: 'optional', mandatory: false }],
  );
  assert.equal(result.eligible, false);
  assert.deepEqual(result.hardGateFailures, [
    'unverified_specifications',
    'unverified_requirement:certificate-1',
  ]);
});

test('rejects invalid quantities and bids for another RFQ', () => {
  assert.throws(() => scoreSupplierBid(rfq, { ...bid, quantity: null }, []), /quantities/);
  assert.throws(() => scoreSupplierBid(rfq, { ...bid, rfq_id: 'other' }, []), /belong/);
});
