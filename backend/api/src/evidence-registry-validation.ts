import evidenceRegistry from "../../../data/elgon/evidence/initial-registry.json" with { type: "json" };

type SeedRegistry = typeof evidenceRegistry;
type SeedClaim = SeedRegistry["claims"][number];
type SeedSource = SeedRegistry["sources"][number];
type SeedConflict = SeedRegistry["conflicts"][number];

export interface EvidenceReview {
  reviewRecordId: string;
  reviewKind: "professional_review" | "manufacturer_confirmation" | "regulatory_review";
  reviewerRef: string;
  reviewerRole: "qualified_colorist" | "manufacturer_representative" | "regulatory_reviewer" | "other";
  decision: "approved" | "rejected" | "needs_more_evidence";
  reviewedAt: string;
  scope: string;
  sourceIds: string[];
}

export type EvidenceArtifactFieldStatus =
  | "OBSERVED_IN_SOURCE"
  | "TRANSCRIBED"
  | "VISUALLY_CHECKED"
  | "UNKNOWN"
  | "CONFLICTED"
  | "BLOCKED";

export interface EvidenceArtifactReviewEvent {
  reviewEventId: string;
  sourceId: string;
  sourceArtifactSha256: string;
  productLine: string;
  sourceMarket: string;
  targetMarket: string | null;
  revisionLabel: string | null;
  revisionStatus: "identified" | "unknown" | "superseded" | "conflicting";
  locator: {
    page: number;
    region: string;
    recordId: string | null;
    row: string | null;
    column: string | null;
  };
  fieldStates: { field: string; status: EvidenceArtifactFieldStatus }[];
  reviewerRef: string;
  reviewerRole: "transcriber" | "independent_reviewer";
  reviewKind: "transcription" | "independent_verification";
  decision: "confirmed" | "rejected" | "ambiguous";
  reviewedAt: string;
  method: "original_artifact_visual_inspection";
  independentOfReviewEventId: string | null;
  conflictIds: string[];
}

export type EvidenceConflict = SeedConflict;

export interface EvidenceReport {
  reportId: string;
}

export type EvidenceSource = Omit<SeedSource,
  "revisionLabel" | "revisionStatus" | "marketApplicability" | "supersedesSourceIds"> & {
  revisionLabel: string | null;
  revisionStatus: string;
  marketApplicability: string[];
  supersedesSourceIds: string[];
};

export type EvidenceClaim = Omit<SeedClaim, "reportAssertions" | "verification"> & {
  reportAssertions: { reportId: string }[];
  verification: Omit<SeedClaim["verification"], "claimStatus" | "reviewRecordIds"> & {
    claimStatus: string;
    reviewRecordIds: string[];
  };
};

export type EvidenceRegistry = Omit<SeedRegistry, "reports" | "sources" | "claims" | "reviewRecords" | "artifactReviewEvents"> & {
  reports: EvidenceReport[];
  sources: EvidenceSource[];
  claims: EvidenceClaim[];
  reviewRecords: EvidenceReview[];
  artifactReviewEvents: EvidenceArtifactReviewEvent[];
};

function uniqueIds(values: readonly string[]): boolean {
  return new Set(values).size === values.length;
}

const sha256Pattern = /^[a-f0-9]{64}$/;

function validArtifactDigest(value: string | null): boolean {
  return value === null || sha256Pattern.test(value);
}

