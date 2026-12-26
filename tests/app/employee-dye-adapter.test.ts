import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { adaptEmployeeDyeFormula } from "../../src/app/employee-dye-adapter.js";
import { solveDyeFormula } from "../../src/app/dye-formula-solver.js";
import type { EmployeeInputValues } from "../../src/app/employee-input-values.js";
import modaStylingCatalog from "../../data/elgon/italy/moda-styling.catalog.json";

const availableCatalogCodes = modaStylingCatalog.entries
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
    porosity: "NORMAL",
    ...overrides,
  };
}

function solverInput(employee: EmployeeInputValues, totalDyeGrams: number | null) {
  return {
    serviceType: employee.serviceType,
    hairHistory: employee.hairHistory,
    currentHairColor: employee.currentShadeCode,
    targetLevel: Number(employee.targetLevel),
    targetReflection: employee.targetReflection,
    greyPercentage: employee.greyPercentage,
    stubbornGrey: employee.stubbornGrey,
    greyCoverageStrategy: employee.greyCoverageStrategy,
    porosity: employee.porosity,
    hairCondition: employee.hairCondition,
    correctorReinforcement: employee.correctorReinforcement,
    unwantedReflection: employee.unwantedReflection,
    unwantedReflectionSeverity: employee.unwantedReflectionSeverity,
    zeroZeroUse: employee.zeroZeroUse,
    colourRemovalAssessmentPending: employee.colourRemovalAssessmentPending,
    availableCatalogCodes,
    totalDyeGrams,
  };
}

describe("employee DYE adapter", () => {
  it.each([
    ["basic formula", values()],
    ["20% grey", values({ greyPercentage: 20, greyCoverageStrategy: "GREY_BLENDING" })],
    ["55% grey", values({ greyPercentage: 55, greyCoverageStrategy: "FULL_COVERAGE" })],
    ["85% grey", values({ greyPercentage: 85, greyCoverageStrategy: "FULL_COVERAGE" })],
    ["stubborn grey", values({ greyPercentage: 55, greyCoverageStrategy: "FULL_COVERAGE", stubbornGrey: true })],
    ["Corrector", values({ currentShadeCode: "4", targetLevel: "6", targetReflection: "/1" })],
    ["Corrector with 0/0", values({ targetReflection: "/55", correctorReinforcement: "LIGHT", zeroZeroUse: "LIGHT_DILUTION" })],
    ["repigmentation", values({ hairHistory: "PREVIOUSLY_LIGHTENED", currentShadeCode: "9", targetLevel: "6" })],
    ["unhealthy hair", values({ hairCondition: "DRY_OR_SLIGHTLY_DAMAGED" })],
    ["post-removal assessment", values({ colourRemovalAssessmentPending: true })],
    ["empty hair history", values({ hairHistory: "" })],
    ["Level 12", values({ currentShadeCode: "6", targetLevel: "12", targetReflection: "/0" })],
  ])("maps solver decision without changing employee fields: %s", (_name, employee) => {
    const grams = 60;
    const solver = solveDyeFormula(solverInput(employee, grams));
    const adapted = adaptEmployeeDyeFormula(employee, grams);
    expect(adapted.status).toBe(solver.employeeStatus);
    expect(adapted.formula).toEqual(solver.formula);
    expect(adapted.repigmentationStep).toEqual(solver.repigmentationStep);
    expect(adapted.totalProcessingMinutes).toBe(solver.totalProcessingMinutes);
    expect(adapted.mixingRatio).toBe(solver.mixingRatio);
    expect(adapted.oxidantGrams).toBe(solver.oxidantGramsProvisional);
    expect(adapted.oxidantVolume).toBe(solver.oxidantVolume);
    expect(adapted.processingTimeMin).toBe(solver.processingTimeMin);
    expect(adapted.processingTimeMax).toBe(solver.processingTimeMax);
    expect(adapted.processingCheckpointMinutes).toBe(solver.processingCheckpointMinutes);
    expect(adapted.stubbornGrey).toBe(solver.stubbornGrey);
    expect(adapted.greyDistributionLevel).toBe(solver.greyDistributionLevel);
    expect(adapted.explanation).toEqual(solver.explanation);
    expect(adapted.salonNote).toBe(solver.salonNote);
    expect(adapted.blockingReason).toBe(solver.blockingReason);
    expect(adapted.conditionWarning).toBe(solver.conditionWarning);
    expect(adapted.chemicalTrace).toEqual(solver.chemicalTrace);
    expect(adapted.approvedForFormulaExecution).toBe(false);
  });

  it("preserves absent employee metadata and provisional oxygen grams", () => {
    const employee = values({ currentShadeCode: "6", targetLevel: "12", targetReflection: "/0" });
    const adapted = adaptEmployeeDyeFormula(employee, 60);
    expect(adapted.oxidantGrams).toBe(120);
    expect(Object.hasOwn(adapted, "stubbornGrey")).toBe(false);
    expect(Object.hasOwn(adapted, "greyDistributionLevel")).toBe(false);
    expect(adapted.approvedForFormulaExecution).toBe(false);
  });

  it("preserves fraction-only results when dye grams are absent", () => {
    const adapted = adaptEmployeeDyeFormula(values(), null);
    expect(adapted.status).toBe("DIRECT_MATCH");
    expect(adapted.formula).not.toBeNull();
    expect(adapted.formula?.every((part) => part.grams === null)).toBe(true);
    expect(adapted.oxidantGrams).toBeNull();
    expect(adapted.approvedForFormulaExecution).toBe(false);
  });

  it("keeps the employee model as a caller only and leaves Shadow independent", async () => {
    const model = await readFile(new URL("../../src/app/employee-input-model.ts", import.meta.url), "utf8");
    const adapter = await readFile(new URL("../../src/app/employee-dye-adapter.ts", import.meta.url), "utf8");
    const solver = await readFile(new URL("../../src/app/dye-formula-solver.ts", import.meta.url), "utf8");
    const adjustments = await readFile(new URL("../../src/app/dye-formula-adjustments.ts", import.meta.url), "utf8");
    const trace = await readFile(new URL("../../src/app/employee-input-trace.ts", import.meta.url), "utf8");
    const shadow = await readFile(new URL("../../src/app/shadow-dye-developer-decision.ts", import.meta.url), "utf8");
    expect(model).toContain("adaptEmployeeDyeFormula(values, totalWeight)");
    expect(model).not.toMatch(/deriveChemicalBrain|applyDyeFormulaAdjustments|presentEmployeeInputResult/);
    expect(adapter).toContain("solveDyeFormula(input)");
    expect(adapter).not.toMatch(/from ["'][^"']*employee-input-model/);
    expect(solver).not.toMatch(/from ["'][^"']*employee-input-model/);
    expect(adjustments).not.toMatch(/from ["'][^"']*employee-input-model/);
    expect(trace).not.toMatch(/from ["'][^"']*employee-input-model/);
    expect(shadow).toContain("decideDyeDeveloper({");
    expect(shadow).not.toContain("solveDyeFormula(");
    expect(shadow).not.toContain("adaptEmployeeDyeFormula(");
  });
});
