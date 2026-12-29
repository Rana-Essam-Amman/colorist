import evidenceRegistry from "../../../data/elgon/evidence/initial-registry.json" with { type: "json" };
import { areEvidenceArtifactReviewEventsValid } from "./evidence-artifact-review-validation.js";
import type { EvidenceArtifactReviewEvent } from "./evidence-artifact-review-types.js";
export type { EvidenceArtifactFieldStatus, EvidenceArtifactReviewEvent } from "./evidence-artifact-review-types.js";

type SeedRegistry = typeof evidenceRegistry;
type SeedClaim = SeedRegistry["claims"][number];
type SeedSource = SeedRegistry["sources"][number];
type SeedConflict = SeedRegistry["conflicts"][number];
export type EvidenceConflict = SeedConflict;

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

export type EvidenceClaim = Omit<SeedClaim, "reportAssertions" | "verification" | "scope"> & {
  scope: Omit<SeedClaim["scope"], "market"> & { market: string | null };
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
  const validRevisionStatuses: readonly string[] = ["identified", "unknown", "superseded", "conflicting"];
  const validClaimStatuses: readonly string[] = ["research_candidate", "source_verified", "professional_reviewed",
    "manufacturer_confirmed", "rejected", "superseded"];
  return registry.sources.every((source) =>
    validArtifactDigest(source.artifactSha256) &&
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
  ) && areEvidenceArtifactReviewEventsValid(
    registry.artifactReviewEvents,
    registry.sources,
    registry.conflicts
  );
}
