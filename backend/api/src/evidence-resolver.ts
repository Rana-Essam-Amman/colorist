import evidenceRegistry from "../../../data/elgon/evidence/initial-registry.json" with { type: "json" };
import { findApprovedEvidenceReview } from "./evidence-review-validation.js";
import {
  isTrustedEvidenceRegistry,
  type EvidenceClaim,
  type EvidenceRegistry,
  type EvidenceReview,
  type EvidenceSource
} from "./evidence-registry-validation.js";

export type EvidenceResolutionStatus =
  | "NOT_FOUND"
  | "INVALID_REGISTRY"
  | "REJECTED"
  | "CONFLICT"
  | "NOT_APPLICABLE"
  | "EVIDENCE_INCOMPLETE"
  | "MANUFACTURER_CONFIRMATION_REQUIRED"
  | "PROFESSIONAL_REVIEW_REQUIRED"
  | "REVIEWER_IDENTITY_UNVERIFIED"
  | "VERIFIED_FOR_SCOPE";

export interface EvidenceResolutionContext {
  market: string;
  productLine: string;
  asOfDateTime: string;
}

export interface EvidenceResolverDependencies {
  verifyReviewerCredential(
    review: EvidenceReview,
    claim: EvidenceClaim,
    context: EvidenceResolutionContext
  ): Promise<boolean>;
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

function validTimestamp(value: string): boolean {
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString() === value;
}

function result(
  registryVersion: string,
  claimId: string,
  status: EvidenceResolutionStatus,
  reasonCodes: string[],
  supportingSourceIds: string[] = [],
  conflictIds: string[] = []
): EvidenceResolution {
  return {
    registryVersion,
    claimId,
    status,
    reasonCodes,
    supportingSourceIds,
    conflictIds,
    formulaGenerationAllowed: false,
    chemicalExecutionAllowed: false
  };
}

export async function resolveEvidenceClaim(
  claimId: string,
  context: EvidenceResolutionContext,
  dependencies: EvidenceResolverDependencies,
  registry: EvidenceRegistry = evidenceRegistry
): Promise<EvidenceResolution> {
  if (!validTimestamp(context.asOfDateTime) || !context.market.trim() ||
      !context.productLine.trim() || !isTrustedEvidenceRegistry(registry)) {
    return result(registry.registryVersion, claimId, "INVALID_REGISTRY", ["invalid_context_or_registry"]);
  }

  const claim = registry.claims.find((item) => item.claimId === claimId);
  if (!claim) return result(registry.registryVersion, claimId, "NOT_FOUND", ["claim_not_registered"]);

  if (claim.verification.claimStatus === "rejected" ||
      claim.verification.claimStatus === "superseded") {
    return result(registry.registryVersion, claimId, "REJECTED", ["claim_rejected_or_superseded"], claim.supportingSourceIds);
  }

  const openConflicts = registry.conflicts.filter((conflict) =>
    conflict.claimIds.includes(claimId) &&
    (conflict.status === "open" || conflict.status === "unresolved")
  );
  if (openConflicts.length > 0 || claim.contradictingSourceIds.length > 0) {
    return result(registry.registryVersion, claimId, "CONFLICT", ["unresolved_source_conflict"],
      claim.supportingSourceIds, openConflicts.map((conflict) => conflict.conflictId));
  }

  if (claim.scope.productLine !== context.productLine || claim.scope.market !== context.market) {
    return result(registry.registryVersion, claimId, "NOT_APPLICABLE", ["claim_scope_mismatch"], claim.supportingSourceIds);
  }

  const sources: EvidenceSource[] = [];
  for (const sourceId of claim.supportingSourceIds) {
    const source = registry.sources.find((item) => item.sourceId === sourceId);
    if (!source) return result(registry.registryVersion, claimId, "EVIDENCE_INCOMPLETE", ["supporting_source_missing"]);
    sources.push(source);
  }
  if (sources.some((source) =>
    (source.productLine !== null && source.productLine !== context.productLine) ||
    !source.marketApplicability.includes(context.market)
  )) {
    return result(registry.registryVersion, claimId, "NOT_APPLICABLE", ["source_scope_mismatch"], claim.supportingSourceIds);
  }

  const hasManufacturerSource = sources.some((source) =>
    source.authorityClass === "manufacturer_primary" &&
    (source.sourceType === "manufacturer_document" ||
      source.sourceType === "manufacturer_product_page") &&
    (source.verificationStatus === "content_verified" ||
      source.verificationStatus === "independently_reviewed")
  );
  if (!hasManufacturerSource ||
      claim.verification.authorityStatus !== "manufacturer_primary" ||
      claim.verification.freshnessStatus !== "current_revision" ||
      claim.verification.marketStatus !== "applicable" ||
      claim.verification.exactnessStatus !== "exact_text_match" ||
      claim.verification.claimStatus !== "manufacturer_confirmed" ||
      sources.some((source) =>
        source.revisionStatus !== "identified" || !source.revisionLabel?.trim()
      )) {
    return result(registry.registryVersion, claimId, "MANUFACTURER_CONFIRMATION_REQUIRED",
      ["manufacturer_source_or_current_revision_not_confirmed"], claim.supportingSourceIds);
  }

  const professionalReview = findApprovedEvidenceReview(
    registry.reviewRecords, claim, "professional_review", "qualified_colorist", context.asOfDateTime
  );
  if (claim.verification.professionalStatus !== "reviewed" || !professionalReview) {
    return result(registry.registryVersion, claimId, "PROFESSIONAL_REVIEW_REQUIRED",
      ["approved_professional_review_missing"], claim.supportingSourceIds);
  }

  const manufacturerReview = findApprovedEvidenceReview(
    registry.reviewRecords, claim, "manufacturer_confirmation", "manufacturer_representative", context.asOfDateTime
  );
  if (!manufacturerReview) {
    return result(registry.registryVersion, claimId, "MANUFACTURER_CONFIRMATION_REQUIRED",
      ["traceable_manufacturer_confirmation_missing"], claim.supportingSourceIds);
  }

  const reviewersVerified = await Promise.all([
    dependencies.verifyReviewerCredential(professionalReview, claim, context),
    dependencies.verifyReviewerCredential(manufacturerReview, claim, context)
  ]);
  if (reviewersVerified.some((verified) => !verified)) {
    return result(registry.registryVersion, claimId, "REVIEWER_IDENTITY_UNVERIFIED",
      ["reviewer_identity_or_qualification_not_verified"], claim.supportingSourceIds);
  }

  return result(registry.registryVersion, claimId, "VERIFIED_FOR_SCOPE", ["all_evidence_gates_satisfied"],
    claim.supportingSourceIds);
}
