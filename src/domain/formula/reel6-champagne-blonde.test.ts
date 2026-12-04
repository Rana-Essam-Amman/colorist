import { describe, expect, it } from "vitest";
import catalog from "../../../data/elgon/italy/moda-styling-shade-classification.json";
import { classifyModaStylingShadeCode } from "./moda-styling-shade-classification";
import {
  APPROVED_FOR_FORMULA_EXECUTION,
  evaluateExperimentalFormula,
} from "./experimental-formula-engine";
import { evaluateReel6ChampagneBlonde } from "./reel6-champagne-blonde";
import { evaluateReel7MaterialsAndTechnique } from "./reel7-materials-ambre-balayage";
import { evaluateReel8JoGandomi } from "./reel8-jo-gandomi";

describe("Elgon Reel 6 Champagne Blonde rules AWR-210–AWR-214", () => {
  it("preserves exact BASE 10 and formula-code evidence while ratio and oxidant remain blocked", () => {
    const result = evaluateReel6ChampagneBlonde();
    const allCatalogCodes = [
      ...catalog.naturalShadeCodes,
      ...catalog.fashionShadeCodes,
      ...catalog.specialFamilies.ultraBlondes,
      ...catalog.specialFamilies.nonAwr001,
    ];

    expect(catalog.naturalShadeCodes).toContain("10");
    expect(catalog.fashionShadeCodes).toContain("10/23");
    expect(allCatalogCodes).not.toContain("10/3");
    expect(allCatalogCodes).not.toContain("11/1");

    expect(result.base).toEqual({ code: "10", status: "VERIFIED_INPUT" });
    expect(result.formulaCodes).toEqual([
      { code: "10/3", status: "BLOCKED_UNKNOWN" },
      { code: "11/1", status: "BLOCKED_UNKNOWN" },
    ]);
    expect(result.mixRatio).toEqual({
      status: "BLOCKED_UNKNOWN", value: null, source: null,
    });
    expect(result.oxidant).toEqual({
      status: "BLOCKED_UNKNOWN", source: null, percent: null, grams: null,
    });
    expect(result.evidenceDecisions.filter(({ rule }) => rule === "AWR-211"))
      .toHaveLength(2);
    expect(result.trace.map(({ rule }) => rule)).toEqual([
      "AWR-210", "AWR-211", "AWR-211", "AWR-212", "AWR-213", "AWR-214",
    ]);
    expect(result.trace.every((step) =>
      Object.keys(step).sort().join(",") === "detail,rule,step")).toBe(true);
    expect(result.trace.map(({ step }) => step)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(result.executionAuthorized).toBe(false);
    expect(APPROVED_FOR_FORMULA_EXECUTION).toBe(false);
  });

  it("records Champagne Blonde as name-only and serializes both actual runtime traces", () => {
    const reelResult = evaluateReel6ChampagneBlonde();
    const reel7Result = evaluateReel7MaterialsAndTechnique();
    const reel8Result = evaluateReel8JoGandomi();
    const shadeClassification = classifyModaStylingShadeCode("7.1");
    if (shadeClassification.status !== "KNOWN") {
      throw new Error("Expected source-listed Elgon shade 7.1 for the engine trace fixture");
    }

    const engineResult = evaluateExperimentalFormula({
      naturalLevel: "5",
      whiteHairPercentage: 30,
      desiredLevel: "7",
      tone: "7.1",
      shadeClass: shadeClassification.shadeClass,
      totalDyeGrams: 60,
      unwantedUndertone: "ORANGE",
      correctorIntensity: "MEDIUM",
      safetyBoundaries: {
        hairCondition: "HEALTHY",
        lastColorDate: "2026-11-30",
        assessmentDate: "2026-12-03",
        moisture: "NORMAL",
        unwantedHue: "ORANGE",
        selectedCorrector: "BLUE",
      },
      shampooCorrection: {
        brand: "ELGON",
        currentHairHue: "ORANGE",
        targetFinish: "PLATINUM",
        inci: "AQUA, ACID BLUE 9, ACID VIOLET 43",
        ingredientEvidence: "PACKAGE_LABEL",
        pigmentStrength: "STANDARD",
      },
      greyCoverage: {
        distribution: "SCATTERED",
        applicationHairState: "DRY",
        applicationDurationMinutes: 35,
        resistantGrey: false,
        previouslyBlackColored: false,
      },
    });

    const engineTrace = engineResult.formula?.trace;
    if (!engineTrace) throw new Error("Expected the formula engine runtime trace");

    expect(reelResult.claimedResult).toEqual({
      name: "Champagne Blonde",
      status: "BLOCKED_UNKNOWN",
      displayColor: null,
      basis: "NAME_ONLY",
    });
    expect(reelResult.evidenceDecisions.find(({ rule }) => rule === "AWR-214"))
      .toMatchObject({ status: "BLOCKED_UNKNOWN" });
    expect(reelResult.claimedResult.displayColor).toBeNull();
    expect(reelResult.executionAuthorized).toBe(false);
    expect(engineResult.approvedForFormulaExecution).toBe(false);
    expect(APPROVED_FOR_FORMULA_EXECUTION).toBe(false);

    expect(engineTrace[11]).toMatchObject({ step: 12, rule: "AWR-019" });
    expect(engineTrace.some(({ rule }) => rule === "AWR-061")).toBe(true);
    expect(engineTrace.some(({ rule }) => rule === "AWR-142")).toBe(true);
    expect(engineTrace.every((step) =>
      Object.keys(step).sort().join(",") === "detail,rule,step")).toBe(true);
    expect(engineTrace.map(({ step }) => step)).toEqual(
      Array.from({ length: engineTrace.length }, (_, index) => index + 1),
    );
    expect(reelResult.trace.every((step) =>
      Object.keys(step).sort().join(",") === "detail,rule,step")).toBe(true);
    expect(reelResult.trace.map(({ step }) => step)).toEqual([1, 2, 3, 4, 5, 6]);

    // The arrays are passed through unchanged from their respective runtime evaluators.
    expect(reel7Result.trace.map(({ rule }) => rule)).toEqual([
      "AWR-220", "AWR-221", "AWR-222", "AWR-223",
    ]);
    expect(reel7Result.trace.every((step) =>
      Object.keys(step).sort().join(",") === "detail,rule,step")).toBe(true);
    expect(reel7Result.trace.map(({ step }) => step)).toEqual([1, 2, 3, 4]);

    const traceOutput = {
      engineTrace,
      reelEvidenceTrace: reelResult.trace,
      reel7EvidenceTrace: reel7Result.trace,
      reel8EvidenceTrace: reel8Result.trace,
    };
    const serializedTrace = JSON.stringify(traceOutput);
    const serializedRuntimeTrace = JSON.parse(serializedTrace) as typeof traceOutput;
    expect(serializedRuntimeTrace).toEqual(traceOutput);
    expect(serializedRuntimeTrace.engineTrace[11]).toMatchObject({ step: 12, rule: "AWR-019" });
    expect(serializedRuntimeTrace.reelEvidenceTrace.every((step) =>
      Object.keys(step).sort().join(",") === "detail,rule,step")).toBe(true);
    expect(serializedRuntimeTrace.reel7EvidenceTrace.map(({ rule }) => rule)).toEqual([
      "AWR-220", "AWR-221", "AWR-222", "AWR-223",
    ]);
    expect(serializedRuntimeTrace.reel7EvidenceTrace.every((step) =>
      Object.keys(step).sort().join(",") === "detail,rule,step")).toBe(true);
    expect(serializedRuntimeTrace.reel8EvidenceTrace.map(({ rule }) => rule)).toEqual([
      "AWR-230", "AWR-231", "AWR-231", "AWR-232", "AWR-233", "AWR-234",
    ]);
    expect(serializedRuntimeTrace.reel8EvidenceTrace.every((step) =>
      Object.keys(step).sort().join(",") === "detail,rule,step")).toBe(true);
    expect(serializedRuntimeTrace.reel8EvidenceTrace.map(({ step }) => step)).toEqual([1, 2, 3, 4, 5, 6]);

    console.log("ENGINE_TRACE_OUTPUT_BEGIN");
    console.log(serializedTrace);
    console.log("ENGINE_TRACE_OUTPUT_END");
  });
});
