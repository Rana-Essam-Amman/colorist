import { describe, expect, it } from "vitest";
import registry from "../../data/elgon/evidence/initial-registry.json" with { type: "json" };

const productPageSourceIds = [
  "SRC-ELGON-LUMINUANCE-EN-PAGE",
  "SRC-ELGON-TONALIGHT-EN-PAGE",
  "SRC-ELGON-GET-THE-COLOR-EN-PAGE",
  "SRC-ELGON-GET-THE-COLOR-DOLCE-EN-PAGE",
  "SRC-ELGON-GET-THE-COLOR-DOLCE-IT-PAGE",
  "SRC-ELGON-10MIN-EN-PAGE",
  "SRC-ELGON-OXI-CREAM-EN-PAGE",
  "SRC-ELGON-TONACTIVATOR-IT-PAGE",
  "SRC-ELGON-SCALP-CLEANSER-EN-PAGE",
  "SRC-ELGON-ULTRA-SILVER-EN-PAGE",
];
const officialPageSourceIds = [...productPageSourceIds, "SRC-ELGON-MODA-EN-PRODUCT-PAGE", "SRC-ELGON-TECHNICAL-PRODUCTS-COLLECTION-EN-2026-12-07"];
const productPageClaimIds = [
  "CLM-LUMINUANCE-SHADE-COUNT",
  "CLM-LUMINUANCE-MIXING",
  "CLM-LUMINUANCE-APPLICATION",
  "CLM-TONALIGHT-SHADE-COUNT",
  "CLM-TONALIGHT-MIXING",
  "CLM-TONALIGHT-APPLICATION",
  "CLM-GET-COLOR-SHADE-COUNT",
  "CLM-GET-COLOR-MIXING",
  "CLM-GET-COLOR-PPD-FREE-MARKETING",
  "CLM-GET-COLOR-PPD-INCI",
  "CLM-DOLCE-SHADE-COUNT",
  "CLM-DOLCE-MIXING",
  "CLM-DOLCE-AMMONIA-FREE",
  "CLM-10MIN-SHADE-COUNT",
  "CLM-10MIN-EXCLUSIVE-OXI",
  "CLM-10MIN-ROOTS-TIME",
  "CLM-10MIN-LENGTHS-TIME",
  "CLM-10MIN-PPD-FREE-MARKETING",
  "CLM-10MIN-PPD-INCI",
  "CLM-OXI-CREAM-VOLUME-RANGE",
  "CLM-OXI-CREAM-USE-SCOPE",
  "CLM-TONACTIVATOR-VOLUME-RANGE",
  "CLM-TONACTIVATOR-EXCLUSIVE-TONALIGHT",
  "CLM-SCALP-CLEANSER-USE",
  "CLM-ULTRA-SILVER-USE",
];

describe("Elgon professional product-page evidence", () => {
  const sources = registry.sources.filter((source) => productPageSourceIds.includes(source.sourceId));
  const claims = registry.claims.filter((claim) => productPageClaimIds.includes(claim.claimId));

  it("registers exactly nine manufacturer product pages without inventing market or revision scope", () => {
    expect(sources).toHaveLength(10);
    expect(new Set(sources.map((source) => source.sourceId)).size).toBe(10);
    expect(sources.every((source) =>
      source.sourceType === "manufacturer_product_page" &&
      source.authorityClass === "manufacturer_primary" &&
      source.revisionStatus === "unknown" &&
      source.marketApplicability.length === 0 &&
      source.verificationStatus === "content_verified"
    )).toBe(true);
  });

  it("keeps every page-derived claim non-executable and not professionally reviewed", () => {
    expect(claims).toHaveLength(25);
    expect(new Set(claims.map((claim) => claim.claimId)).size).toBe(25);
    expect(claims.every((claim) =>
      claim.executionStatus === "not_executable" &&
      claim.verification.claimStatus === "source_verified" &&
      claim.verification.freshnessStatus === "unknown" &&
      claim.verification.marketStatus === "not_established" &&
      claim.verification.professionalStatus === "not_reviewed" &&
      claim.reportAssertions.length === 0 &&
      claim.sourceLocators.length > 0 &&
      claim.sourceLocators.every((locator) => sources.some((source) => source.sourceId === locator.sourceId))
    )).toBe(true);
  });

  it("registers chart PDFs only when reached through official product-page links", () => {
    const linked = registry.sources.filter((source) => source.linkedFromSourceId);
    expect(linked).toHaveLength(8);
    expect(linked.every((source) =>
      source.sourceType === "manufacturer_document" &&
      typeof source.linkedFromSourceId === "string" &&
      officialPageSourceIds.includes(source.linkedFromSourceId) &&
      source.marketApplicability.length === 0 &&
      source.revisionStatus === "unknown" &&
      source.artifactSha256 === null
    )).toBe(true);
    const dolceTarget = linked.find((source) => source.sourceId === "SRC-ELGON-DOLCE-LINKED-MODA-CHART-PDF");
    expect(dolceTarget).toMatchObject({
      productLine: "Moda&Styling",
      linkedFromSourceId: "SRC-ELGON-GET-THE-COLOR-DOLCE-EN-PAGE"
    });
    expect(dolceTarget?.title).toContain("Moda&Styling");
    const dolceItalianTarget = linked.find((source) => source.sourceId === "SRC-ELGON-GET-THE-COLOR-DOLCE-IT-CHART-PDF");
    expect(dolceItalianTarget).toMatchObject({
      productLine: "GET THE COLOR DOLCE",
      linkedFromSourceId: "SRC-ELGON-GET-THE-COLOR-DOLCE-IT-PAGE",
      verificationStatus: "unverified",
      artifactSha256: null,
      revisionStatus: "unknown",
      marketApplicability: []
    });

  });

  it("preserves the two page-internal PPD discrepancies as unresolved conflicts", () => {
    const getColor = registry.conflicts.find((conflict) => conflict.conflictId === "CNF-GET-COLOR-PPD-001");
    const tenMin = registry.conflicts.find((conflict) => conflict.conflictId === "CNF-10MIN-PPD-001");
    expect(getColor?.status).toBe("unresolved");
    expect(tenMin?.status).toBe("unresolved");
    expect(getColor?.resolutionSourceIds).toEqual([]);
    expect(tenMin?.resolutionSourceIds).toEqual([]);
    expect(getColor?.claimIds).toEqual(["CLM-GET-COLOR-PPD-FREE-MARKETING", "CLM-GET-COLOR-PPD-INCI", "CLM-GET-COLOR-CHART-PPD-FREE"]);
    expect(tenMin?.claimIds).toEqual(["CLM-10MIN-PPD-FREE-MARKETING", "CLM-10MIN-PPD-INCI"]);
  });
});
