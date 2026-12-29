import { describe, expect, it } from "vitest";
import { deriveEmployeeInputZones, type EmployeeInputZoneValues } from "../../src/app/employee-input-model.js";

describe("legacy Employee roots/lengths characterization", () => {
  it("preserves shared target defaults, explicit lengths overrides, independent formulas and timers", () => {
    const roots: EmployeeInputZoneValues = {
      serviceType: "DYE", hairHistory: "NATURAL", currentShadeCode: "5/3",
      greyPercentage: 0, porosity: "NORMAL", weight: 30, hairCondition: "HEALTHY",
    };
    const lengths: EmployeeInputZoneValues = {
      serviceType: "DYE", hairHistory: "PREVIOUSLY_COLORED", unwantedReflection: "NONE",
      currentShadeCode: "7/3", greyPercentage: 0, porosity: "NORMAL", weight: 60,
      hairCondition: "HEALTHY",
    };
    const result = deriveEmployeeInputZones({
      serviceType: "DYE", targetLevel: "6.5", targetReflection: "/85",
      lengthsTargetLevel: "8", lengthsTargetReflection: "/3",
    }, roots, lengths);

    expect(result.executionReady).toBe(true);
    if (!result.executionReady) throw new Error("Legacy wrapper must retain its accepted two-zone result.");
    expect(result.roots.formula.map(({ code, fraction, grams }) => [code, fraction, grams]))
      .toEqual([["6/85", { numerator: 1, denominator: 2 }, 15], ["7/85", { numerator: 1, denominator: 2 }, 15]]);
    expect(result.lengths.formula.map(({ code, grams }) => [code, grams])).toEqual([["8/3", 60]]);
    expect(result.roots.processingTimeMin).toBe(20);
    expect(result.roots.processingTimeMax).toBe(20);
    expect(result.roots.processingCheckpointMinutes).toBe(15);
    expect(result.lengths.processingTimeMin).toBe(20);
    expect(result.lengths.processingTimeMax).toBe(20);
    expect(result.lengths.processingCheckpointMinutes).toBe(15);
    expect(result.totalDyeGrams).toBe(90);
    expect(result.executionReady).toBe(true);
    expect(result.roots.developerGramsConfirmed).toBeNull();
    expect(result.lengths.developerGramsConfirmed).toBeNull();
    expect(result.roots.approvedForFormulaExecution).toBe(false);
    expect(result.lengths.approvedForFormulaExecution).toBe(false);
  });

  it("continues to apply the shared target to lengths when no lengths override is supplied", () => {
    const roots: EmployeeInputZoneValues = {
      serviceType: "DYE", hairHistory: "NATURAL", currentShadeCode: "5/3",
      greyPercentage: 0, porosity: "NORMAL", weight: 30,
    };
    const lengths: EmployeeInputZoneValues = {
      serviceType: "DYE", hairHistory: "PREVIOUSLY_COLORED", unwantedReflection: "NONE",
      currentShadeCode: "7/3", greyPercentage: 0, porosity: "NORMAL", weight: 60,
    };
    const result = deriveEmployeeInputZones({ serviceType: "DYE", targetLevel: "6.5", targetReflection: "/85" }, roots, lengths);
    expect(result.executionReady).toBe(true);
    if (!result.executionReady) throw new Error("Legacy shared target must remain valid.");
    expect(result.lengths.formula.map(({ code, grams }) => [code, grams])).toEqual([["6/85", 30], ["7/85", 30]]);
  });
});
