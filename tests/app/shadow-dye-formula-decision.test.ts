import { describe, expect, it } from "vitest";
import modaStylingCatalog from "../../data/elgon/italy/moda-styling.catalog.json";
import { buildEmployeeDyeSolverInput, deriveEmployeeDyeAdapter } from "../../src/app/employee-dye-adapter.js";
import { deriveEmployeeInput } from "../../src/app/employee-input-model.js";
import type { EmployeeInputValues } from "../../src/app/employee-input-values.js";
import { solveDyeFormula } from "../../src/app/dye-formula-solver.js";
import { decideShadowDyeFormula } from "../../src/app/shadow-dye-formula-decision.js";

const catalogCodes = modaStylingCatalog.entries
  .filter((entry) => entry.entryType === "shade")
  .map((entry) => entry.code);

function employeeValues(overrides: Partial<EmployeeInputValues> = {}): EmployeeInputValues {
  return {
    serviceType: "DYE",
    hairHistory: "NATURAL",
    currentShadeCode: "5",
    targetLevel: "6",
    targetReflection: "NATURAL",
    greyPercentage: 0,
    greyCoverageStrategy: "GREY_BLENDING",
    stubbornGrey: false,
    porosity: "NORMAL",
    hairCondition: "HEALTHY",
    correctorReinforcement: "NONE",
    unwantedReflection: "NONE",
    zeroZeroUse: "NONE",
    colourRemovalAssessmentPending: false,
    ...overrides,
  };
}

function employeeStatusAsSolverStatus(status: string): string {
  if (status === "DIRECT_MATCH" || status === "DERIVED_FRACTIONAL_LEVEL" ||
      status === "READY_WITH_REPIGMENTATION_PLAN") return "selected";
  if (status === "NEEDS REPIGMENTATION ASSESSMENT" || status === "NEEDS LIGHTENING ASSESSMENT" ||
      status === "NEEDS_HIGH_LIFT_ASSESSMENT" || status === "NEEDS_CORRECTOR_ASSESSMENT" ||
      status === "يلزم تقييم قبل استعمال 0/0" || status === "NEEDS_CONDITION_ASSESSMENT" ||
      status === "NEEDS_POST_REMOVAL_ASSESSMENT") return "assessment_required";
  return "blocked";
}

const parityCases: Array<[string, EmployeeInputValues, number | null | undefined]> = [
  ["simple formula", employeeValues(), 60],
  ["grey Natural", employeeValues({ currentShadeCode: "6", targetLevel: "6", greyPercentage: 55, greyCoverageStrategy: "FULL_COVERAGE" }), 60],
  ["grey without strategy", employeeValues({ greyPercentage: 55, greyCoverageStrategy: undefined }), 60],
  ["Corrector neutralization", employeeValues({ targetLevel: "6", targetReflection: "/55", unwantedReflection: "ORANGE", unwantedReflectionSeverity: "MEDIUM" }), 60],
  ["INTENSIFY LIGHT", employeeValues({ targetLevel: "6", targetReflection: "/55", correctorReinforcement: "LIGHT" }), 60],
  ["INTENSIFY STRONG", employeeValues({ targetLevel: "6", targetReflection: "/55", correctorReinforcement: "STRONG" }), 60],
  ["Corrector plus 0/0", employeeValues({ targetLevel: "6", targetReflection: "/1", correctorReinforcement: "LIGHT", zeroZeroUse: "LIGHT_DILUTION" }), 60],
  ["0/0", employeeValues({ zeroZeroUse: "LIGHT_DILUTION" }), 60],
  ["repigmentation", employeeValues({ hairHistory: "PREVIOUSLY_LIGHTENED", currentShadeCode: "9/3", targetLevel: "6", targetReflection: "NATURAL" }), 60],
  ["8/85 on previously colored hair", employeeValues({ hairHistory: "PREVIOUSLY_COLORED", currentShadeCode: "6/3", targetLevel: "8", targetReflection: "/85" }), 60],
  ["high-lift assessment", employeeValues({ currentShadeCode: "5", targetLevel: "12", targetReflection: "/1", greyPercentage: 0 }), 60],
  ["hair-condition assessment", employeeValues({ currentShadeCode: "5", targetLevel: "6", hairCondition: "CLEARLY_DAMAGED" }), 60],
  ["absent weight null", employeeValues(), null],
  ["absent weight undefined", employeeValues(), undefined],
  ["weight 120", employeeValues(), 120],
  ["invalid weight", employeeValues(), 0],
  ["absent serviceType", employeeValues({ serviceType: undefined }), 60],
  ["absent hair history", employeeValues({ hairHistory: "" }), 60],
  ["absent grey percentage", employeeValues({ greyPercentage: null }), 60],
];

