import { describe, expect, it } from "vitest";
import { deriveEmployeeInputZone, deriveEmployeeInputZones, type EmployeeInputZoneValues } from "../../src/app/employee-input-model.js";

describe("legacy Employee roots/lengths characterization", () => {
  it("exposes the same canonical one-zone Employee path used by the legacy wrapper", () => {
    const roots: EmployeeInputZoneValues = {
      serviceType: "DYE", hairHistory: "NATURAL", currentShadeCode: "5/3",
      greyPercentage: 0, porosity: "NORMAL", weight: 30, hairCondition: "HEALTHY",
    };
    const result = deriveEmployeeInputZone("الجذور", roots, "6.5", "/85");
    expect(result.status).toBe("DERIVED_FRACTIONAL_LEVEL");
    expect(result.formula).not.toBeNull();
    expect(result.formula?.reduce((sum, part) => sum + (part.grams ?? 0), 0)).toBe(30);
    expect(result.processingTimeMin).toBe(20);
    expect(result.processingTimeMax).toBe(20);
    expect(result.processingCheckpointMinutes).toBe(15);
    expect(result.developerGramsConfirmed).toBeNull();
    expect(result.approvedForFormulaExecution).toBe(false);
  });

  it("preserves shared target defaults, explicit lengths override and the existing previously-colored lift consultation", () => {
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

    expect(result.executionReady).toBe(false);
    if (result.executionReady) throw new Error("Legacy wrapper must preserve the existing consultation gate for previously colored hair lifted to level 8.");
    expect(result.blockedZones.map(({ zone, status }) => [zone, status]))
      .toEqual([["الأطوال", "NEEDS LIGHTENING ASSESSMENT"]]);
    expect(result.zoneTraces.map(({ zone }) => zone)).toEqual(["الجذور", "الأطوال"]);
    expect(result.totalDyeGrams).toBeNull();
    expect(result.totalOxidantGrams).toBeNull();
    expect(result.productTotals).toBeNull();
    expect(result.oxidantTotals).toBeNull();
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
