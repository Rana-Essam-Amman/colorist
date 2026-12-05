import type { TenantCatalogContext } from "./tenant-catalog-context-read.js";

export type EvidenceScopeReadinessStatus =
  | "unavailable"
  | "mapping_confirmation_required"
  | "product_line_not_supported"
  | "registry_invalid"
  | "market_scope_unestablished"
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
  unestablishedMarketClaimCount: number;
  diagnosisClaimMapping: "not_configured";
  formulaGenerationAllowed: false;
  chemicalExecutionAllowed: false;
}

export const canonicalProductLineIds: Readonly<Record<string, string>> = {
  "moda-styling-125ml": "Moda&Styling"
};

export function buildEvidenceScopeReadiness(
  status: EvidenceScopeReadinessStatus,
  context: TenantCatalogContext | null,
  productLine: string | null = null,
  counts: Partial<Pick<EvidenceScopeReadiness,
    "evaluatedClaimCount" | "verifiedClaimCount" | "blockedClaimCount" |
    "reviewerIdentityUnverifiedCount" | "unestablishedMarketClaimCount">> = {}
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
    unestablishedMarketClaimCount: counts.unestablishedMarketClaimCount ?? 0,
    diagnosisClaimMapping: "not_configured",
    formulaGenerationAllowed: false,
    chemicalExecutionAllowed: false
  };
}
