import { describe, expect, it } from "vitest";
import { buildEmployeeDyeSolverInput } from "../../src/app/employee-dye-adapter.js";
import { decideShadowDyeDeveloper } from "../../src/app/shadow-dye-developer-decision.js";
import { solveDyeFormula } from "../../src/app/dye-formula-solver.js";
import type { EmployeeInputValues } from "../../src/app/employee-input-values.js";
import modaStylingCatalog from "../../data/elgon/italy/moda-styling.catalog.json";

const catalogCodes = modaStylingCatalog.entries
  .filter((entry) => entry.entryType === "shade")
  .map((entry) => entry.code);

function values(overrides: Partial<EmployeeInputValues> = {}): EmployeeInputValues {
  return {
    serviceType: "DYE",
    hairHistory: "NATURAL",
    currentShadeCode: "5",
    targetLevel: "6",
    targetReflection: "NATURAL",
    greyPercentage: 0,
    greyCoverageStrategy: undefined,
    porosity: "NORMAL",
    hairCondition: "HEALTHY",
    correctorReinforcement: "NONE",
    unwantedReflection: "NONE",
    unwantedReflectionSeverity: undefined,
    zeroZeroUse: "NONE",
    ...overrides,
  };
}

describe("Shadow DYE solver parity", () => {
  it("uses the exact canonical solver input object and mirrors the final solver decision", () => {
    const solverInput = buildEmployeeDyeSolverInput(values(), 60, catalogCodes);
    const solver = solveDyeFormula(solverInput);
    const shadow = decideShadowDyeDeveloper(solverInput);
    expect(shadow.status).toBe(solver.status);
    expect(shadow.reasonCodes).toEqual(solver.reasonCodes);
    expect(shadow.components).toEqual(solver.components);
    expect(shadow.oxidantVolume).toBe(solver.oxidantVolume);
    expect(shadow.developerRatio).toBe(solver.developerRatio);
    expect(shadow.oxidantGramsProvisional).toBe(solver.oxidantGramsProvisional);
    expect(shadow.processingTimeMin).toBe(solver.processingTimeMin);
    expect(shadow.processingTimeMax).toBe(solver.processingTimeMax);
    expect(shadow.processingCheckpointMinutes).toBe(solver.processingCheckpointMinutes);
    expect(shadow.developerGramsConfirmed).toBeNull();
    expect(shadow.approvedForFormulaExecution).toBe(false);
  });

  it.each([
    ["ordinary", values()],
    ["corrector", values({ currentShadeCode: "7/44", targetLevel: "7", unwantedReflection: "ORANGE", unwantedReflectionSeverity: "MEDIUM" })],
    ["0/0", values({ zeroZeroUse: "LIGHT_DILUTION" })],
    ["no weight", values()],
  ])("keeps Shadow parity for %s", (_label, employeeValues) => {
    const weight = _label === "no weight" ? null : 60;
    const solverInput = buildEmployeeDyeSolverInput(employeeValues, weight, catalogCodes);
    const solver = solveDyeFormula(solverInput);
    const shadow = decideShadowDyeDeveloper(solverInput);
    expect(shadow.status).toBe(solver.status);
    expect(shadow.reasonCodes).toEqual(solver.reasonCodes);
    expect(shadow.developerRatio).toBe(solver.developerRatio);
    expect(shadow.developerGramsConfirmed).toBeNull();
    expect(shadow.approvedForFormulaExecution).toBe(false);
  });

  it("does not create explicit undefined metadata for absent stubbornGrey", () => {
    const solverInput = buildEmployeeDyeSolverInput(values(), 60, catalogCodes);
    const shadow = decideShadowDyeDeveloper(solverInput);
    expect(Object.prototype.hasOwnProperty.call(shadow, "stubbornGrey")).toBe(true);
    expect(shadow.stubbornGrey).toBeUndefined();
  });
});
