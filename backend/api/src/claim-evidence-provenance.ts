import type { EvidenceClaim, EvidenceSource } from "./evidence-registry-validation.js";

const sha256Pattern = /^[a-f0-9]{64}$/;

export function findClaimProvenanceGaps(
  claim: EvidenceClaim,
  sources: readonly EvidenceSource[]
): string[] {
  const gaps: string[] = [];
  const sourceById = new Map(sources.map((source) => [source.sourceId, source]));

  for (const sourceId of claim.supportingSourceIds) {
    const source = sourceById.get(sourceId);
    if (!source) {
      gaps.push("claim_supporting_source_missing");
      continue;
    }
    if (source.productLine !== claim.scope.productLine)
      gaps.push("claim_source_product_line_mismatch");
    if (!claim.scope.market) {
      gaps.push("claim_market_unidentified");
    } else if (!source.marketApplicability.includes(claim.scope.market)) {
      gaps.push("claim_source_market_mismatch");
    }
    if (source.revisionStatus !== "identified" || !source.revisionLabel?.trim())
      gaps.push("claim_source_revision_unidentified");
    if (!source.artifactSha256 || !sha256Pattern.test(source.artifactSha256))
      gaps.push("claim_source_artifact_digest_missing");
    if (source.verificationStatus !== "content_verified" &&
        source.verificationStatus !== "independently_reviewed")
      gaps.push("claim_source_content_unverified");
    if (!claim.sourceLocators.some((locator) => locator.sourceId === sourceId))
      gaps.push("claim_source_locator_missing");
  }

  return [...new Set(gaps)];
}
