import { describe, expect, it } from "vitest";
import { deriveManualBatchBreakdown } from "../../src/domain/formula/manual-batch.js";

describe("manual batch quantity", () => {
  it("does not produce any quantity before the stylist enters a total", () => {
    expect(deriveManualBatchBreakdown(null, 1)).toBeNull();
    expect(deriveManualBatchBreakdown(0, 1)).toBeNull();
  });

  it("splits a staff-entered 60g total into 30g colour and 30g developer at 1:1", () => {
    expect(deriveManualBatchBreakdown(60, 1)).toEqual({
      totalMixGrams: 60,
      colorGrams: 30,
      developerGrams: 30
    });
  });

  it("uses the selected 1:2 ratio without estimating the requested total", () => {
    expect(deriveManualBatchBreakdown(60, 2)).toEqual({
      totalMixGrams: 60,
      colorGrams: 20,
      developerGrams: 40
    });
  });
});
