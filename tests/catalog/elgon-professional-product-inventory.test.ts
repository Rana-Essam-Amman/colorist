import { describe, expect, it } from "vitest";
import inventory from "../../data/elgon/professional-product-inventory.json" with { type: "json" };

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

  it("keeps the existing Moda&Styling technical workstream distinct from unassessed products", () => {
    const moda = inventory.products.find((product) => product.productId === "ELGON-PRO-MODA-STYLING");
    const otherProducts = inventory.products.filter((product) => product.productId !== "ELGON-PRO-MODA-STYLING");
    expect(moda?.technicalSourceInventoryStatus).toBe("partially_assessed");
    expect(moda?.technicalKnowledgeRegistered).toBe(true);
    expect(otherProducts.every((product) =>
      product.technicalSourceInventoryStatus === "not_assessed" &&
      product.technicalKnowledgeRegistered === false
    )).toBe(true);
  });
});
