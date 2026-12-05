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
    expect(dolce?.technicalChartStatus).toBe("wrong_product_chart_link");
    expect(dolce?.technicalKnowledgeRegistered).toBe(false);
    expect(dolce?.technicalGap).toContain("Moda&Styling");
  });
});
