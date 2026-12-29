import { describe, expect, it } from "vitest";
import evidence from "../../data/knowledge/hair-color-science-evidence.json" with { type: "json" };

describe("general hair-colour science evidence boundaries", () => {
  it("keeps the register explicitly non-executable", () => {
    expect(evidence.executionStatus).toBe("non_executable");
    expect(evidence.claims.every((claim) => claim.executionStatus === "non_executable")).toBe(true);
  });

  it("resolves every claim source reference", () => {
    const sourceIds = new Set(evidence.sources.map((source) => source.sourceId));
    for (const claim of evidence.claims) {
      expect(claim.sourceIds.length).toBeGreaterThan(0);
      for (const sourceId of claim.sourceIds) expect(sourceIds.has(sourceId)).toBe(true);
    }
  });

  it("does not convert external evidence into Elgon or Jordan applicability", () => {
    for (const source of evidence.sources) {
      expect(source.jurisdiction).toBeTruthy();
      expect(source.limitations.length).toBeGreaterThan(0);
    }
    for (const claim of evidence.claims) {
      expect(claim.scope.productLine).toBeNull();
      expect(claim.scope.marketApplicability).toEqual([]);
      expect(claim.executionStatus).toBe("non_executable");
    }
  });

  it("does not encode formula inputs or technical instructions", () => {
    for (const claim of evidence.claims) {
      expect(claim).not.toHaveProperty("shadeCode");
      expect(claim).not.toHaveProperty("mixRatio");
      expect(claim).not.toHaveProperty("developerStrength");
      expect(claim).not.toHaveProperty("doseGrams");
      expect(claim).not.toHaveProperty("processingMinutes");
      expect(claim).not.toHaveProperty("applicationSequence");
    }
  });

  it("records the jurisdiction boundary for regulatory material", () => {
    const eu = evidence.sources.find((source) => source.sourceId === "SRC-EU-COSMETICS-REGULATION-CONSOLIDATED");
    expect(eu?.jurisdiction).toBe("European Union");
    expect(eu?.limitations.some((item) => item.includes("Jordan"))).toBe(true);
  });
});
