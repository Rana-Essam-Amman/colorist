import evidenceRegistry from "../../../data/elgon/evidence/initial-registry.json" with { type: "json" };

export type EvidenceRegistry = typeof evidenceRegistry;
export type EvidenceClaim = EvidenceRegistry["claims"][number];
export type EvidenceSource = EvidenceRegistry["sources"][number];
export type EvidenceReview = EvidenceRegistry["reviewRecords"][number];

function uniqueIds(values: readonly string[]): boolean {
  return new Set(values).size === values.length;
}

export function isTrustedEvidenceRegistry(registry: EvidenceRegistry): boolean {
  const sourceIds = registry.sources.map((source) => source.sourceId);
  const claimIds = registry.claims.map((claim) => claim.claimId);
  const conflictIds = registry.conflicts.map((conflict) => conflict.conflictId);
  const reviewIds = registry.reviewRecords.map((review) => review.reviewRecordId);
  if (!uniqueIds(sourceIds) || !uniqueIds(claimIds) ||
      !uniqueIds(conflictIds) || !uniqueIds(reviewIds)) return false;

  const sources = new Set(sourceIds);
  const claims = new Set(claimIds);
  const reviews = new Set(reviewIds);
  return registry.sources.every((source) =>
    source.marketApplicability.length > 0 &&
    uniqueIds(source.marketApplicability) &&
    ["identified", "unknown", "superseded", "conflicting"].includes(source.revisionStatus) &&
    ["manufacturer_primary", "regulatory_primary", "official_education", "official_distributor",
      "retailer", "peer_reviewed_science", "professional_secondary", "model_synthesis", "unknown"]
      .includes(source.authorityClass)
  ) && registry.claims.every((claim) =>
    claim.scope.brand === "Elgon" &&
    claim.executionStatus === "not_executable" &&
    claim.supportingSourceIds.length > 0 &&
    claim.supportingSourceIds.every((id) => sources.has(id)) &&
    claim.sourceLocators.length > 0 &&
    claim.sourceLocators.every((locator) => sources.has(locator.sourceId)) &&
    claim.verification.reviewRecordIds.every((id) => reviews.has(id))
  ) && registry.conflicts.every((conflict) =>
    conflict.claimIds.length >= 2 &&
    conflict.claimIds.every((id) => claims.has(id)) &&
    conflict.resolutionSourceIds.every((id) => sources.has(id)) &&
    conflict.resolutionPolicy === "no_averaging_no_majority_vote_no_formula_execution" &&
    ["open", "resolved_by_primary_source", "resolved_by_revision", "unresolved",
      "closed_not_applicable"].includes(conflict.status)
  ) && registry.reviewRecords.every((review) =>
    review.sourceIds.length > 0 &&
    review.sourceIds.every((id) => sources.has(id)) &&
    ["approved", "rejected", "needs_more_evidence"].includes(review.decision)
  );
}
