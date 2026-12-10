import type { Pool } from "pg";
import { describe, expect, it, vi } from "vitest";
import evidenceRegistry from "../../data/elgon/evidence/initial-registry.json" with { type: "json" };
import { resolveEvidenceScopeReadiness } from "../../backend/api/src/evidence-scope-readiness.js";
import type { TenantCatalogContext } from "../../backend/api/src/tenant-catalog-context-read.js";
import type { EvidenceRegistry } from "../../backend/api/src/evidence-registry-validation.js";

const registry: EvidenceRegistry = evidenceRegistry;
const asOfDateTime = "2026-12-01T12:00:00.000Z";

function catalogContext(
  overrides: Partial<TenantCatalogContext> = {}
): TenantCatalogContext {
  return {
    tenantId: "11111111-1111-4111-8111-111111111111",
    marketCode: "JO",
    brandId: "elgon",
    productLineId: "moda-styling-125ml",
    sourceMarketCode: "IT",
    applicabilityId: "jordan-moda-styling",
    catalogDatasetId: "elgon-moda-styling-italy-technical-chart",
    catalogVersion: "elgon-moda-styling-italy-v1",
    mappingBasis: "project_owner_attestation",
    mappingReference: "operator-reference",
    effectiveFrom: "2026-11-28T00:00:00.000Z",
    effectiveUntil: null,
    ...overrides
  };
}

function createPool() {
  const connect = vi.fn(async () => {
    throw new Error("No reviewer query expected for unapproved seed evidence");
  });
  return { pool: { connect } as unknown as Pool, connect };
}

describe("tenant evidence scope readiness", () => {
  it("does not treat a project-owner attestation as manufacturer market confirmation", async () => {
    const { pool, connect } = createPool();
    const result = await resolveEvidenceScopeReadiness(
      pool, catalogContext(), asOfDateTime, registry
    );

    expect(result.status).toBe("mapping_confirmation_required");
    expect(result.market).toBe("JO");
    expect(result.productLine).toBe("Moda&Styling");
    expect(result.evaluatedClaimCount).toBe(0);
    expect(result.diagnosisClaimMapping).toBe("not_configured");
    expect(result.formulaGenerationAllowed).toBe(false);
    expect(result.chemicalExecutionAllowed).toBe(false);
    expect(connect).not.toHaveBeenCalled();
  });

  it("does not reuse Italy claims as Jordan claims even when mapping basis is recorded", async () => {
    const { pool, connect } = createPool();
    const result = await resolveEvidenceScopeReadiness(
      pool,
      catalogContext({ mappingBasis: "manufacturer_confirmation" }),
      asOfDateTime,
      registry
    );

    expect(result.status).toBe("market_scope_unestablished");
    expect(result.evaluatedClaimCount).toBe(0);
    expect(result.verifiedClaimCount).toBe(0);
    expect(result.blockedClaimCount).toBe(0);
    expect(result.unestablishedMarketClaimCount).toBe(28);
    expect(result.formulaGenerationAllowed).toBe(false);
    expect(result.chemicalExecutionAllowed).toBe(false);
    expect(connect).not.toHaveBeenCalled();
  });

  it("does not treat unestablished claim markets as applicable to Italy", async () => {
    const { pool, connect } = createPool();
    const result = await resolveEvidenceScopeReadiness(
      pool,
      catalogContext({
        marketCode: "IT",
        sourceMarketCode: "IT",
        mappingBasis: "manufacturer_confirmation"
      }),
      asOfDateTime,
      registry
    );

    expect(result.status).toBe("market_scope_unestablished");
    expect(result.evaluatedClaimCount).toBe(0);
    expect(result.verifiedClaimCount).toBe(0);
    expect(result.blockedClaimCount).toBe(0);
    expect(result.unestablishedMarketClaimCount).toBe(28);
    expect(result.formulaGenerationAllowed).toBe(false);
    expect(result.chemicalExecutionAllowed).toBe(false);
    expect(connect).not.toHaveBeenCalled();
  });

  it("reports no applicable claims only when no market-scoped or unestablished claims exist", async () => {
    const { pool, connect } = createPool();
    const registryWithOtherMarketClaims = structuredClone(registry);
    for (const claim of registryWithOtherMarketClaims.claims) {
      claim.scope.market = "US";
    }
    const result = await resolveEvidenceScopeReadiness(
      pool,
      catalogContext({ mappingBasis: "manufacturer_confirmation" }),
      asOfDateTime,
      registryWithOtherMarketClaims
    );

    expect(result.status).toBe("no_applicable_claims");
    expect(result.evaluatedClaimCount).toBe(0);
    expect(result.unestablishedMarketClaimCount).toBe(0);
    expect(result.formulaGenerationAllowed).toBe(false);
    expect(result.chemicalExecutionAllowed).toBe(false);
    expect(connect).not.toHaveBeenCalled();
  });

  it("fails closed for an unknown product-line mapping", async () => {
    const { pool, connect } = createPool();
    const result = await resolveEvidenceScopeReadiness(
      pool,
      catalogContext({
        productLineId: "unknown-product-line",
        mappingBasis: "manufacturer_confirmation"
      }),
      asOfDateTime,
      registry
    );

    expect(result.status).toBe("product_line_not_supported");
    expect(connect).not.toHaveBeenCalled();
  });

  it("fails closed when the catalog context or server timestamp is unavailable", async () => {
    const { pool, connect } = createPool();
    const noContext = await resolveEvidenceScopeReadiness(pool, null, asOfDateTime, registry);
    const invalidTime = await resolveEvidenceScopeReadiness(
      pool, catalogContext(), "2026-12-01T12:00:00Z", registry
    );

    expect(noContext.status).toBe("unavailable");
    expect(invalidTime.status).toBe("unavailable");
    expect(connect).not.toHaveBeenCalled();
  });
});
