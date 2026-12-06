import { describe, expect, it } from "vitest";
import inventory from "../../data/elgon/professional-product-inventory.json" with { type: "json" };
import registry from "../../data/elgon/evidence/initial-registry.json" with { type: "json" };

describe("Elgon professional product directory inventory", () => {
  it("preserves the ten product cards observed in the manufacturer directory snapshot", () => {
    expect(inventory.schemaVersion).toBe(1);
    expect(inventory.source.sourceId).toBe("SRC-ELGON-PROFESSIONAL-B2B-DIRECTORY");
    expect(inventory.source.url).toBe("https://elgoncosmetic.com/en/pages/elgon-b2b");
    expect(inventory.products).toHaveLength(10);
    expect(new Set(inventory.products.map((product) => product.productId)).size).toBe(10);
    expect(new Set(inventory.products.map((product) => product.name)).size).toBe(10);
  });

  it("does not promote directory cards into technical knowledge or execution", () => {
    expect(inventory.source.marketApplicability).toEqual([]);
    expect(inventory.source.revisionStatus).toBe("unknown");
    expect(inventory.products.every((product) =>
      product.directoryStatus === "manufacturer_listed" &&
      product.marketApplicability.length === 0 &&
      product.revisionStatus === "unknown" &&
      product.professionalReviewStatus === "not_reviewed" &&
      product.executionStatus === "not_executable"
    )).toBe(true);
  });

  it("links each product to exact registry sources and distinguishes valid from misdirected charts", () => {
    const registrySourceIds = new Set(registry.sources.map((source) => source.sourceId));
    expect(inventory.products.every((product) =>
      Array.isArray(product.evidenceSourceIds) &&
      product.evidenceSourceIds.length > 0 &&
      product.evidenceSourceIds.every((sourceId) => registrySourceIds.has(sourceId)) &&
      typeof product.technicalChartStatus === "string"
    )).toBe(true);

    expect(inventory.products.every((product) =>
      product.technicalSourceInventoryStatus === "partially_assessed" &&
      product.technicalKnowledgeRegistered === true
    )).toBe(true);

    const linkedChartProducts = inventory.products.filter((product) => product.technicalChartStatus === "linked_chart_registered");
    expect(linkedChartProducts.map((product) => product.productId).sort()).toEqual([
      "ELGON-PRO-10-MIN",
      "ELGON-PRO-GET-THE-COLOR",
      "ELGON-PRO-LUMINUANCE",
      "ELGON-PRO-MODA-STYLING",
      "ELGON-PRO-TONALIGHT"
    ].sort());
    expect(linkedChartProducts.every((product) =>
      product.technicalSourceInventoryStatus === "partially_assessed" &&
      product.technicalKnowledgeRegistered === true
    )).toBe(true);

    const dolce = inventory.products.find((product) => product.productId === "ELGON-PRO-GET-THE-COLOR-DOLCE");
    expect(dolce?.technicalChartStatus).toBe("locale_specific_chart_links_conflict");
    expect(dolce?.technicalKnowledgeRegistered).toBe(true);
    expect(dolce?.technicalGap).toContain("Moda&Styling");
    expect(dolce?.evidenceSourceIds).toContain("SRC-ELGON-GET-THE-COLOR-DOLCE-IT-PAGE");
    expect(dolce?.evidenceSourceIds).toContain("SRC-ELGON-GET-THE-COLOR-DOLCE-IT-CHART-PDF");
  });

  it("separates manufacturer-declared shade counts from enumerated shade-code coverage", () => {
    const expected = [
      ["ELGON-PRO-LUMINUANCE", 50, "CLM-LUMINUANCE-SHADE-COUNT", "SRC-ELGON-LUMINUANCE-EN-PAGE", "chart_labels_transcribed_unreviewed", 50, []],
      ["ELGON-PRO-TONALIGHT", 35, "CLM-TONALIGHT-SHADE-COUNT", "SRC-ELGON-TONALIGHT-EN-PAGE", "chart_labels_transcribed_unreviewed", 34, ["CLEAR SHINE"]],
      ["ELGON-PRO-GET-THE-COLOR", 74, "CLM-GET-COLOR-SHADE-COUNT", "SRC-ELGON-GET-THE-COLOR-EN-PAGE", "manufacturer_pdf_text_extracted_partial_unreviewed", 73, []],
      ["ELGON-PRO-GET-THE-COLOR-DOLCE", 54, "CLM-DOLCE-SHADE-COUNT", "SRC-ELGON-GET-THE-COLOR-DOLCE-EN-PAGE", "manufacturer_sales_tool_codes_transcribed_unreviewed", 54, []],
      ["ELGON-PRO-10-MIN", 36, "CLM-10MIN-SHADE-COUNT", "SRC-ELGON-10MIN-EN-PAGE", "page_labels_observed", 36, ["Neutral"]]
    ] as const;

    for (const [productId, count, claimId, sourceId, status, enumeratedCount, additionalVariants] of expected) {
      const product = inventory.products.find((item) => item.productId === productId);
      const shadeInventory = product?.shadeInventory;
      const claim = registry.claims.find((item) => item.claimId === claimId);
      const source = registry.sources.find((item) => item.sourceId === sourceId);

      expect(shadeInventory?.declaredCount).toBe(count);
      expect(shadeInventory?.countClaimId).toBe(claimId);
      expect(shadeInventory?.sourceId).toBe(sourceId);
      expect(shadeInventory?.enumerationStatus).toBe(status);
      expect(shadeInventory?.enumeratedCodeCount).toBe(enumeratedCount);
      expect(shadeInventory?.additionalNamedVariants).toEqual(additionalVariants);
      expect(claim?.reportedValue.shades).toBe(count);
      expect(claim?.supportingSourceIds).toContain(sourceId);
      expect(claim?.executionStatus).toBe("not_executable");
      expect(source?.authorityClass).toBe("manufacturer_primary");
    }
  });

  it("keeps the printed Moda&Styling inventory separate from the unresolved meaning of the 101-nuance page claim", () => {
    const moda = inventory.products.find((product) => product.productId === "ELGON-PRO-MODA-STYLING");
    expect(moda?.shadeInventory).toMatchObject({
      declaredCount: 101, enumeratedCodeCount: 95, enumeratedPrintedLabelCount: 101,
      auxiliaryLabelCount: 6, declaredNuanceInterpretation: "unresolved", structuralCountStatus: "reconciled"
    });
    const countConflict = registry.conflicts.find((item) => item.conflictId === "CNF-MODA-COUNT-001");
    expect(countConflict?.status).toBe("unresolved");
  });

  it("keeps all inventory records non-executable and market/revision scope unknown", () => {
    expect(inventory.products.every((product) =>
      product.marketApplicability.length === 0 &&
      product.revisionStatus === "unknown" &&
      product.professionalReviewStatus === "not_reviewed" &&
      product.executionStatus === "not_executable"
    )).toBe(true);
  });

  it("preserves locale-specific Dolce chart links without claiming chart-content verification", () => {
    const italianPage = registry.sources.find((source) =>
      source.sourceId === "SRC-ELGON-GET-THE-COLOR-DOLCE-IT-PAGE"
    );
    const italianChart = registry.sources.find((source) =>
      source.sourceId === "SRC-ELGON-GET-THE-COLOR-DOLCE-IT-CHART-PDF"
    );
    const historicalEnglishLink = registry.sources.find((source) =>
      source.sourceId === "SRC-ELGON-DOLCE-LINKED-MODA-CHART-PDF"
    );
    expect(italianPage).toMatchObject({
      url: "https://elgoncosmetic.com/products/get-the-color-dolce",
      authorityClass: "manufacturer_primary",
      marketApplicability: [],
      revisionStatus: "unknown"
    });
    expect(italianChart).toMatchObject({
      url: "https://cdn.shopify.com/s/files/1/0643/9390/4380/files/Get_The_Color_DOLCE_Cartella_Colore_Fotografica_Digitale_final.pdf?v=1674033483",
      productLine: "GET THE COLOR DOLCE",
      artifactSha256: null,
      pageCount: null,
      verificationStatus: "unverified",
      marketApplicability: [],
      revisionStatus: "unknown",
      linkedFromSourceId: "SRC-ELGON-GET-THE-COLOR-DOLCE-IT-PAGE"
    });
    expect(historicalEnglishLink?.url).toContain("Moda_Styling");
    expect(historicalEnglishLink?.productLine).toBe("Moda&Styling");
  });
  it("links Dolce code enumeration to the official sales-tool source without upgrading chart or execution gates", () => {
    const product = inventory.products.find((item) => item.productId === "ELGON-PRO-GET-THE-COLOR-DOLCE");
    const source = registry.sources.find((item) => item.sourceId === "SRC-ELGON-GET-THE-COLOR-DOLCE-EN-SALES-TOOL");
    const claim = registry.claims.find((item) => item.claimId === "CLM-DOLCE-SALES-TOOL-54-CODES");
    expect(product?.shadeInventory).toMatchObject({
      declaredCount: 54,
      enumerationStatus: "manufacturer_sales_tool_codes_transcribed_unreviewed",
      enumeratedCodeCount: 54,
      enumerationSourceId: "SRC-ELGON-GET-THE-COLOR-DOLCE-EN-SALES-TOOL",
      enumerationClaimId: "CLM-DOLCE-SALES-TOOL-54-CODES"
    });
    expect(source).toMatchObject({
      sourceType: "manufacturer_document",
      authorityClass: "manufacturer_primary",
      verificationStatus: "content_verified",
      artifactSha256: null,
      revisionStatus: "unknown",
      marketApplicability: []
    });
    expect(claim).toMatchObject({
      executionStatus: "not_executable",
      scope: { market: null },
      verification: {
        freshnessStatus: "unknown",
        marketStatus: "not_established",
        professionalStatus: "not_reviewed"
      }
    });
    expect(product?.technicalChartStatus).toBe("locale_specific_chart_links_conflict");
    expect(product?.executionStatus).toBe("not_executable");
  });

  it("keeps the ambiguous GET THE COLOR PDF token unresolved", () => {
    const product = inventory.products.find((item) => item.productId === "ELGON-PRO-GET-THE-COLOR");
    const claim = registry.claims.find((item) => item.claimId === "CLM-GET-COLOR-CHART-LABEL-EXTRACTION");
    expect(product?.shadeInventory).toMatchObject({
      declaredCount: 74,
      enumerationStatus: "manufacturer_pdf_text_extracted_partial_unreviewed",
      enumeratedCodeCount: 73,
      enumeratedPrintedLabelCount: 74,
      unresolvedPrintedLabels: ["102"],
      enumerationSourceId: "SRC-ELGON-GET-THE-COLOR-COLOR-CHART-PDF",
      enumerationClaimId: "CLM-GET-COLOR-CHART-LABEL-EXTRACTION"
    });
    expect(claim).toMatchObject({
      executionStatus: "not_executable",
      reportedValue: { printedLabelCount: 74, unambiguousShadeCodeCount: 73, unresolvedPrintedLabels: ["102"] },
      verification: { claimStatus: "research_candidate", exactnessStatus: "partial_match", marketStatus: "not_established", professionalStatus: "not_reviewed" }
    });
  });

  it("registers I | LIGHT as a separate direct-color line without inventing shade codes", () => {
    const line = inventory.additionalOfficialColorLines.find((item) => item.lineId === "ELGON-DIRECT-I-LIGHT");
    expect(line).toMatchObject({
      name: "I | LIGHT",
      category: "direct_color",
      declaredShadeCount: 16,
      shadeBreakdown: { colorfulShades: 13, filters: 3 },
      shadeEnumerationStatus: "count_only",
      enumeratedCodeCount: 0,
      marketApplicability: [],
      revisionStatus: "unknown",
      professionalReviewStatus: "not_reviewed",
      executionStatus: "not_executable"
    });
    const source = registry.sources.find((item) => item.sourceId === "SRC-ELGON-I-LIGHT-EN-PAGE");
    expect(source).toMatchObject({
      sourceType: "manufacturer_product_page",
      authorityClass: "manufacturer_primary",
      verificationStatus: "content_verified",
      marketApplicability: [],
      revisionStatus: "unknown"
    });
    expect(registry.claims.filter((claim) => claim.scope.productLine === "I | LIGHT")).toHaveLength(5);
    expect(registry.claims.filter((claim) => claim.scope.productLine === "I | LIGHT").every((claim) => claim.executionStatus === "not_executable")).toBe(true);
  });

});
