import type {
  EvidenceClaim,
  EvidenceRegistry,
  EvidenceSource
} from "./evidence-registry-validation.js";

export interface EvidenceScope {
  market: string;
  productLine: string;
}

export type EvidenceSourceResolution =
  | { sources: EvidenceSource[]; failure: null }
  | { sources: []; failure: "EVIDENCE_INCOMPLETE" | "NOT_APPLICABLE" };

export function resolveClaimSources(
  registry: EvidenceRegistry,
  claim: EvidenceClaim,
  scope: EvidenceScope
): EvidenceSourceResolution {
  const sources: EvidenceSource[] = [];
  for (const sourceId of claim.supportingSourceIds) {
    const source = registry.sources.find((item) => item.sourceId === sourceId);
    if (!source) return { sources: [], failure: "EVIDENCE_INCOMPLETE" };
    sources.push(source);
  }
  if (sources.some((source) =>
    (source.productLine !== null && source.productLine !== scope.productLine) ||
    !source.marketApplicability.includes(scope.market)
  )) return { sources: [], failure: "NOT_APPLICABLE" };
  return { sources, failure: null };
}

export function hasCurrentManufacturerEvidence(
  claim: EvidenceClaim,
  sources: readonly EvidenceSource[]
): boolean {
  const hasDisallowedModelSource = sources.some((source) =>
    source.authorityClass === "model_synthesis" || source.sourceType === "ai_report"
  );
  const hasManufacturerSource = sources.some((source) =>
    source.authorityClass === "manufacturer_primary" &&
    (source.sourceType === "manufacturer_document" ||
      source.sourceType === "manufacturer_product_page") &&
    (source.verificationStatus === "content_verified" ||
      source.verificationStatus === "independently_reviewed")
  );
  return !hasDisallowedModelSource && hasManufacturerSource &&
    claim.verification.authorityStatus === "manufacturer_primary" &&
    claim.verification.freshnessStatus === "current_revision" &&
    claim.verification.marketStatus === "applicable" &&
    claim.verification.exactnessStatus === "exact_text_match" &&
    claim.verification.claimStatus === "manufacturer_confirmed" &&
    sources.every((source) =>
      source.revisionStatus === "identified" && Boolean(source.revisionLabel?.trim())
    );
}
