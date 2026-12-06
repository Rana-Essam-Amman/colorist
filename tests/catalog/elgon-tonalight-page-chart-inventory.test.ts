import { describe, expect, it } from "vitest";
import chart from "../../data/elgon/tonalight/page-chart-inventory.json" with { type: "json" };
import products from "../../data/elgon/professional-product-inventory.json" with { type: "json" };

const expectedLabels = [
  "1",
  "3",
  "4",
  "5",
  "5.87",
  "7.8",
  "CLEAR SHINE",
  "6.3",
  "8.31",
  "10.3",
  "9.13",
  "10.23",
  "9.2",
  "7.38",
  "10.21",
  "6.4",
  "7.44",
  "9.04",
  "6.55",
  "5.5",
  "6.1",
  "8.1",
  "9.01",
  "9.11",
  "9.17",
  "10.17",
  "10.7",
  "6.7",
  "5.6",
  "4.7",
  "10.1",
  "6",
  "7",
  "8",
  "9"
];
const expectedCodes = [
  "1",
  "3",
  "4",
  "5",
  "5.87",
  "7.8",
  "6.3",
  "8.31",
  "10.3",
  "9.13",
  "10.23",
  "9.2",
  "7.38",
  "10.21",
  "6.4",
  "7.44",
  "9.04",
  "6.55",
  "5.5",
  "6.1",
  "8.1",
  "9.01",
  "9.11",
  "9.17",
  "10.17",
  "10.7",
  "6.7",
  "5.6",
  "4.7",
  "10.1",
  "6",
  "7",
  "8",
  "9"
];

describe("Elgon TONALIGHT manufacturer chart label inventory", () => {
  it("preserves all 35 printed labels and separates the named Clear Shine variant", () => {
    expect(chart.declaredShadeCount).toBe(35);
    expect(chart.enumeratedPrintedLabelCount).toBe(35);
    expect(chart.entries.map((entry) => entry.printedLabel)).toEqual(expectedLabels);
    expect(chart.entries.filter((entry) => entry.entryClassification === "shade_code").map((entry) => entry.printedLabel)).toEqual(expectedCodes);
    expect(chart.entries.filter((entry) => entry.entryClassification === "named_non_code_chart_variant").map((entry) => entry.printedLabel)).toEqual(["CLEAR SHINE"]);
    expect(new Set(chart.entries.map((entry) => entry.printedLabel)).size).toBe(35);
    expect(chart.enumeratedShadeCodeCount).toBe(34);
  });

  it("preserves source and non-executable review boundaries", () => {
    expect(chart.source.sourceId).toBe("SRC-ELGON-TONALIGHT-COLOR-CHART-PDF");
    expect(chart.source.pageCount).toBe(1);
    expect(chart.source.artifactSha256).toBeNull();
    expect(chart.source.revisionStatus).toBe("unknown");
    expect(chart.transcriptionStatus).toBe("assistant_transcribed_unreviewed");
    expect(chart.professionalReviewStatus).toBe("not_reviewed");
    expect(chart.marketApplicability).toEqual([]);
    expect(chart.entries.every((entry) => entry.reviewStatus === "not_reviewed" && entry.executionStatus === "not_executable")).toBe(true);
    const product = products.products.find((item) => item.productId === "ELGON-PRO-TONALIGHT");
    expect(product?.shadeInventory?.enumeratedCodeCount).toBe(34);
    expect(product?.shadeInventory?.enumeratedPrintedLabelCount).toBe(35);
    expect(product?.shadeInventory?.additionalNamedVariants).toEqual(["CLEAR SHINE"]);
    expect(product?.executionStatus).toBe("not_executable");
  });
});