export function isTrustedEvidenceRegistry(registry: EvidenceRegistry): boolean {
  const sourceIds = registry.sources.map((source) => source.sourceId);
  const claimIds = registry.claims.map((claim) => claim.claimId);
  const conflictIds = registry.conflicts.map((conflict) => conflict.conflictId);
  const reviewIds = registry.reviewRecords.map((review) => review.reviewRecordId);
  const reportIds = registry.reports.map((report) => report.reportId);
  const artifactReviewEventIds = registry.artifactReviewEvents.map((event) => event.reviewEventId);
  if (!uniqueIds(sourceIds) || !uniqueIds(claimIds) ||
      !uniqueIds(conflictIds) || !uniqueIds(reviewIds) || !uniqueIds(reportIds) ||
      !uniqueIds(artifactReviewEventIds)) return false;

  const sources = new Set(sourceIds);
  const claims = new Set(claimIds);
  const reviews = new Set(reviewIds);
  const reports = new Set(reportIds);
  const conflictsById = new Map(registry.conflicts.map((conflict) => [conflict.conflictId, conflict]));
  const artifactReviewsById = new Map(registry.artifactReviewEvents.map((event) => [event.reviewEventId, event]));
  const validRevisionStatuses: readonly string[] = ["identified", "unknown", "superseded", "conflicting"];
  const validClaimStatuses: readonly string[] = ["research_candidate", "source_verified", "professional_reviewed",
    "manufacturer_confirmed", "rejected", "superseded"];
  return registry.sources.every((source) =>
    validArtifactDigest(source.artifactSha256) &&
    source.marketApplicability.length > 0 &&
    uniqueIds(source.marketApplicability) &&
    source.marketApplicability.every((market) => /^[A-Z0-9-]{2,8}$/.test(market)) &&
    uniqueIds(source.supersedesSourceIds) &&
    source.supersedesSourceIds.every((id) => sources.has(id)) &&
    ["manufacturer_document", "manufacturer_product_page", "regulatory_primary",
      "official_education", "official_distributor", "retailer", "peer_reviewed_science",
      "professional_secondary", "ai_report", "other"].includes(source.sourceType) &&
    ["unverified", "artifact_verified", "content_verified", "independently_reviewed"]
      .includes(source.verificationStatus) &&
    validRevisionStatuses.includes(source.revisionStatus) &&
    ["manufacturer_primary", "regulatory_primary", "official_education", "official_distributor",
      "retailer", "peer_reviewed_science", "professional_secondary", "model_synthesis", "unknown"]
      .includes(source.authorityClass)
  ) && registry.claims.every((claim) =>
    claim.scope.brand === "Elgon" &&
    claim.executionStatus === "not_executable" &&
    claim.supportingSourceIds.length > 0 &&
    uniqueIds(claim.supportingSourceIds) &&
    claim.supportingSourceIds.every((id) => sources.has(id)) &&
    uniqueIds(claim.contradictingSourceIds) &&
    claim.contradictingSourceIds.every((id) => sources.has(id)) &&
    claim.reportAssertions.every((item) => reports.has(item.reportId)) &&
    claim.sourceLocators.length > 0 &&
    claim.sourceLocators.every((locator) => sources.has(locator.sourceId)) &&
    claim.supportingSourceIds.every((id) => claim.sourceLocators.some((locator) => locator.sourceId === id)) &&
    uniqueIds(claim.verification.reviewRecordIds) &&
    claim.verification.reviewRecordIds.every((id) => reviews.has(id)) &&
    validClaimStatuses.includes(claim.verification.claimStatus)
  ) && registry.conflicts.every((conflict) =>
    conflict.claimIds.length >= 2 &&
    uniqueIds(conflict.claimIds) &&
    conflict.claimIds.every((id) => claims.has(id)) &&
    uniqueIds(conflict.resolutionSourceIds) &&
    conflict.resolutionSourceIds.every((id) => sources.has(id)) &&
    conflict.resolutionPolicy === "no_averaging_no_majority_vote_no_formula_execution" &&
    ["open", "resolved_by_primary_source", "resolved_by_revision", "unresolved",
      "closed_not_applicable"].includes(conflict.status)
  ) && registry.reviewRecords.every((review) =>
    review.reviewerRef.trim().length > 0 &&
    review.sourceIds.length > 0 &&
    uniqueIds(review.sourceIds) &&
    review.sourceIds.every((id) => sources.has(id)) &&
    ["professional_review", "manufacturer_confirmation", "regulatory_review"].includes(review.reviewKind) &&
    ["qualified_colorist", "manufacturer_representative", "regulatory_reviewer", "other"]
      .includes(review.reviewerRole) &&
    ["approved", "rejected", "needs_more_evidence"].includes(review.decision)
  ) && registry.artifactReviewEvents.every((event) => {
    const source = registry.sources.find((item) => item.sourceId === event.sourceId);
    if (!source || !source.artifactSha256 ||
        !sha256Pattern.test(event.sourceArtifactSha256) ||
        source.artifactSha256 !== event.sourceArtifactSha256 ||
        source.productLine !== event.productLine ||
        !source.marketApplicability.includes(event.sourceMarket) ||
        source.revisionLabel !== event.revisionLabel ||
        source.revisionStatus !== event.revisionStatus ||
        (event.targetMarket !== null && !/^[A-Z0-9-]{2,8}$/.test(event.targetMarket)) ||
        !/^AREV-[A-Z0-9-]+$/.test(event.reviewEventId) ||
        !["transcription", "independent_verification"].includes(event.reviewKind) ||
        !["transcriber", "independent_reviewer"].includes(event.reviewerRole) ||
        !["confirmed", "rejected", "ambiguous"].includes(event.decision) ||
        !Number.isInteger(event.locator.page) || event.locator.page < 1 ||
        event.locator.region.trim().length === 0 ||
        event.reviewerRef.trim().length === 0 ||
        !Number.isFinite(Date.parse(event.reviewedAt)) ||
        new Date(Date.parse(event.reviewedAt)).toISOString() !== event.reviewedAt ||
        event.method !== "original_artifact_visual_inspection" ||
        event.fieldStates.length === 0 ||
        !uniqueIds(event.fieldStates.map((fieldState) => fieldState.field)) ||
        event.fieldStates.some((fieldState) =>
          fieldState.field.trim().length === 0 ||
          !["OBSERVED_IN_SOURCE", "TRANSCRIBED", "VISUALLY_CHECKED",
            "UNKNOWN", "CONFLICTED", "BLOCKED"].includes(fieldState.status)
        ) ||
        !uniqueIds(event.conflictIds) ||
        event.conflictIds.some((id) => !conflictsById.has(id))) return false;

    if (event.reviewKind === "transcription") {
      return event.reviewerRole === "transcriber" &&
        event.independentOfReviewEventId === null;
    }
    if (event.reviewerRole !== "independent_reviewer" ||
        !event.independentOfReviewEventId) return false;

    const original = artifactReviewsById.get(event.independentOfReviewEventId);
    if (!original || original.reviewKind !== "transcription" ||
        original.reviewerRole !== "transcriber" ||
        original.reviewerRef === event.reviewerRef ||
        Date.parse(event.reviewedAt) < Date.parse(original.reviewedAt)) return false;

    const sameFields = (left: EvidenceArtifactReviewEvent, right: EvidenceArtifactReviewEvent) =>
      left.fieldStates.map((item) => item.field).sort().join("|") ===
      right.fieldStates.map((item) => item.field).sort().join("|");
    const sameLocator = JSON.stringify(original.locator) === JSON.stringify(event.locator);
    return original.sourceId === event.sourceId &&
      original.sourceArtifactSha256 === event.sourceArtifactSha256 &&
      original.productLine === event.productLine &&
      original.sourceMarket === event.sourceMarket &&
      original.targetMarket === event.targetMarket &&
      original.revisionLabel === event.revisionLabel &&
      original.revisionStatus === event.revisionStatus &&
      sameLocator && sameFields(original, event);
  });
}
