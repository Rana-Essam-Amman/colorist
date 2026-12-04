import { describe, expect, it } from "vitest";
import { APPROVED_FOR_FORMULA_EXECUTION } from "./experimental-formula-engine";
import { evaluateReel7MaterialsAndTechnique } from "./reel7-materials-ambre-balayage";

describe("Elgon Reel 7 material, technique, oxidant and brand evidence AWR-220–223", () => {
  it("blocks material calculation and Ambre/Balayage procedures without inventing inputs", () => {
    const result = evaluateReel7MaterialsAndTechnique();

    expect(result.materials).toEqual({
      status: "BLOCKED_UNKNOWN",
      formula: null,
      weights: null,
      grams: null,
      calculationBasis: null,
    });
    expect(result.techniques).toEqual([
      {
        name: "Ambre",
        status: "BLOCKED_UNKNOWN",
        applicationSteps: null,
        weights: null,
        processingTime: null,
      },
      {
        name: "Balayage",
        status: "BLOCKED_UNKNOWN",
        applicationSteps: null,
        weights: null,
        processingTime: null,
      },
    ]);
    expect(result.trace.map(({ rule }) => rule)).toEqual([
      "AWR-220", "AWR-221", "AWR-222", "AWR-223",
    ]);
    expect(result.trace.every((step) =>
      Object.keys(step).sort().join(",") === "detail,rule,step")).toBe(true);
    expect(result.executionAuthorized).toBe(false);
    expect(APPROVED_FOR_FORMULA_EXECUTION).toBe(false);
  });

  it("records both reel oxidant inputs without selection or AWR-017 handoff and blocks C.D.C transfer", () => {
    const result = evaluateReel7MaterialsAndTechnique();

    expect(result.oxidant.inputs).toEqual([
      { percent: 6, vol: 20, source: "REEL", inputOnly: true },
      { percent: 9, vol: 30, source: "REEL", inputOnly: true },
    ]);
    expect(result.oxidant.selected).toBeNull();
    expect(result.oxidant.compatibilityStatus).toBe("BLOCKED_UNKNOWN");
    expect(result.oxidant.passedToAwr017).toBe(false);
    expect(result.oxidant.grams).toBeNull();
    expect(result.brandBoundary).toEqual({
      reelBrands: ["C.D.C", "Elgon"],
      projectBrand: "Elgon",
      status: "BLOCKED_UNKNOWN",
      cdcRulesTransferred: false,
      catalogsMixed: false,
    });
    expect(result.trace.map(({ rule }) => rule)).toEqual(["AWR-220", "AWR-221", "AWR-222", "AWR-223"]);
    expect(result.trace.every((step) =>
      Object.keys(step).sort().join(",") === "detail,rule,step")).toBe(true);
    expect(result.trace.map(({ step }) => step)).toEqual([1, 2, 3, 4]);
    expect(result.executionAuthorized).toBe(false);
    expect(APPROVED_FOR_FORMULA_EXECUTION).toBe(false);
  });
});
