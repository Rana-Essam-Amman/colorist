import { describe, expect, it } from "vitest";
import { APPROVED_FOR_FORMULA_EXECUTION } from "./experimental-formula-engine";
import { evaluateReel8JoGandomi } from "./reel8-jo-gandomi";

describe("Elgon Reel 8 Jo Gandomi evidence AWR-230–234", () => {
  it("checks base 8 and both formula codes independently, preserving equal-parts reel wording", () => {
    const result = evaluateReel8JoGandomi();

    expect(result.base).toMatchObject({
      code: "8",
      status: "VERIFIED_INPUT",
      productLine: "Moda&Styling",
      market: "IT",
      family: "Naturals",
      evidenceScope: "INSPECTED_CATALOG_ONLY",
      inferredFromLevel: false,
    });
    expect(result.formulaCodes).toEqual([
      expect.objectContaining({ code: "10/11", status: "BLOCKED_UNKNOWN", family: null }),
      expect.objectContaining({ code: "10/112", status: "VERIFIED_INPUT", family: "Toners" }),
    ]);
    expect(result.mixRatio).toEqual({
      status: "VERIFIED_INPUT",
      value: "أجزاء متساوية",
      source: "REEL",
      unit: "parts",
      normalizedRatio: null,
      totalWeight: null,
    });
    expect(result.trace.map(({ rule }) => rule)).toEqual([
      "AWR-230", "AWR-231", "AWR-231", "AWR-232", "AWR-233", "AWR-234",
    ]);
    expect(result.trace.every((step) =>
      Object.keys(step).sort().join(",") === "detail,rule,step")).toBe(true);
    expect(result.trace.map(({ step }) => step)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(result.executionAuthorized).toBe(false);
    expect(APPROVED_FOR_FORMULA_EXECUTION).toBe(false);
  });

  it("preserves 5 ml copper as reel-only and blocks its code, function, and named result", () => {
    const result = evaluateReel8JoGandomi();

    expect(result.copper).toEqual({
      quantity: { value: 5, unit: "ml", source: "REEL", inputOnly: true },
      code: { value: null, status: "BLOCKED_UNKNOWN" },
      function: {
        reelClaims: ["معادلة الأزرق", "إضافة لمعان", "لا تؤثر على اللون النهائي"],
        status: "BLOCKED_UNKNOWN",
        elgonEquation: null,
        rgbLab: null,
      },
    });
    expect(result.claimedResult).toEqual({
      name: "Jo Gandomi",
      description: "أشقر قمحي",
      status: "BLOCKED_UNKNOWN",
      basis: "NAME_ONLY",
      displayColor: null,
      rgbLab: null,
      simulatedSwatch: false,
    });
    expect(result.executionAuthorized).toBe(false);
    expect(APPROVED_FOR_FORMULA_EXECUTION).toBe(false);
  });
});
