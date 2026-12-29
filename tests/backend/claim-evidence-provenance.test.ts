import { describe, expect, it } from "vitest";
import initialRegistry from "../../data/elgon/evidence/initial-registry.json" with { type: "json" };
import { findClaimProvenanceGaps } from "../../backend/api/src/claim-evidence-provenance.js";
import type { EvidenceRegistry } from "../../backend/api/src/evidence-registry-validation.js";

const registry: EvidenceRegistry = initialRegistry;

describe("claim evidence provenance", () => {
  it("reports an unidentified market without passing null to source applicability checks", () => {
    const claim = registry.claims.find((item) => item.claimId === "CLM-MODA-86-NUANCES-SALES-TOOLS");
    if (!claim) throw new Error("Expected market-unidentified claim is missing");

    const gaps = findClaimProvenanceGaps(claim, registry.sources);

    expect(gaps).toContain("claim_market_unidentified");
    expect(gaps).not.toContain("claim_source_market_mismatch");
  });
});
