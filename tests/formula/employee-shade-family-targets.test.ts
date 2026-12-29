import { describe, expect, it } from "vitest";
import { deriveEmployeeMultiZoneInput, type EmployeeMultiZoneInput } from "../../src/app/employee-input-multi-zone.js";
import { solveDyeFormula, type DyeFormulaSolverInput } from "../../src/app/dye-formula-solver.js";
import type { DyeFormulaSolver } from "../../src/app/shadow-dye-lift-lowlight-service-decision.js";
import {
  employeeConsultationTargetAlternatives,
  employeeShadeFamilyOptions,
  employeeTargetCatalogStatus,
} from "../../src/app/employee-input-catalog.js";

describe("Employee shade-family target mapping", () => {
  it("maps displayed families to explicit reflection codes from the catalog", () => {
    expect(employeeShadeFamilyOptions.find((option) => option.value === "/85")?.label).toContain("85");
    expect(employeeShadeFamilyOptions.find((option) => option.value === "/1")?.label).toContain("1");
    expect(employeeShadeFamilyOptions.some((option) => option.value === "/999")).toBe(false);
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
    expect(solverInputs.filter((input) => input.currentHairColor === "7/3")).toHaveLength(0);
    const darker = employeeConsultationTargetAlternatives("7/3", "/3").find((option) => option.label === "هدف أغمق بدرجة");
    expect(darker?.targetLevel).toBe("6");
    const after = deriveEmployeeMultiZoneInput([roots, { ...ends, targetLevel: darker?.targetLevel }], solver);
    expect(after.zones.find((zone) => zone.zoneId === "ends")?.status).not.toBe("consultation_required");
    expect(solverInputs.filter((input) => input.currentHairColor === "7/3")).toHaveLength(1);
    expect(solverInputs.filter((input) => input.currentHairColor === "7/3")[0]?.targetLevel).toBe(6);
    expect(solverInputs.filter((input) => input.currentHairColor === "5/3").every((input) => input.targetLevel === 6)).toBe(true);
  });

  it("does not invent alternatives when the current level is unresolved", () => {
    expect(employeeConsultationTargetAlternatives("unlisted", "/3")).toEqual([]);
  });
});
