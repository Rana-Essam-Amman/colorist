import evidenceRegistry from "../../../data/elgon/evidence/initial-registry.json" with { type: "json" };

type EvidenceRegistry = typeof evidenceRegistry;
type EvidenceClaim = EvidenceRegistry["claims"][number];
type EvidenceSource = EvidenceRegistry["sources"][number];
type EvidenceReview = EvidenceRegistry["reviewRecords"][number];

export type EvidenceResolutionStatus =
  | "NOT_FOUND"
  | "INVALID_REGISTRY"
  | "REJECTED"
  | "CONFLICT"
  | "NOT_APPLICABLE"
  | "EVIDENCE_INCOMPLETE"
  | "MANUFACTURER_CONFIRMATION_REQUIRED"
  | "PROFESSIONAL_REVIEW_REQUIRED"
  | "VERIFIED_FOR_SCOPE";

export interface EvidenceResolutionContext {
  market: string;
  productLine: string;
  asOfDate: string;
}

export interface EvidenceResolution {
  registryVersion: string;
  claimId: string;
  status: EvidenceResolutionStatus;
  reasonCodes: string[];
  supportingSourceIds: string[];
  conflictIds: string[];
  formulaGenerationAllowed: false;
  chemicalExecutionAllowed: false;
}

function uniqueIds(values: readonly string[]): boolean {
  return new Set(values).size === values.length;
}

function validDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(Date.parse(`${value}T00:00:00.000Z`));
}

function validateRegistry(registry: EvidenceRegistry): boolean {
  const sourceIds = registry.sources.map((source) => source.sourceId);
  const claimIds = registry.claims.map((claim) => claim.claimId);
  const conflictIds = registry.conflicts.map((conflict) => conflict.conflictId);
  const reviewIds = registry.reviewRecords.map((review) => review.reviewRecordId);
  if (!uniqueIds(sourceIds) || !uniqueIds(claimIds) ||
      !uniqueIds(conflictIds) || !uniqueIds(reviewIds)) return false;

  const sources = new Set(sourceIds);
  const claims = new Set(claimIds);
  const reviews = new Set(reviewIds);
  return registry.claims.every((claim) =>
    claim.executionStatus === "not_executable" &&
    claim.supportingSourceIds.length > 0 &&
    claim.supportingSourceIds.every((id) => sources.has(id)) &&
    claim.sourceLocators.length > 0 &&
    claim.sourceLocators.every((locator) => sources.has(locator.sourceId)) &&
    claim.verification.reviewRecordIds.every((id) => reviews.has(id))
  ) && registry.conflicts.every((conflict) =>
    conflict.claimIds.length >= 2 &&
    conflict.claimIds.every((id) => claims.has(id)) &&
    conflict.resolutionSourceIds.every((id) => sources.has(id))
  ) && registry.reviewRecords.every((review) =>
    review.sourceIds.every((id) => sources.has(id))
  );
}

function hasApprovedReview(
  reviews: readonly EvidenceReview[],
  claim: EvidenceClaim,
  kind: EvidenceReview["reviewKind"],
  role: EvidenceReview["reviewerRole"],
  asOfDate: string
): boolean {
  return claim.verification.reviewRecordIds.some((reviewId) => {
    const review = reviews.find((item) => item.reviewRecordId === reviewId);
    return review !== undefined &&
      review.reviewKind === kind &&
      review.reviewerRole === role &&
      review.decision === "approved" &&
      validDate(review.reviewedAt.slice(0, 10)) &&
      review.reviewedAt.slice(0, 10) <= asOfDate &&
      claim.supportingSourceIds.every((sourceId) => review.sourceIds.includes(sourceId));
  });
}

function result(
  claimId: string,
  status: EvidenceResolutionStatus,
  reasonCodes: string[],
  supportingSourceIds: string[] = [],
  conflictIds: string[] = []
): EvidenceResolution {
  return {
    registryVersion: evidenceRegistry.registryVersion,
    claimId,
    status,
    reasonCodes,
    supportingSourceIds,
    conflictIds,
    formulaGenerationAllowed: false,
    chemicalExecutionAllowed: false
  };
}

