import { describe, expect, it } from "vitest";
import registry from "../../data/elgon/evidence/initial-registry.json" with { type: "json" };
import inventory from "../../data/elgon/professional-product-inventory.json" with { type: "json" };

const chartClaimIds = [
  "CLM-LUMINUANCE-CHART-PPD-FREE",
  "CLM-LUMINUANCE-CHART-GREY-COVERAGE-SERVICE",
  "CLM-LUMINUANCE-CHART-HIGHLIFT-SERVICE",
  "CLM-LUMINUANCE-CHART-TONER-SERVICE",
  "CLM-LUMINUANCE-CHART-GREYS-SERVICE",
  "CLM-LUMINUANCE-PAGE-INCI-NN-BIS",
  "CLM-TONALIGHT-CHART-MIXING-RATIO",
  "CLM-TONALIGHT-CHART-TONING-TIME",
  "CLM-TONALIGHT-CHART-REGROWTH",
  "CLM-GET-COLOR-CHART-PPD-FREE",
  "CLM-GET-COLOR-CHART-MIXING-RATIO",
  "CLM-GET-COLOR-CHART-HIGHLIFT-RATIO",
  "CLM-GET-COLOR-CHART-GREY-COVERAGE",
  "CLM-10MIN-CHART-MIXING-RATIO",
  "CLM-10MIN-CHART-100-GREY-EXTENSION",
  "CLM-10MIN-CHART-NO-STANDARD-DYE-MIXING"
];

describe("Elgon linked official color-chart evidence", () => {
  const claims = registry.claims.filter((claim) => chartClaimIds.includes(claim.claimId));

  it("registers every linked-chart claim once with exact manufacturer source and locator", () => {
    expect(claims).toHaveLength(chartClaimIds.length);
    expect(new Set(claims.map((claim) => claim.claimId)).size).toBe(chartClaimIds.length);
    expect(claims.every((claim) =>
      claim.executionStatus === "not_executable" &&
      claim.verification.claimStatus === "source_verified" &&
      claim.verification.authorityStatus === "manufacturer_primary" &&
      claim.verification.freshnessStatus === "unknown" &&
      claim.verification.marketStatus === "not_established" &&
      claim.verification.professionalStatus === "not_reviewed" &&
      claim.reportAssertions.length === 0 &&
      claim.sourceLocators.length > 0 &&
      claim.sourceLocators.every((locator) =>
        registry.sources.some((source) => source.sourceId === locator.sourceId)
      )
    )).toBe(true);
  });

  it("keeps chart PDFs linked to the exact official product page and preserves unknown revision and market", () => {
    const chartSources = registry.sources.filter((source) =>
      source.sourceId.endsWith("-COLOR-CHART-PDF") ||
      source.sourceId === "SRC-ELGON-10MIN-COLOR-CHART-PDF" ||
      source.sourceId === "SRC-ELGON-GET-THE-COLOR-DOLCE-IT-CHART-PDF"
    );
    expect(chartSources).toHaveLength(5);
    expect(chartSources.every((source) =>
      source.sourceType === "manufacturer_document" &&
      source.authorityClass === "manufacturer_primary" &&
      source.marketApplicability.length === 0 &&
      source.revisionStatus === "unknown" &&
      source.artifactSha256 === null &&
      typeof source.linkedFromSourceId === "string"
    )).toBe(true);
  });

  it("traces the existing Moda&Styling chart to its official product-page download link", () => {
    const source = registry.sources.find((item) => item.sourceId === "SRC-ELGON-MODA-MULTILINGUAL-LOW-PDF");
    expect(source?.linkedFromSourceId).toBe("SRC-ELGON-MODA-EN-PRODUCT-PAGE");
    expect(source?.productLine).toBe("Moda&Styling");
  });

  it("preserves the GET THE COLOR PPD discrepancy after adding chart marketing evidence", () => {
    const conflict = registry.conflicts.find((item) => item.conflictId === "CNF-GET-COLOR-PPD-001");
    expect(conflict?.status).toBe("unresolved");
    expect(conflict?.resolutionSourceIds).toEqual([]);
    expect(conflict?.claimIds).toContain("CLM-GET-COLOR-CHART-PPD-FREE");
  });

  it("does not treat the misdirected Dolce link as a valid Dolce chart", () => {
    const source = registry.sources.find((item) => item.sourceId === "SRC-ELGON-DOLCE-LINKED-MODA-CHART-PDF");
    const dolce = inventory.products.find((product) => product.productId === "ELGON-PRO-GET-THE-COLOR-DOLCE");
    expect(source?.productLine).toBe("Moda&Styling");
    expect(source?.linkedFromSourceId).toBe("SRC-ELGON-GET-THE-COLOR-DOLCE-EN-PAGE");
    expect(dolce?.technicalChartStatus).toBe("locale_specific_chart_links_conflict");
    expect(dolce?.evidenceSourceIds).toContain("SRC-ELGON-GET-THE-COLOR-DOLCE-IT-PAGE");
    expect(dolce?.evidenceSourceIds).toContain("SRC-ELGON-GET-THE-COLOR-DOLCE-IT-CHART-PDF");
  });
});
