import { describe, expect, it } from "vitest";
import { deriveEmployeeInput } from "../../src/app/employee-input-model.js";
import { currentShadeOptions, targetLevelOptions, targetReflectionOptions } from "../../src/app/employee-input-catalog.js";
import catalog from "../../data/elgon/italy/moda-styling.catalog.json";
import { createIdleProcessingTimer } from "../../src/domain/timer/processing-timer.js";

const base = {
  currentShadeCode: "5/3",
  targetLevel: "6.5",
  targetReflection: "NATURAL",
  greyPercentage: 0,
  porosity: "NORMAL" as const,
};

describe("employee input presentation adapter", () => {
  it("limits shade selectors to catalog entries and fractional levels to adjacent natural levels", () => {
    const catalogCodes = new Set(catalog.entries.filter((entry) => entry.entryType === "shade").map((entry) => entry.code));
    expect(currentShadeOptions.every((option) => catalogCodes.has(option.code))).toBe(true);
    expect(targetLevelOptions).toContain("6.5");
    expect(targetReflectionOptions.some((option) => option.value === "/85")).toBe(true);
    expect(targetReflectionOptions.some((option) => option.value === "/82")).toBe(false);
  });

  it("sets the manual 35-minute timer check at its midpoint", () => {
    const timer = createIdleProcessingTimer(35, 17.5);
    expect(timer.durationSeconds).toBe(2100);
    expect(timer.checkAtElapsedSeconds).toBe(1050);
  });

  it("uses the existing engine result for catalog natural fractions and converts the staff-entered weight", () => {
    const result = deriveEmployeeInput(base, 60);
    expect(result.status).toBe("DERIVED_FRACTIONAL_LEVEL");
    expect(result.formula?.map((part) => [part.code, part.grams])).toEqual([["6", 30], ["7", 30]]);
    expect(result.approvedForFormulaExecution).toBe(false);
  });

  it("blocks rather than showing natural codes for a requested brown-red reflection", () => {
    const result = deriveEmployeeInput({ ...base, targetReflection: "/85" }, 60);
    expect(result.status).toBe("BLOCKED - NO VALID DERIVATION");
    expect(result.formula).toBeNull();
  });

  it("uses the existing /00 result for grey only when /00 is selected", () => {
    const result = deriveEmployeeInput({ ...base, greyPercentage: 30, targetReflection: "/00" }, 60);
    expect(result.status).toBe("DERIVED_FRACTIONAL_LEVEL");
    expect(result.formula?.map((part) => part.code)).toEqual(["6/00", "7/00"]);
  });

  it("blocks an unselected porosity instead of assuming normal", () => {
    const result = deriveEmployeeInput({ ...base, porosity: "UNKNOWN" }, 60);
    expect(result.status).toBe("BLOCKED - NO VALID DERIVATION");
    expect(result.formula).toBeNull();
  });

  it("accepts natural fractional levels with high or low porosity without adjusting the natural mix", () => {
    for (const porosity of ["HIGH", "LOW"] as const) {
      const result = deriveEmployeeInput({ ...base, porosity }, 60);
      expect(result.status).toBe("DERIVED_FRACTIONAL_LEVEL");
      expect(result.formula?.map((part) => [part.code, part.grams])).toEqual([
        ["6", 30],
        ["7", 30],
      ]);
      expect(result.approvedForFormulaExecution).toBe(false);
    }
  });

  it("returns NOT IN CATALOG when the requested reflection pair is not catalogued", () => {
    const result = deriveEmployeeInput({ ...base, targetReflection: "/82", targetLevel: "6.5" }, 60);
    expect(result.status).toBe("NOT IN CATALOG");
    expect(result.formula).toBeNull();
  });

  it("does not convert to grams until the employee enters a positive total weight", () => {
    const result = deriveEmployeeInput(base, null);
    expect(result.status).toBe("DERIVED_FRACTIONAL_LEVEL");
    expect(result.formula?.every((part) => part.grams === null)).toBe(true);
  });

  it("blocks non-positive employee-entered weights", () => {
    const result = deriveEmployeeInput(base, -10);
    expect(result.status).toBe("BLOCKED - NO VALID DERIVATION");
    expect(result.formula).toBeNull();
  });
});
