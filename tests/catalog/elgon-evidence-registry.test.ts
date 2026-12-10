import { describe, expect, it } from "vitest";
import evidenceSchema from "../../schemas/elgon-evidence-registry.schema.json" with { type: "json" };
import initialRegistry from "../../data/elgon/evidence/initial-registry.json" with { type: "json" };

describe("Elgon evidence registry contract", () => {
  it("keeps every evidence claim explicitly non-executable", () => {
    expect(evidenceSchema.$defs.claim.properties.executionStatus).toEqual({
      const: "not_executable"
    });
    expect(evidenceSchema.$defs.claim.required).toContain("executionStatus");
  });

  it("records Meta AI as a report source without treating reports as manufacturer evidence", () => {
    const report = evidenceSchema.$defs.report.properties;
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
    expect(initialRegistry.claims.length).toBeGreaterThan(0);
    expect(initialRegistry.claims.every((claim) => claim.executionStatus === "not_executable")).toBe(true);
    expect(initialRegistry.claims.every((claim) =>
      claim.supportingSourceIds.every((sourceId) => sourceIds.has(sourceId)) &&
      claim.sourceLocators.every((locator) => sourceIds.has(locator.sourceId))
    )).toBe(true);
  });


  it("preserves the official 86-versus-101 source-count discrepancy without revision inference", () => {
    const salesTools = initialRegistry.sources.find((source) =>
      source.sourceId === "SRC-ELGON-MODA-EN-SALES-TOOLS-PDF"
    );
    const productPage = initialRegistry.sources.find((source) =>
      source.sourceId === "SRC-ELGON-MODA-EN-PRODUCT-PAGE"
    );
    expect(salesTools).toMatchObject({
      sourceType: "manufacturer_document",
      authorityClass: "manufacturer_primary",
      artifactSha256: null,
      marketApplicability: [],
      revisionStatus: "unknown"
    });
    expect(productPage).toMatchObject({
      sourceType: "manufacturer_product_page",
      authorityClass: "manufacturer_primary",
      marketApplicability: [],
      revisionStatus: "unknown"
    });
    const conflict = initialRegistry.conflicts.find((item) => item.conflictId === "CNF-MODA-COUNT-001");
    expect(conflict?.status).toBe("unresolved");
    expect(conflict?.claimIds).toEqual(expect.arrayContaining([
      "CLM-MODA-101-NUANCES",
      "CLM-MODA-101-PRINTED-LABELS",
      "CLM-MODA-86-NUANCES-SALES-TOOLS",
      "CLM-MODA-EN-101-SHADES",
      "CLM-MODA-PRINTED-LABEL-RECONCILIATION"
    ]));
  });

  it("links the 95-shade plus six-corrector structural inventory into the unresolved count conflict", () => {
    const reconciliation = initialRegistry.claims.find((claim) =>
      claim.claimId === "CLM-MODA-PRINTED-LABEL-RECONCILIATION"
    );
    const conflict = initialRegistry.conflicts.find((item) => item.conflictId === "CNF-MODA-COUNT-001");
    expect(reconciliation).toMatchObject({
      executionStatus: "not_executable",
      reportedValue: {
        printedLabelCount: 101,
        shadeEntryCount: 95,
        auxiliaryColorProductCount: 6
      },
      verification: {
        freshnessStatus: "unknown",
        marketStatus: "not_established",
        professionalStatus: "not_reviewed"
      }
    });
    expect(conflict?.status).toBe("unresolved");
    expect(conflict?.claimIds).toContain("CLM-MODA-PRINTED-LABEL-RECONCILIATION");
    expect(conflict?.resolutionSourceIds).toEqual([]);
  });



  it("preserves the Sales Tools gray-coverage table separately from the chart's different bands", () => {
    const claim = initialRegistry.claims.find((item) =>
      item.claimId === "CLM-MODA-SALES-TOOLS-GREY-COVERAGE-GUIDE"
    );
    const conflict = initialRegistry.conflicts.find((item) =>
      item.conflictId === "CNF-MODA-GREY-BASE-001"
    );
    expect(claim).toMatchObject({
      executionStatus: "not_executable",
      reportedValue: {
        bands: [
          { grayPercent: "Up to 30%", naturalSeriesCell: "==", desiredTone: "50 ml" },
          { grayPercent: "From 31 to 60%", naturalSeries: "15 ml", desiredTone: "30 ml" },
          { grayPercent: "From 61 to 100%", naturalSeries: "25 ml", desiredTone: "25 ml" }
        ]
      },
      scope: { market: null },
      verification: {
        freshnessStatus: "unknown",
        marketStatus: "not_established",
        professionalStatus: "not_reviewed"
      }
    });
    expect(conflict?.status).toBe("unresolved");
    expect(conflict?.claimIds).toContain("CLM-MODA-SALES-TOOLS-GREY-COVERAGE-GUIDE");
    expect(conflict?.resolutionSourceIds).toEqual([]);
  });


  it("keeps the multilingual official chart separate from the Italian source copy", () => {
    const source = initialRegistry.sources.find((item) =>
      item.sourceId === "SRC-ELGON-MODA-MULTILINGUAL-LOW-PDF"
    );
    expect(source).toMatchObject({
      sourceType: "manufacturer_document",
      authorityClass: "manufacturer_primary",
      artifactSha256: null,
      pageCount: 12,
      marketApplicability: [],
      revisionStatus: "unknown"
    });
    const claim = initialRegistry.claims.find((item) =>
      item.claimId === "CLM-MODA-LOW-PDF-101-LABELS"
    );
    expect(claim).toMatchObject({
      executionStatus: "not_executable",
      reportedValue: {
        printedLabels: 101,
        repositoryShadeEntries: 95,
        repositoryCorrectorLabels: 6,
        countMethod: "repository_inventory"
      },
      scope: { market: null },
      verification: {
        claimStatus: "research_candidate",
        marketStatus: "not_established",
        freshnessStatus: "unknown",
        professionalStatus: "not_reviewed"
      }
    });
    const conflict = initialRegistry.conflicts.find((item) => item.conflictId === "CNF-MODA-COUNT-001");
    expect(conflict?.claimIds).toContain("CLM-MODA-LOW-PDF-101-LABELS");
    expect(conflict?.status).toBe("unresolved");
  });

  it("records the displayed PPD ingredient without claiming package or market applicability", () => {
    const claim = initialRegistry.claims.find((item) =>
      item.claimId === "CLM-MODA-EN-PPD-INCI-DISCLOSURE"
    );
    expect(claim).toMatchObject({
      executionStatus: "not_executable",
      reportedValue: {
        displayedIngredient: "p-Phenylenediamine",
        packagingIsMostCurrentReference: true
      },
      scope: { market: null },
      verification: {
        freshnessStatus: "unknown",
        marketStatus: "not_established",
        professionalStatus: "not_reviewed"
      }
    });
  });

  it("preserves unresolved source conflicts instead of averaging them", () => {
    const claimIds = new Set(initialRegistry.claims.map((claim) => claim.claimId));
    expect(initialRegistry.conflicts.length).toBeGreaterThanOrEqual(3);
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


describe("English Moda&Styling product-page evidence", () => {
  it("records narrow application and compatibility statements without inferring market or revision", () => {
    const ids = new Set(initialRegistry.claims.map((claim) => claim.claimId));
    expect(ids.has("CLM-MODA-EN-GREY-COVERAGE-WITHOUT-BASE")).toBe(true);
    for (const id of [
      "CLM-MODA-EN-OXICREAM-USE",
      "CLM-MODA-EN-APPLICATION-DRY-UNWASHED",
      "CLM-MODA-EN-RINSE-THOROUGHLY"
    ]) {
      const claim = initialRegistry.claims.find((item) => item.claimId === id);
      expect(claim).toMatchObject({
        executionStatus: "not_executable",
        scope: { market: null },
        verification: {
          freshnessStatus: "unknown",
          marketStatus: "not_established",
          professionalStatus: "not_reviewed"
        }
      });
    }
  });

  it("keeps the page-level no-base grey coverage statement in an unresolved scope conflict", () => {
    const claim = initialRegistry.claims.find((item) =>
      item.claimId === "CLM-MODA-EN-GREY-COVERAGE-WITHOUT-BASE"
    );
    const conflict = initialRegistry.conflicts.find((item) =>
      item.conflictId === "CNF-MODA-GREY-BASE-001"
    );
    expect(claim?.reportedValue).toMatchObject({
      pageLevelGreyCoverageClaimPercent: 100,
      baseColorAdditionMayBeOmitted: true,
      conditionsSpecified: false
    });
    expect(conflict).toMatchObject({
      status: "unresolved",
      claimIds: expect.arrayContaining([
        "CLM-MODA-EN-GREY-COVERAGE-WITHOUT-BASE",
        "CLM-MODA-GREY-40-70",
        "CLM-MODA-GREY-70-100"
      ])
    });
  });
});


describe("Moda&Styling double-zero evidence boundary", () => {
  it("distinguishes /00 Intense Naturals from the separate 0/0 Correctors code without inventing a grey-coverage mapping", () => {
    const doubleZero = initialRegistry.claims.find((claim) =>
      claim.claimId === "CLM-MODA-DOUBLE-ZERO-INTENSE-NATURALS"
    );
    const zeroSlashZero = initialRegistry.claims.find((claim) =>
      claim.claimId === "CLM-MODA-0-0-CORRECTOR-IDENTITY"
    );
    const conflict = initialRegistry.conflicts.find((item) =>
      item.conflictId === "CNF-MODA-GREY-BASE-001"
    );

    expect(doubleZero).toMatchObject({
      executionStatus: "not_executable",
      reportedValue: {
        family: "Intense Naturals",
        shadeNotation: "/00",
        shadeCodes: ["5/00", "6/00", "7/00", "8/00", "9/00", "10/00"]
      },
      scope: { productLine: "Moda&Styling", market: null },
      verification: {
        claimStatus: "source_verified",
        freshnessStatus: "unknown",
        marketStatus: "not_established",
        professionalStatus: "not_reviewed"
      }
    });
    expect(zeroSlashZero).toMatchObject({
      executionStatus: "not_executable",
      reportedValue: {
        code: "0/0",
        family: "Correctors",
        distinctFromDoubleNaturalShadeNotation: true
      }
    });
    expect(doubleZero?.reportedValue).not.toMatchObject({
      shadeCodes: expect.arrayContaining(["0/0"])
    });
    expect(conflict).toMatchObject({
      status: "unresolved",
      resolutionSourceIds: []
    });
    expect(conflict?.claimIds).toEqual(expect.arrayContaining([
      "CLM-MODA-DOUBLE-ZERO-INTENSE-NATURALS",
      "CLM-MODA-0-0-CORRECTOR-IDENTITY",
      "CLM-MODA-GREY-40-70",
      "CLM-MODA-GREY-70-100"
    ]));
  });
});
