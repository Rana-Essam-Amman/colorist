import { describe, expect, it } from "vitest";
import inventory from "../../data/elgon/10min/page-shade-inventory.json" with { type: "json" };
import registry from "../../data/elgon/evidence/initial-registry.json" with { type: "json" };

const expectedShadeCodes = [
  "3",
  "4",
  "4CHO",
  "5.1",
  "5.3",
  "5.4",
  "5.77",
  "5",
  "5CHO",
  "5MK",
  "6.1",
  "6.4",
  "6.23",
  "6.55",
  "6",
  "6CHO",
  "7.1",
  "7.3",
  "7.23",
  "7.44",
  "7.48",
  "7.82",
  "7",
  "7CHO",
  "7MK",
  "8.1",
  "8.23",
  "8.38",
  "8.43",
  "8",
  "8MK",
  "9.1",
  "9.3",
  "9",
  "10.1",
  "10.3"
];

describe("Elgon 10 MIN page-level shade inventory", () => {
  it("uses the exact registered official product-page source", () => {
    const source = registry.sources.find((item) => item.sourceId === inventory.source.sourceId);
    expect(source?.url).toBe("https://elgoncosmetic.com/en/products/10min");
    expect(source?.productLine).toBe("10 MIN");
    expect(source?.authorityClass).toBe("manufacturer_primary");
    expect(source?.marketApplicability).toEqual([]);
    expect(source?.revisionStatus).toBe("unknown");
  });

  it("preserves the declared 36-shades-plus-Neutral count without merging the extra variant", () => {
    expect(inventory.declaredInventory.shadeCount).toBe(36);
    expect(inventory.declaredInventory.additionalNamedVariant).toBe("Neutral");
    expect(inventory.shades).toHaveLength(36);
    expect(inventory.shades.map((shade) => shade.shadeCode)).toEqual(expectedShadeCodes);
    expect(new Set(inventory.shades.map((shade) => shade.shadeCode)).size).toBe(36);
    expect(inventory.additionalVariantLabels).toEqual([
      expect.objectContaining({
        printedLabel: "0.0",
        mappedProductName: "Neutral",
        relationshipToNeutral: "confirmed_by_linked_chart",
        linkedChartSourceId: "SRC-ELGON-10MIN-COLOR-CHART-PDF"
      })
    ]);
  });

  it("does not invent shade families or promote page labels into technical instructions", () => {
    expect(inventory.shades.every((shade) =>
      shade.family === "UNKNOWN" &&
      shade.verificationStatus === "page_label_observed" &&
      shade.executionStatus === "not_executable"
    )).toBe(true);
    expect(inventory.governance.sourceMarket).toBe("not_established");
    expect(inventory.governance.revisionStatus).toBe("unknown");
    expect(inventory.governance.professionalReviewStatus).toBe("not_reviewed");
    expect(inventory.governance.formulaGenerationAllowed).toBe(false);
    expect(inventory.governance.chemicalExecutionAllowed).toBe(false);
  });
});
