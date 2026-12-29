import { describe, expect, it } from "vitest";
import { deriveEmployeeMultiZoneInput, replaceEmployeeMultiZoneResultZone, type EmployeeMultiZoneInput } from "../../src/app/employee-input-multi-zone.js";
import { solveDyeFormula, type DyeFormulaSolverInput } from "../../src/app/dye-formula-solver.js";
import type { DyeFormulaSolver } from "../../src/app/shadow-dye-lift-lowlight-service-decision.js";
import {
  employeeConsultationTargetAlternatives,
  employeeShadeFamilyOptions,
  employeeShadeFamilyOptionsForLevel,
  employeeTargetCatalogStatus,
} from "../../src/app/employee-input-catalog.js";

describe("Employee shade-family target mapping", () => {
  it("maps displayed families to explicit reflection codes from the catalog", () => {
    expect(employeeShadeFamilyOptions.some((option) => option.family === "Brown" && option.reflection === "/85")).toBe(true);
    expect(employeeShadeFamilyOptions.some((option) => option.family === "Ash" && option.reflection === "/1")).toBe(true);
    expect(employeeShadeFamilyOptions.some((option) => option.reflection === "/999")).toBe(false);
    expect(employeeShadeFamilyOptionsForLevel("").length).toBe(0);
    expect(employeeShadeFamilyOptionsForLevel("8").some((option) => option.reflection === "/85")).toBe(false);
    expect(employeeShadeFamilyOptionsForLevel("7").some((option) => option.family === "Brown" && option.reflection === "/85")).toBe(true);
    expect(employeeShadeFamilyOptionsForLevel("6.5").some((option) => option.family === "Golden" && option.reflection === "/3")).toBe(true);
    expect(employeeShadeFamilyOptionsForLevel("6.5").some((option) => option.family === "Intense Brown" && option.reflection === "/88")).toBe(false);
    expect(employeeShadeFamilyOptionsForLevel("6.5").some((option) => option.family === "Ash Brown" && option.reflection === "/88")).toBe(false);
  });

  it("distinguishes an exact catalog shade from a fractional target composed from catalog shades", () => {
    expect(employeeTargetCatalogStatus("6", "/3")).toEqual({ status: "catalog_match", codes: ["6/3"] });
    expect(employeeTargetCatalogStatus("6.5", "/3")).toEqual({ status: "derived_from_catalog", codes: ["6/3", "7/3"] });
    expect(employeeTargetCatalogStatus("8", "/85")).toEqual({ status: "not_in_catalog", codes: ["8/85"] });
  });

  it("offers only same-reflection equal and one-level-darker consultation targets", () => {
    expect(employeeConsultationTargetAlternatives("7/3", "/3")).toEqual([
      { targetLevel: "7", label: "هدف مساوٍ للمستوى الحالي", code: "7/3" },
      { targetLevel: "6", label: "هدف أغمق بدرجة", code: "6/3" },
    ]);
  });

  it("does not call the ends solver before an explicit alternative and routes it once after application", () => {
    const solverInputs: DyeFormulaSolverInput[] = [];
    const solver: DyeFormulaSolver = (input) => { solverInputs.push(input); return solveDyeFormula(input); };
    const roots: EmployeeMultiZoneInput = { zoneId: "roots", serviceType: "DYE", serviceIntent: "DYE_LIFT_LOWLIGHT", hairHistory: "NATURAL", currentShadeCode: "5/3", targetLevel: "6", targetReflection: "/3", greyPercentage: 0, porosity: "NORMAL", weight: 30 };
    const ends: EmployeeMultiZoneInput = { zoneId: "ends", serviceType: "DYE", serviceIntent: "DYE_LIFT_LOWLIGHT", hairHistory: "PREVIOUSLY_COLORED", currentShadeCode: "7/3", targetLevel: "8", targetReflection: "/3", greyPercentage: 0, porosity: "NORMAL", weight: 40 };
    const before = deriveEmployeeMultiZoneInput([roots, ends], solver);
    expect(before.zones.find((zone) => zone.zoneId === "ends")?.status).toBe("consultation_required");
    expect(before.zones.find((zone) => zone.zoneId === "ends")?.components).toBeNull();
    expect(before.approvedForFormulaExecution).toBe(false);
    expect(before.formulaExecutionAllowed).toBe(false);
    expect(before.totals.approvedForFormulaExecution).toBe(false);
    expect(before.totals.developerGramsConfirmed).toBeNull();
    expect(before.zones.every((zone) => zone.approvedForFormulaExecution === false &&
      zone.developerGramsConfirmed === null)).toBe(true);
    expect(solverInputs.filter((input) => input.currentHairColor === "7/3")).toHaveLength(0);
    const darker = employeeConsultationTargetAlternatives("7/3", "/3").find((option) => option.label === "هدف أغمق بدرجة");
    expect(darker?.targetLevel).toBe("6");
    if (darker === undefined) throw new Error("Expected a catalog-bounded darker alternative.");
    const changedEnds = { ...ends, targetLevel: darker.targetLevel };
    const replacement = deriveEmployeeMultiZoneInput([changedEnds], solver);
    const after = replaceEmployeeMultiZoneResultZone(before, replacement, [roots, changedEnds], "ends");
    expect(after.zones.find((zone) => zone.zoneId === "ends")?.status).not.toBe("consultation_required");
    expect(after.approvedForFormulaExecution).toBe(false);
    expect(after.formulaExecutionAllowed).toBe(false);
    expect(after.totals.developerGramsConfirmed).toBeNull();
    expect(after.zones.every((zone) => zone.approvedForFormulaExecution === false &&
      zone.developerGramsConfirmed === null)).toBe(true);
    expect(after.zones.find((zone) => zone.zoneId === "roots")).toEqual(before.zones.find((zone) => zone.zoneId === "roots"));
    expect(solverInputs.filter((input) => input.currentHairColor === "7/3")).toHaveLength(1);
    expect(solverInputs.filter((input) => input.currentHairColor === "7/3")[0]?.targetLevel).toBe(6);
    expect(solverInputs.filter((input) => input.currentHairColor === "5/3")).toHaveLength(1);
  });

  it("rejects 8/85 before the previously-coloured lift consultation", () => {
    const solverInputs: DyeFormulaSolverInput[] = [];
    const solver: DyeFormulaSolver = (input) => { solverInputs.push(input); return solveDyeFormula(input); };
    const result = deriveEmployeeMultiZoneInput([{
      zoneId: "ends", serviceType: "DYE", serviceIntent: "DYE_LIFT_LOWLIGHT",
      hairHistory: "PREVIOUSLY_COLORED", currentShadeCode: "7/3",
      targetLevel: "8", targetReflection: "/85", greyPercentage: 0,
      porosity: "NORMAL", weight: 40,
    }], solver);
    expect(result.zones[0]?.employeeStatus).toBe("NOT IN CATALOG");
    expect(result.zones[0]?.status).toBe("blocked");
    expect(solverInputs).toHaveLength(0);
  });

  it("does not invent alternatives when the current level is unresolved", () => {
    expect(employeeConsultationTargetAlternatives("unlisted", "/3")).toEqual([]);
  });
});
