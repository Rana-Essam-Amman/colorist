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
  const reportIds = registry.reports.map((report) => report.reportId);
  if (!uniqueIds(sourceIds) || !uniqueIds(claimIds) ||
      !uniqueIds(conflictIds) || !uniqueIds(reviewIds) || !uniqueIds(reportIds)) return false;

  const sources = new Set(sourceIds);
  const claims = new Set(claimIds);
  const reviews = new Set(reviewIds);
  const reports = new Set(reportIds);
  return registry.sources.every((source) =>
    source.marketApplicability.length > 0 &&
    uniqueIds(source.marketApplicability) &&
    source.supersedesSourceIds.every((id) => sources.has(id)) &&
    ["manufacturer_document", "manufacturer_product_page", "regulatory_primary",
      "official_education", "official_distributor", "retailer", "peer_reviewed_science",
      "professional_secondary", "ai_report", "other"].includes(source.sourceType) &&
    ["unverified", "artifact_verified", "content_verified", "independently_reviewed"]
      .includes(source.verificationStatus) &&
    ["identified", "unknown", "superseded", "conflicting"].includes(source.revisionStatus) &&
    ["manufacturer_primary", "regulatory_primary", "official_education", "official_distributor",
      "retailer", "peer_reviewed_science", "professional_secondary", "model_synthesis", "unknown"]
      .includes(source.authorityClass)
  ) && registry.claims.every((claim) =>
    claim.scope.brand === "Elgon" &&
    claim.executionStatus === "not_executable" &&
    claim.supportingSourceIds.length > 0 &&
    claim.supportingSourceIds.every((id) => sources.has(id)) &&
    claim.contradictingSourceIds.every((id) => sources.has(id)) &&
    claim.reportAssertions.every((item) => reports.has(item.reportId)) &&
    claim.sourceLocators.length > 0 &&
    claim.sourceLocators.every((locator) => sources.has(locator.sourceId)) &&
    claim.verification.reviewRecordIds.every((id) => reviews.has(id)) &&
    ["research_candidate", "source_verified", "professional_reviewed",
      "manufacturer_confirmed", "rejected", "superseded"].includes(claim.verification.claimStatus)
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
    ["professional_review", "manufacturer_confirmation", "regulatory_review"].includes(review.reviewKind) &&
    ["qualified_colorist", "manufacturer_representative", "regulatory_reviewer", "other"]
      .includes(review.reviewerRole) &&
    ["approved", "rejected", "needs_more_evidence"].includes(review.decision)
  );
}
