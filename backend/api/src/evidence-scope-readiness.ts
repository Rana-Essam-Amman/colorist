import type { Pool } from "pg";
import evidenceRegistry from "../../../data/elgon/evidence/initial-registry.json" with { type: "json" };
import type { TenantCatalogContext } from "./tenant-catalog-context-read.js";
import {
  isTrustedEvidenceRegistry,
  type EvidenceRegistry
} from "./evidence-registry-validation.js";
import {
  resolveEvidenceClaim,
  type EvidenceResolutionContext
} from "./evidence-resolver.js";
import { verifyEvidenceReviewerCredential } from "./evidence-reviewer-credential-verification.js";

export type EvidenceScopeReadinessStatus =
  | "unavailable"
  | "mapping_confirmation_required"
  | "product_line_not_supported"
  | "registry_invalid"
  | "no_applicable_claims"
  | "claims_blocked"
  | "conflict_detected"
  | "scope_verified";

export interface EvidenceScopeReadiness {
  status: EvidenceScopeReadinessStatus;
  market: string | null;
  productLine: string | null;
  mappingBasis: TenantCatalogContext["mappingBasis"] | null;
  evaluatedClaimCount: number;
  verifiedClaimCount: number;
  blockedClaimCount: number;
  reviewerIdentityUnverifiedCount: number;
  diagnosisClaimMapping: "not_configured";
  formulaGenerationAllowed: false;
  chemicalExecutionAllowed: false;
}

const productLineIds: Readonly<Record<string, string>> = {
  "moda-styling-125ml": "Moda&Styling"
};

function readiness(
  status: EvidenceScopeReadinessStatus,
  context: TenantCatalogContext | null,
  productLine: string | null = null,
  counts: Partial<Pick<EvidenceScopeReadiness,
    "evaluatedClaimCount" | "verifiedClaimCount" | "blockedClaimCount" |
    "reviewerIdentityUnverifiedCount">> = {}
): EvidenceScopeReadiness {
  return {
    status,
    market: context?.marketCode ?? null,
    productLine,
    mappingBasis: context?.mappingBasis ?? null,
    evaluatedClaimCount: counts.evaluatedClaimCount ?? 0,
    verifiedClaimCount: counts.verifiedClaimCount ?? 0,
    blockedClaimCount: counts.blockedClaimCount ?? 0,
    reviewerIdentityUnverifiedCount: counts.reviewerIdentityUnverifiedCount ?? 0,
    diagnosisClaimMapping: "not_configured",
    formulaGenerationAllowed: false,
    chemicalExecutionAllowed: false
  };
}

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
    return readiness("unavailable", catalogContext);
  }

  if (catalogContext.brandId !== "elgon") {
    return readiness("product_line_not_supported", catalogContext);
  }

  const productLine = productLineIds[catalogContext.productLineId];
  if (!productLine) {
    return readiness("product_line_not_supported", catalogContext);
  }

  // A project-owner attestation is not manufacturer or regulatory market confirmation.
  if (catalogContext.mappingBasis === "project_owner_attestation") {
    return readiness("mapping_confirmation_required", catalogContext, productLine);
  }

  if (!isTrustedEvidenceRegistry(registry)) {
    return readiness("registry_invalid", catalogContext, productLine);
  }

  const matchingClaims = registry.claims.filter((claim) =>
    claim.scope.brand === "Elgon" &&
    claim.scope.market === catalogContext.marketCode &&
    claim.scope.productLine === productLine
  );
  if (matchingClaims.length === 0) {
    return readiness("no_applicable_claims", catalogContext, productLine);
  }

  const context: EvidenceResolutionContext = {
    market: catalogContext.marketCode,
    productLine,
    asOfDateTime
  };
  const results = [];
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

  if (results.some((item) => item.status === "CONFLICT")) {
    return readiness("conflict_detected", catalogContext, productLine, {
      evaluatedClaimCount: results.length,
      verifiedClaimCount,
      blockedClaimCount,
      reviewerIdentityUnverifiedCount
    });
  }

  if (verifiedClaimCount === results.length) {
    return readiness("scope_verified", catalogContext, productLine, {
      evaluatedClaimCount: results.length,
      verifiedClaimCount,
      blockedClaimCount,
      reviewerIdentityUnverifiedCount
    });
  }

  if (results.some((item) => item.status === "INVALID_REGISTRY")) {
    return readiness("registry_invalid", catalogContext, productLine, {
      evaluatedClaimCount: results.length,
      verifiedClaimCount,
      blockedClaimCount,
      reviewerIdentityUnverifiedCount
    });
  }

  return readiness("claims_blocked", catalogContext, productLine, {
    evaluatedClaimCount: results.length,
    verifiedClaimCount,
    blockedClaimCount,
    reviewerIdentityUnverifiedCount
  });
}