export function resolveEvidenceClaim(
  claimId: string,
  context: EvidenceResolutionContext,
  registry: EvidenceRegistry = evidenceRegistry
): EvidenceResolution {
  if (!validDate(context.asOfDate) || !context.market.trim() || !context.productLine.trim() ||
      !validateRegistry(registry)) {
    return result(claimId, "INVALID_REGISTRY", ["invalid_context_or_registry"]);
  }

  const claim = registry.claims.find((item) => item.claimId === claimId);
  if (!claim) return result(claimId, "NOT_FOUND", ["claim_not_registered"]);

  if (claim.verification.claimStatus === "rejected" ||
      claim.verification.claimStatus === "superseded") {
    return result(claimId, "REJECTED", ["claim_rejected_or_superseded"], claim.supportingSourceIds);
  }

  const openConflicts = registry.conflicts.filter((conflict) =>
    conflict.claimIds.includes(claimId) &&
    (conflict.status === "open" || conflict.status === "unresolved")
  );
  if (openConflicts.length > 0) {
    return result(claimId, "CONFLICT", ["unresolved_source_conflict"],
      claim.supportingSourceIds, openConflicts.map((conflict) => conflict.conflictId));
  }

  if (claim.scope.productLine !== context.productLine || claim.scope.market !== context.market) {
    return result(claimId, "NOT_APPLICABLE", ["claim_scope_mismatch"], claim.supportingSourceIds);
  }

  const sources = claim.supportingSourceIds.map((sourceId) =>
    registry.sources.find((source) => source.sourceId === sourceId)
  );
  if (sources.some((source) => source === undefined)) {
    return result(claimId, "EVIDENCE_INCOMPLETE", ["supporting_source_missing"]);
  }
  const resolvedSources = sources as EvidenceSource[];
  if (resolvedSources.some((source) =>
    source.productLine !== null && source.productLine !== context.productLine ||
    !source.marketApplicability.includes(context.market)
  )) {
    return result(claimId, "NOT_APPLICABLE", ["source_scope_mismatch"], claim.supportingSourceIds);
  }

  const hasManufacturerSource = resolvedSources.some((source) =>
    source.authorityClass === "manufacturer_primary" &&
    (source.sourceType === "manufacturer_document" ||
      source.sourceType === "manufacturer_product_page") &&
    source.verificationStatus !== "unverified"
  );
  if (!hasManufacturerSource ||
      claim.verification.authorityStatus !== "manufacturer_primary" ||
      claim.verification.freshnessStatus !== "current_revision" ||
      claim.verification.marketStatus !== "applicable" ||
      claim.verification.exactnessStatus !== "exact_text_match" ||
      claim.verification.claimStatus !== "manufacturer_confirmed" ||
      resolvedSources.some((source) =>
        source.revisionStatus !== "identified" || !source.revisionLabel?.trim()
      )) {
    return result(claimId, "MANUFACTURER_CONFIRMATION_REQUIRED",
      ["manufacturer_source_or_current_revision_not_confirmed"], claim.supportingSourceIds);
  }

  if (claim.verification.professionalStatus !== "reviewed" ||
      !hasApprovedReview(registry.reviewRecords, claim, "professional_review", "qualified_colorist", context.asOfDate)) {
    return result(claimId, "PROFESSIONAL_REVIEW_REQUIRED",
      ["approved_professional_review_missing"], claim.supportingSourceIds);
  }

  if (!hasApprovedReview(registry.reviewRecords, claim, "manufacturer_confirmation",
    "manufacturer_representative", context.asOfDate)) {
    return result(claimId, "MANUFACTURER_CONFIRMATION_REQUIRED",
      ["traceable_manufacturer_confirmation_missing"], claim.supportingSourceIds);
  }

  return result(claimId, "VERIFIED_FOR_SCOPE", ["all_evidence_gates_satisfied"],
    claim.supportingSourceIds);
}
