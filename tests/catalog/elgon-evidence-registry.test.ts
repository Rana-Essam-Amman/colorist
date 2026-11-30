import { describe, expect, it } from "vitest";
import evidenceSchema from "../../schemas/elgon-evidence-registry.schema.json" with { type: "json" };
import initialRegistry from "../../data/elgon/evidence/initial-registry.json" with { type: "json" };

describe("Elgon evidence registry contract", () => {
  it("keeps every evidence claim explicitly non-executable", () => {
    expect(evidenceSchema.properties.claims.items.properties.executionStatus).toEqual({
      const: "not_executable"
    });
    expect(evidenceSchema.properties.claims.items.required).toContain("executionStatus");
  });

  it("records Meta AI as a report source without treating reports as manufacturer evidence", () => {
    const report = evidenceSchema.properties.reports.items.properties;
    expect(report.model.enum).toContain("Meta AI");
    expect(report.artifactSha256).toBeDefined();
    expect(evidenceSchema.$defs.source.properties.sourceType.enum).toContain("manufacturer_document");
    expect(evidenceSchema.$defs.source.properties.sourceType.enum).toContain("ai_report");
  });

  it("keeps authority, freshness, market, exactness, and professional review independent", () => {
    const verification = evidenceSchema.$defs.claim.properties.verification.properties;
    expect(Object.keys(verification)).toEqual(expect.arrayContaining([
      "authorityStatus",
      "freshnessStatus",
      "marketStatus",
      "exactnessStatus",
      "professionalStatus"
    ]));
    expect(verification.marketStatus.enum).toContain("not_established");
    expect(verification.freshnessStatus.enum).toContain("unknown");
  });

  it("requires conflicts to remain unresolved without majority voting or averaging", () => {
    expect(evidenceSchema.$defs.conflict.properties.resolutionPolicy).toEqual({
      const: "no_averaging_no_majority_vote_no_formula_execution"
    });
    expect(evidenceSchema.$defs.conflict.required).toContain("claimIds");
  });

  it("declares closed object boundaries for the registry, report, source, claim, and conflict", () => {
    expect(evidenceSchema.additionalProperties).toBe(false);
    expect(evidenceSchema.$defs.report.additionalProperties).toBe(false);
    expect(evidenceSchema.$defs.source.additionalProperties).toBe(false);
    expect(evidenceSchema.$defs.claim.additionalProperties).toBe(false);
    expect(evidenceSchema.$defs.conflict.additionalProperties).toBe(false);
  });
  it("requires a traceable review record for manufacturer-confirmed claims", () => {
    const claim = evidenceSchema.$defs.claim;
    expect(evidenceSchema.required).toContain("reviewRecords");
    expect(claim.properties.verification.required).toContain("reviewRecordIds");
    expect(claim.allOf).toMatchObject([{
      if: {
        properties: {
          verification: {
            properties: { claimStatus: { const: "manufacturer_confirmed" } }
          }
        }
      },
      then: {
        properties: {
          verification: {
            properties: { freshnessStatus: { const: "current_revision" } }
          }
        }
      }
    }]);
  });

  it("keeps all seeded claims non-executable and source-located", () => {
    const sourceIds = new Set(initialRegistry.sources.map((source) => source.sourceId));
    expect(initialRegistry.claims).toHaveLength(14);
    expect(initialRegistry.claims.every((claim) => claim.executionStatus === "not_executable")).toBe(true);
    expect(initialRegistry.claims.every((claim) =>
      claim.supportingSourceIds.every((sourceId) => sourceIds.has(sourceId)) &&
      claim.sourceLocators.every((locator) => sourceIds.has(locator.sourceId))
    )).toBe(true);
  });

  it("preserves unresolved source conflicts instead of averaging them", () => {
    const claimIds = new Set(initialRegistry.claims.map((claim) => claim.claimId));
    expect(initialRegistry.conflicts).toHaveLength(2);
    expect(initialRegistry.conflicts.every((conflict) =>
      conflict.status === "unresolved" &&
      conflict.claimIds.every((claimId) => claimIds.has(claimId)) &&
      conflict.resolutionPolicy === "no_averaging_no_majority_vote_no_formula_execution"
    )).toBe(true);
  });

  it("preserves the missing 0–40% natural-base cell and the intensifier overlap", () => {
    const greyBand = initialRegistry.claims.find((claim) => claim.claimId === "CLM-MODA-GREY-0-40");
    const intensifierRows = initialRegistry.claims.filter((claim) =>
      claim.claimId === "CLM-MODA-INTENSIFIER-RANGE-7-4" ||
      claim.claimId === "CLM-MODA-INTENSIFIER-DEPTH-5"
    );
    expect(greyBand?.reportedValue).toMatchObject({ naturalBase: null, targetShade: "1/4" });
    expect(intensifierRows).toHaveLength(2);
    expect(intensifierRows.every((claim) => claim.verification.exactnessStatus === "conflicting")).toBe(true);
  });

});