describe("independent Shadow DYE Formula parity", () => {
  it.each(parityCases)("mirrors Employee and the canonical solver for %s", (_label, values, weight) => {
    const solverInput = buildEmployeeDyeSolverInput(values, weight, catalogCodes);
    const shadow = decideShadowDyeFormula(solverInput);
    const solver = solveDyeFormula(solverInput);
    const employee = deriveEmployeeDyeAdapter(values, weight, catalogCodes);

    expect(shadow).toEqual(solver);
    expect(employeeStatusAsSolverStatus(employee.status)).toBe(solver.status);
    expect(employee.formula?.map(({ code, fraction, explanation }) => ({ code, fraction, explanation })) ?? [])
      .toEqual(solver.components.map(({ code, fraction, explanation }) => ({ code, fraction, explanation })));
    expect(employee.oxidantVolume).toBe(solver.oxidantVolume);
    expect(employee.oxidantGrams).toBe(solver.oxidantGramsProvisional);
    expect(employee.processingTimeMin).toBe(solver.processingTimeMin);
    expect(employee.processingTimeMax).toBe(solver.processingTimeMax);
    expect(employee.processingCheckpointMinutes).toBe(solver.processingCheckpointMinutes);
    expect(employee.explanation).toEqual(solver.explanation);
    expect(employee.blockingReason).toBe(solver.blockingReason);
    expect(shadow.developerGramsConfirmed).toBeNull();
    expect(shadow.approvedForFormulaExecution).toBe(false);
  });

  it("matches Employee, solver, and Shadow when Corrector plus 0/0 requires assessment", () => {
    const values = employeeValues({
      targetLevel: "6",
      targetReflection: "/1",
      correctorReinforcement: "LIGHT",
      zeroZeroUse: "LIGHT_DILUTION",
    });
    const solverInput = buildEmployeeDyeSolverInput(values, 60, catalogCodes);
    const employee = deriveEmployeeInput(values, 60);
    const employeeAdapter = deriveEmployeeDyeAdapter(values, 60, catalogCodes);
    const solver = solveDyeFormula(solverInput);
    const shadow = decideShadowDyeFormula(solverInput);
    expect(employee.status).toBe("يلزم تقييم قبل استعمال 0/0");
    expect(employee.trace?.outcome.status).toBe(employee.status);
    expect(employee.trace?.outcome.reasonCode).toBe(employee.status);
    expect(employeeAdapter.status).toBe("يلزم تقييم قبل استعمال 0/0");
    expect(solver.status).toBe("assessment_required");
    expect(solver.reasonCodes).toEqual(["ZERO_ZERO_ASSESSMENT_REQUIRED"]);
    expect(shadow).toEqual(solver);

    expect(employee.formula).toBeNull();
    expect(employeeAdapter.formula).toBeNull();
    expect(employeeAdapter.chemicalTrace).toEqual(solver.chemicalTrace);
    expect(solver.components).toEqual([]);
    expect(shadow.components).toEqual([]);
    expect(employee.explanation).toEqual(solver.explanation);
    expect(employee.oxidantVolume).toBeNull();
    expect(employee.oxidantGrams).toBeNull();
    expect(solver.oxidantVolume).toBeNull();
    expect(solver.oxidantGramsProvisional).toBeNull();
    expect(shadow.oxidantVolume).toBeNull();
    expect(shadow.oxidantGramsProvisional).toBeNull();
    expect(employee.processingTimeMin).toBeNull();
    expect(employee.processingTimeMax).toBeNull();
    expect(employee.processingCheckpointMinutes).toBeNull();
    expect(solver.processingTimeMin).toBeNull();
    expect(solver.processingTimeMax).toBeNull();
    expect(solver.processingCheckpointMinutes).toBeNull();
    expect(shadow.processingTimeMin).toBeNull();
    expect(shadow.processingTimeMax).toBeNull();
    expect(shadow.processingCheckpointMinutes).toBeNull();

    // Ratio 1 is diagnostic: the Developer selector ran before the 0/0 coexistence gate.
    expect(solver.developerRatio).toBe(1);
    expect(shadow.developerRatio).toBe(1);
    expect(employeeAdapter.developerGramsConfirmed).toBeNull();
    expect(solver.developerGramsConfirmed).toBeNull();
    expect(shadow.developerGramsConfirmed).toBeNull();
    expect(employee.approvedForFormulaExecution).toBe(false);
    expect(employeeAdapter.approvedForFormulaExecution).toBe(false);
    expect(solver.approvedForFormulaExecution).toBe(false);
    expect(shadow.approvedForFormulaExecution).toBe(false);

    // Employee trace retains ratio 1 as a pre-gate diagnostic, alongside the explicit unconfirmed state.
    expect(employee.trace?.chemicalRules.find((entry) => entry.rule === "DEVELOPER_RATIO")?.detail).toBe("1");
    expect(employee.trace?.chemicalRules.find((entry) => entry.rule === "DEVELOPER_GRAMS_CONFIRMED")?.detail).toBe("null");
    // The solver trace retains the selected ratio as diagnostic evidence even when the 0/0 gate blocks the formula.
    expect(solver.chemicalTrace.find((entry) => entry.rule === "DEVELOPER_RATIO")?.detail).toBe("1");
    expect(shadow.chemicalTrace).toEqual(solver.chemicalTrace);
    expect(employee.trace?.mix).toBeNull();
    expect(employee.trace?.timer).toBeNull();
  });

  it("omits optional stubbornGrey and chemicalTrace fields when the solver contract omits them", () => {
    const values = employeeValues();
    delete values.stubbornGrey;
    const solverInput = buildEmployeeDyeSolverInput(values, 60, catalogCodes);
    const shadow = decideShadowDyeFormula(solverInput);
    expect(shadow.stubbornGrey).toBeUndefined();
    expect(Array.isArray(shadow.chemicalTrace)).toBe(true);
    expect(shadow.chemicalTrace).toEqual(solveDyeFormula(solverInput).chemicalTrace);
  });

  it("keeps the legacy zone Developer estimate outside the new Formula boundary", async () => {
    const { readFile } = await import("node:fs/promises");
    const source = await readFile(new URL("../../src/app/zone-service-plan-shadow.ts", import.meta.url), "utf8");
    expect(source).toContain("decideShadowDyeDeveloper");
    expect(source).not.toContain("decideShadowDyeFormula");
  });
});
