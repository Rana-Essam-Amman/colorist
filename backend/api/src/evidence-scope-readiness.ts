import type { Pool } from "pg";
import evidenceRegistry from "../../../data/elgon/evidence/initial-registry.json" with { type: "json" };
import type { TenantCatalogContext } from "./tenant-catalog-context-read.js";
import {
  buildEvidenceScopeReadiness,
  canonicalProductLineIds,
  type EvidenceScopeReadiness
} from "./evidence-scope-readiness-contracts.js";
import {
  isTrustedEvidenceRegistry,
  type EvidenceRegistry
} from "./evidence-registry-validation.js";
import {
  resolveEvidenceClaim,
  type EvidenceResolution,
  type EvidenceResolutionContext
} from "./evidence-resolver.js";
import { verifyEvidenceReviewerCredential } from "./evidence-reviewer-credential-verification.js";

function isCanonicalTimestamp(value: string): boolean {
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString() === value;
}

/**
 * Evaluate evidence readiness for a server-resolved tenant product scope.
 * This is deliberately not diagnosis-specific: no diagnosis-to-claim map exists yet.
 */
export async function resolveEvidenceScopeReadiness(
  pool: Pool,
  catalogContext: TenantCatalogContext | null,
  asOfDateTime: string,
  registry: EvidenceRegistry = evidenceRegistry
): Promise<EvidenceScopeReadiness> {
  if (!catalogContext || !isCanonicalTimestamp(asOfDateTime)) {
    return buildEvidenceScopeReadiness("unavailable", catalogContext);
  }

  if (catalogContext.brandId !== "elgon") {
    return buildEvidenceScopeReadiness("product_line_not_supported", catalogContext);
  }

  const productLine = canonicalProductLineIds[catalogContext.productLineId];
  if (!productLine) {
    return buildEvidenceScopeReadiness("product_line_not_supported", catalogContext);
  }

  // A project-owner attestation is not manufacturer or regulatory market confirmation.
  if (catalogContext.mappingBasis === "project_owner_attestation") {
    return buildEvidenceScopeReadiness("mapping_confirmation_required", catalogContext, productLine);
  }

  if (!isTrustedEvidenceRegistry(registry)) {
    return buildEvidenceScopeReadiness("registry_invalid", catalogContext, productLine);
  }

  const productLineClaims = registry.claims.filter((claim) =>
    claim.scope.brand === "Elgon" &&
    claim.scope.productLine === productLine
  );
  const unestablishedMarketClaimCount = productLineClaims.filter(
    (claim) => claim.scope.market === null
  ).length;
  const matchingClaims = productLineClaims.filter(
    (claim) => claim.scope.market === catalogContext.marketCode
  );
  const scopeCounts = { unestablishedMarketClaimCount };
  if (matchingClaims.length === 0) {
    const status = unestablishedMarketClaimCount > 0
      ? "market_scope_unestablished"
      : "no_applicable_claims";
    return buildEvidenceScopeReadiness(status, catalogContext, productLine, scopeCounts);
  }

  const context: EvidenceResolutionContext = {
    market: catalogContext.marketCode,
    productLine,
    asOfDateTime
  };
  const results: EvidenceResolution[] = [];
  for (const claim of matchingClaims) {
    results.push(await resolveEvidenceClaim(
      claim.claimId,
      context,
      {
        verifyReviewerCredential: (review, evidenceClaim, evidenceContext) =>
          verifyEvidenceReviewerCredential(pool, review, evidenceClaim, evidenceContext)
      },
      registry
    ));
  }

  const verifiedClaimCount = results.filter((item) => item.status === "VERIFIED_FOR_SCOPE").length;
  const reviewerIdentityUnverifiedCount = results.filter(
    (item) => item.status === "REVIEWER_IDENTITY_UNVERIFIED"
  ).length;
  const blockedClaimCount = results.length - verifiedClaimCount;
  const counts = {
    evaluatedClaimCount: results.length,
    verifiedClaimCount,
    blockedClaimCount,
    reviewerIdentityUnverifiedCount,
    ...scopeCounts
  };

  if (results.some((item) => item.status === "CONFLICT")) {
    return buildEvidenceScopeReadiness("conflict_detected", catalogContext, productLine, counts);
  }
  if (verifiedClaimCount === results.length) {
    return buildEvidenceScopeReadiness("scope_verified", catalogContext, productLine, counts);
  }
  if (results.some((item) => item.status === "INVALID_REGISTRY")) {
    return buildEvidenceScopeReadiness("registry_invalid", catalogContext, productLine, counts);
  }
  return buildEvidenceScopeReadiness("claims_blocked", catalogContext, productLine, counts);
}
