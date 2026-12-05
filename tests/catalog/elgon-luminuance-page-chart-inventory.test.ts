import { describe, expect, it } from "vitest";
import inventory from "../../data/elgon/luminuance/page-chart-inventory.json" with { type: "json" };
import products from "../../data/elgon/professional-product-inventory.json" with { type: "json" };

const expectedCodes = [
  "1",
  "3",
  "4",
  "5",
  "6",
  "7",
  "8",
  "9",
  "10",
  "1.1",
  "5.1",
  "6.01",
  "7.01",
  "6.1",
  "7.1",
  "8.1",
  "9.1",
  "GR 3",
  "GR 4",
  "GR 5",
  "GR 6",
  "5.4",
  "6.3",
  "7.3",
  "8.3",
  "9.3",
  "10.3",
  "7.27",
  "8.27",
  "9.27",
  "10.27",
  "7.44",
  "8.4",
  "5.5",
  "6.55",
  "5.6",
  "5.7",
  "10.71",
  "10.72",
  "4.81",
  "5.8",
  "6.8",
  "7.8",
  "7.81",
  "7.83",
  "5.83",
  "11.0",
  "11.1",
  "101",
  "123"
];

describe("Elgon LUMINUANCE manufacturer chart label inventory", () => {
  it("preserves all 50 printed labels exactly and without duplicates", () => {
    expect(inventory.declaredShadeCount).toBe(50);
    expect(inventory.enumeratedPrintedLabels).toBe(50);
    expect(inventory.entries.map((entry) => entry.printedCode)).toEqual(expectedCodes);
    expect(new Set(inventory.entries.map((entry) => entry.printedCode)).size).toBe(50);
    expect(inventory.countReconciliationStatus).toBe("count_matches_transcribed_labels");
  });

  it("keeps every entry traceable, unreviewed, and non-executable", () => {
    expect(inventory.source.sourceId).toBe("SRC-ELGON-LUMINUANCE-COLOR-CHART-PDF");
    expect(inventory.source.manufacturerPageSourceId).toBe("SRC-ELGON-LUMINUANCE-EN-PAGE");
    expect(inventory.source.pageCount).toBe(1);
    expect(inventory.source.artifactSha256).toBeNull();
    expect(inventory.source.revisionStatus).toBe("unknown");
    expect(inventory.transcriptionStatus).toBe("assistant_transcribed_unreviewed");
    expect(inventory.professionalReviewStatus).toBe("not_reviewed");
    expect(inventory.entries.every((entry) =>
      entry.sourceLocator.page === 1 &&
      entry.reviewStatus === "not_reviewed" &&
      entry.executionStatus === "not_executable"
    )).toBe(true);
    expect(inventory.marketApplicability).toEqual([]);
  });

  it("does not promote chart labels into chemical formula inputs", () => {
    expect(inventory.entries.every((entry) =>
      entry.printedName === null &&
      entry.entryClassification === "shade_or_toner_label_unclassified"
    )).toBe(true);
    const luminuance = products.products.find((product) => product.productId === "ELGON-PRO-LUMINUANCE");
    expect(luminuance?.shadeInventory?.enumeratedCodeCount).toBe(50);
    expect(luminuance?.shadeInventory?.enumerationDatasetId).toBe(inventory.datasetId);
    expect(luminuance?.shadeInventory?.transcriptionReviewStatus).toBe("not_reviewed");
    expect(luminuance?.executionStatus).toBe("not_executable");
  });
});
