function scoreSupplierBid(rfq, bid, requirements) {
  if (!rfq || !bid || !Array.isArray(requirements)) {
    throw new TypeError('An RFQ, bid, and requirements are required.');
  }
  if (typeof rfq.id !== 'string' || bid.rfq_id !== rfq.id) {
    throw new Error('The bid must belong to the RFQ.');
  }

  const requestedQuantity = Number(rfq.quantity);
  const offeredQuantity = Number(bid.quantity);
  if (!Number.isFinite(requestedQuantity) || requestedQuantity <= 0 ||
      !Number.isFinite(offeredQuantity) || offeredQuantity <= 0 ||
      !rfq.quantity_unit || !bid.quantity_unit) {
    throw new Error('Both quantities and their units must be valid.');
  }

  const failures = [];
  const normalize = (value) => String(value || '').trim().toLowerCase();
  const sameUnit = normalize(rfq.quantity_unit) === normalize(bid.quantity_unit);
  if (!sameUnit || offeredQuantity < requestedQuantity) failures.push('quantity_or_unit');
  if (rfq.grade && normalize(bid.terms?.grade) !== normalize(rfq.grade)) failures.push('grade');
  if (rfq.specifications && Object.keys(rfq.specifications).length > 0) {
    failures.push('unverified_specifications');
  }
  for (const requirement of requirements) {
    if (requirement.mandatory) failures.push(`unverified_requirement:${requirement.id}`);
  }

  const eligible = failures.length === 0;
  const breakdown = {
    commoditySpecification: eligible ? 30 : 0,
    quantityCapacity: sameUnit && offeredQuantity >= requestedQuantity ? 25 : 0,
    qualityEvidence: 0,
    locationDelivery: 0,
    supplierVerification: bid.verification_status === 'verified' ? 10 : 0,
    fulfilmentHistory: 0,
  };
  return {
    eligible,
    score: eligible ? Object.values(breakdown).reduce((sum, value) => sum + value, 0) : 0,
    breakdown,
    hardGateFailures: failures,
  };
}

module.exports = { scoreSupplierBid };
