import { describe, expect, it } from "vitest";
import modaStylingCatalog from "../../data/elgon/italy/moda-styling.catalog.json";
import { deriveChemicalBrain } from "../../src/domain/formula/chemical-brain.js";
import { deriveEmployeeInput } from "../../src/app/employee-input-model.js";
import { solveDyeFormula } from "../../src/app/dye-formula-solver.js";
import { decideShadowDyeDeveloper } from "../../src/app/shadow-dye-developer-decision.js";
import { buildNumericShadeCards } from "../../src/domain/formula/numeric-mix-solver.js";
import { planDiagnosisMixShadow } from "../../src/app/diagnosis-mix-planner-shadow.js";

const availableCatalogCodes = modaStylingCatalog.entries
  .filter((entry) => entry.entryType === "shade")
  .map((entry) => entry.code);

function input(overrides: Partial<Parameters<typeof solveDyeFormula>[0]> = {}) {
  return {
    serviceType: "DYE",
    hairHistory: "NATURAL" as const,
    currentHairColor: "5",
    targetLevel: 6,
    targetReflection: "NATURAL" as const,
    greyPercentage: 0,
    greyCoverageStrategy: null,
    stubbornGrey: false,
    porosity: "NORMAL" as const,
    hairCondition: "HEALTHY" as const,
    totalDyeGrams: 60,
    availableCatalogCodes,
    correctorReinforcement: "NONE" as const,
    unwantedReflection: "NONE" as const,
    unwantedReflectionSeverity: undefined,
    zeroZeroUse: "NONE" as const,
    colourRemovalAssessmentPending: false,
    ...overrides,
  };
}

function employeeInput(args: ReturnType<typeof input>) {
  return deriveEmployeeInput({
    serviceType: "DYE",
    hairHistory: args.hairHistory,
    currentShadeCode: args.currentHairColor,
    targetLevel: String(args.targetLevel),
    targetReflection: args.targetReflection,
    greyPercentage: args.greyPercentage,
    ...(args.greyCoverageStrategy == null ? {} : { greyCoverageStrategy: args.greyCoverageStrategy }),
    ...(args.stubbornGrey === undefined ? {} : { stubbornGrey: args.stubbornGrey }),
    porosity: args.porosity,
    ...(args.hairCondition === undefined ? {} : { hairCondition: args.hairCondition }),
    correctorReinforcement: args.correctorReinforcement,
    unwantedReflection: args.unwantedReflection,
    unwantedReflectionSeverity: args.unwantedReflectionSeverity,
    zeroZeroUse: args.zeroZeroUse,
    ...(args.colourRemovalAssessmentPending === undefined
      ? {} : { colourRemovalAssessmentPending: args.colourRemovalAssessmentPending }),
  }, args.totalDyeGrams ?? null);
}

function solverEmployeeSnapshot(args: ReturnType<typeof input>) {
  const solver = solveDyeFormula(args);
  const employee = employeeInput(args);
  const employeeStatus = employee.status === "DIRECT_MATCH" || employee.status === "DERIVED_FRACTIONAL_LEVEL"
    ? "selected"
    : ["NEEDS REPIGMENTATION ASSESSMENT", "NEEDS_LIGHTENING_ASSESSMENT", "NEEDS_HIGH_LIFT_ASSESSMENT",
      "NEEDS_CORRECTOR_ASSESSMENT", "يلزم تقييم قبل استعمال 0/0", "NEEDS_CONDITION_ASSESSMENT",
      "NEEDS_POST_REMOVAL_ASSESSMENT"].includes(employee.status) ? "assessment_required" : "blocked";
  const employeeComponents = (employee.formula ?? []).map((part) => ({
    code: part.code,
    fraction: part.fraction,
    explanation: part.explanation,
    percent: part.fraction.numerator / part.fraction.denominator * 100,
    gramsProvisional: part.grams ?? 0,
  }));
  return { solver, employee, employeeStatus, employeeComponents };
}

function expectedEmployeeReasonCodes(employee: ReturnType<typeof employeeInput>): string[] {
  if (employee.blockingReason) return [employee.blockingReason];
  if (employee.status === "NEEDS REPIGMENTATION ASSESSMENT") return ["REPIGMENTATION_REQUIRED"];
  if (employee.status === "NEEDS_CORRECTOR_ASSESSMENT") return ["CORRECTOR_ASSESSMENT_REQUIRED"];
  if (employee.status === "يلزم تقييم قبل استعمال 0/0") return ["ZERO_ZERO_ASSESSMENT_REQUIRED"];
  if (employee.status === "NEEDS_POST_REMOVAL_ASSESSMENT") return ["COLOUR_REMOVAL_REDIAGNOSIS_REQUIRED"];
  if (employee.status === "NEEDS_CONDITION_ASSESSMENT") return ["CONDITION_ASSESSMENT_REQUIRED"];
  if (employee.status === "NOT IN CATALOG") return ["NOT_IN_CATALOG"];
  if (employee.status === "BLOCKED - NO VALID DERIVATION") return ["NO_VALID_DERIVATION"];
  if (employee.status === "DIRECT_MATCH" || employee.status === "DERIVED_FRACTIONAL_LEVEL") return [];
  return employee.trace?.outcome.reasonCode ? [employee.trace.outcome.reasonCode] : [employee.status];
}

function expectedEmployeeWarningCodes(employee: ReturnType<typeof employeeInput>): string[] {
  return [
    ...(employee.trace?.chemicalRules.some((entry) => entry.rule === "GREY_NATURAL_FALLBACK")
      ? ["GREY_NATURAL_FALLBACK"] : []),
    ...(employee.conditionWarning ? ["HAIR_CONDITION_WARNING"] : []),
  ];
}

function expectSolverDecisionFieldParity(
  solver: ReturnType<typeof solveDyeFormula>,
  employee: ReturnType<typeof employeeInput>,
) {
  expect(solver.repigmentationStep).toEqual(employee.repigmentationStep);
  expect(solver.totalProcessingMinutes).toBe(employee.totalProcessingMinutes);
  expect(solver.mixingRatio).toBe(employee.mixingRatio);
  expect(solver.oxidantGramsProvisional).toBe(employee.oxidantGrams);
  expect(solver.oxidantVolume).toBe(employee.oxidantVolume);
  expect(solver.processingTimeMin).toBe(employee.processingTimeMin);
  expect(solver.processingTimeMax).toBe(employee.processingTimeMax);
  expect(solver.processingCheckpointMinutes).toBe(employee.processingCheckpointMinutes);
  expect(solver.stubbornGrey).toBe(employee.stubbornGrey);
  expect(solver.greyDistributionLevel).toBe(employee.greyDistributionLevel);
  expect(solver.explanation).toEqual(employee.explanation);
  expect(solver.salonNote).toBe(employee.salonNote);
  expect(solver.blockingReason).toBe(employee.blockingReason);
  expect(solver.conditionWarning).toBe(employee.conditionWarning);
  expect(solver.developerGramsConfirmed).toBeNull();
  expect(solver.approvedForFormulaExecution).toBe(false);
}

describe("DYE formula solver explicit-input contract and parity", () => {
  it.each([
    ["invalid dye weight", input({ totalDyeGrams: 0 })],
    ["unavailable reflection code", input({ targetReflection: "/99" })],
    ["unknown grey percentage", input({ greyPercentage: null })],
    ["unset grey strategy", input({ greyPercentage: 55, greyCoverageStrategy: null })],
    ["unset hair history", input({ hairHistory: "" })],
    ["invalid target level", input({ targetLevel: 0 })],
  ] as const)("matches Employee decision fields for preflight %s", (_name, args) => {
    const { solver, employee } = solverEmployeeSnapshot(args);
    expectSolverDecisionFieldParity(solver, employee);
  });

  it("keeps the formula solver independent from the employee input model", async () => {
    const { readFile } = await import("node:fs/promises");
    const source = await readFile(new URL("../../src/app/dye-formula-solver.ts", import.meta.url), "utf8");
    expect(source).toContain('from "./dye-formula-adjustments.js"');
    expect(source).toContain("chemicalTrace: adjusted.chemicalTrace ?? []");
    const adjustments = await readFile(new URL("../../src/app/dye-formula-adjustments.ts", import.meta.url), "utf8");
    const trace = await readFile(new URL("../../src/app/employee-input-trace.ts", import.meta.url), "utf8");
    expect(trace).not.toMatch(/from ["'][^"']*employee-input-model/);
    expect(adjustments).not.toMatch(/from ["'][^"']*employee-input-result/);
    expect(adjustments).not.toMatch(/from ["'][^"']*employee-input-model/);
    expect(source).not.toMatch(/from ["'][^\\"']*employee-input-model/);
    expect(source).not.toContain("deriveEmployeeInput");
  });

  it.each([
    ["no grey", input()],
    ["explicit Natural /0", input({ targetReflection: "/0" })],
    ["20% grey", input({ greyPercentage: 20, greyCoverageStrategy: "GREY_BLENDING" })],
    ["55% grey", input({ greyPercentage: 55, greyCoverageStrategy: "GREY_BLENDING" })],
    ["85% grey", input({ greyPercentage: 85, greyCoverageStrategy: "FULL_COVERAGE" })],
    ["Natural /0 at 20%", input({ greyPercentage: 20, greyCoverageStrategy: "FULL_COVERAGE" })],
    ["Natural /0 at 55%", input({ greyPercentage: 55, greyCoverageStrategy: "GREY_BLENDING" })],
    ["Natural /0 at 85%", input({ greyPercentage: 85, greyCoverageStrategy: "FULL_COVERAGE" })],
    ["/00 explicit", input({ targetReflection: "/00", greyPercentage: 85, greyCoverageStrategy: "GREY_BLENDING" })],
    ["fractional level", input({ targetLevel: 6.5, targetReflection: "/1", greyPercentage: 0 })],
    ["duplicate Natural merge", input({ greyPercentage: 55, greyCoverageStrategy: "FULL_COVERAGE" })],
    ["30 grams", input({ targetLevel: 6.5, targetReflection: "/1", totalDyeGrams: 30 })],
    ["45.7 grams", input({ targetLevel: 6.5, targetReflection: "/1", totalDyeGrams: 45.7 })],
    ["60.1 grams", input({ targetLevel: 6.5, targetReflection: "/1", totalDyeGrams: 60.1 })],
  ] as const)("matches Employee and Chemical Brain for %s", (_name, args) => {
    const { solver, employee, employeeStatus, employeeComponents } = solverEmployeeSnapshot(args);
    expect(solver.status, JSON.stringify({ solver, employee })).toBe(employeeStatus);
    const employeeChemicalRules = employee.trace?.chemicalRules ?? [];
    const developerTraceStart = employeeChemicalRules.findIndex((entry) => entry.rule === "DYE_DEVELOPER_STATUS");
    const employeeAdjustmentTrace = developerTraceStart < 0 ? employeeChemicalRules : employeeChemicalRules.slice(0, developerTraceStart);
    expect(solver.chemicalTrace).toEqual(employeeAdjustmentTrace);
    expect(employeeChemicalRules.slice(0, employeeAdjustmentTrace.length)).toEqual(solver.chemicalTrace);
    expect(solver.reasonCodes).toEqual(expectedEmployeeReasonCodes(employee));
    expect(solver.warningCodes).toEqual(expectedEmployeeWarningCodes(employee));
    expect(solver.totalDyeGramsProvisional).toBe(employee.formula === null ? null : args.totalDyeGrams);
    if (solver.status === "selected") {
      expect(solver.components).toEqual(employeeComponents);
      expect(solver.components.reduce((sum, part) => sum + part.percent, 0)).toBeCloseTo(100, 8);
      expect(solver.components.reduce((sum, part) => sum + (part.gramsProvisional ?? 0), 0)).toBeCloseTo(args.totalDyeGrams ?? 0, 8);
      expect(employee.formula?.map((part) => part.code)).toEqual(solver.components.map((part) => part.code));
    } else {
      expect(solver.components).toEqual([]);
    }
    expectSolverDecisionFieldParity(solver, employee);
  });

  it.each([
    ["Corrector + 0/0", input({
      targetReflection: "/55", correctorReinforcement: "LIGHT", zeroZeroUse: "LIGHT_DILUTION",
    })],
    ["repigmentation", input({
      hairHistory: "PREVIOUSLY_LIGHTENED", currentHairColor: "9", targetLevel: 6,
    })],
    ["post-removal assessment", input({ colourRemovalAssessmentPending: true })],
  ] as const)("matches Employee status, components, reasons, warnings, and totals for %s", (_name, args) => {
    const { solver, employee, employeeStatus, employeeComponents } = solverEmployeeSnapshot(args);
    expect(solver.status, JSON.stringify({ solver, employee })).toBe(employeeStatus);
    expect(solver.components).toEqual(employeeComponents);
    expect(solver.components.map((part) => part.code)).toEqual(employee.formula?.map((part) => part.code) ?? []);
    expect(solver.reasonCodes).toEqual(expectedEmployeeReasonCodes(employee));
    expect(solver.warningCodes).toEqual(expectedEmployeeWarningCodes(employee));
    expect(solver.totalDyeGramsProvisional).toBe(employee.formula === null ? null : args.totalDyeGrams);
    expectSolverDecisionFieldParity(solver, employee);
  });

  it.each([
    ["anticipated corrector", input({ currentHairColor: "4", targetLevel: 6, targetReflection: "/1" })],
    ["manual corrector reinforcement", input({ targetReflection: "/55", correctorReinforcement: "LIGHT" })],
    ["diagnosed neutralization LIGHT", input({ targetReflection: "/1", unwantedReflection: "ORANGE", unwantedReflectionSeverity: "LIGHT" })],
    ["diagnosed neutralization MEDIUM", input({ targetReflection: "/1", unwantedReflection: "ORANGE", unwantedReflectionSeverity: "MEDIUM" })],
    ["diagnosed neutralization STRONG", input({ targetReflection: "/1", unwantedReflection: "ORANGE", unwantedReflectionSeverity: "STRONG" })],
    ["combined corrector and diagnosed reflection", input({ targetReflection: "/55", correctorReinforcement: "LIGHT", unwantedReflection: "ORANGE", unwantedReflectionSeverity: "MEDIUM" })],
    ["anticipated and diagnosed corrector overlap", input({ currentHairColor: "3", targetLevel: 5, targetReflection: "/1", unwantedReflection: "RED", unwantedReflectionSeverity: "STRONG" })],
    ["manual corrector reaches shared six-gram ceiling", input({ currentHairColor: "4", targetLevel: 6, targetReflection: "/57", correctorReinforcement: "STRONG" })],
    ["0/0 NONE valid", input({ zeroZeroUse: "NONE" })],
    ["0/0 NONE rejected by condition", input({ zeroZeroUse: "NONE", hairCondition: "CLEARLY_DAMAGED" })],
    ["LIGHT_DILUTION valid", input({ zeroZeroUse: "LIGHT_DILUTION" })],
    ["LIGHT_DILUTION rejected with grey", input({ zeroZeroUse: "LIGHT_DILUTION", greyPercentage: 20, greyCoverageStrategy: "GREY_BLENDING" })],
    ["STRONG_DILUTION valid", input({ zeroZeroUse: "STRONG_DILUTION" })],
    ["STRONG_DILUTION rejected at high porosity", input({ zeroZeroUse: "STRONG_DILUTION", porosity: "HIGH" })],
    ["RESISTANT_GREY valid", input({ zeroZeroUse: "RESISTANT_GREY", greyPercentage: 55, greyCoverageStrategy: "FULL_COVERAGE", stubbornGrey: true })],
    ["RESISTANT_GREY rejected without stubborn-grey selector", input({ zeroZeroUse: "RESISTANT_GREY", greyPercentage: 55, greyCoverageStrategy: "FULL_COVERAGE", stubbornGrey: false })],
    ["LIGHTENING_ENHANCEMENT valid", input({ currentHairColor: "5", targetLevel: 7, targetReflection: "/1", zeroZeroUse: "LIGHTENING_ENHANCEMENT" })],
    ["LIGHTENING_ENHANCEMENT rejected for processed hair", input({ currentHairColor: "5", targetLevel: 7, targetReflection: "/1", hairHistory: "PREVIOUSLY_COLORED", zeroZeroUse: "LIGHTENING_ENHANCEMENT" })],
    ["Corrector + 0/0 combination", input({ targetReflection: "/55", correctorReinforcement: "LIGHT", zeroZeroUse: "LIGHT_DILUTION" })],
    ["Level 12 + 0/0 exception", input({ currentHairColor: "10", targetLevel: 12, targetReflection: "/1", zeroZeroUse: "LIGHT_DILUTION" })],
    ["repigmentation + 0/0", input({ hairHistory: "PREVIOUSLY_LIGHTENED", currentHairColor: "9", targetLevel: 6, zeroZeroUse: "LIGHT_DILUTION" })],
    ["post-removal + 0/0", input({ colourRemovalAssessmentPending: true, zeroZeroUse: "LIGHT_DILUTION" })],
    ["condition assessment + 0/0", input({ hairCondition: "CLEARLY_DAMAGED", zeroZeroUse: "LIGHT_DILUTION" })],
    ["unhealthy hair with actual formula", input({ hairCondition: "DRY_OR_SLIGHTLY_DAMAGED" })],
    ["corrector at 30g", input({ currentHairColor: "4", targetLevel: 6, targetReflection: "/1", totalDyeGrams: 30 })],
    ["corrector at 45.7g", input({ currentHairColor: "4", targetLevel: 6, targetReflection: "/1", totalDyeGrams: 45.7 })],
    ["corrector at 60.1g", input({ currentHairColor: "4", targetLevel: 6, targetReflection: "/1", totalDyeGrams: 60.1 })],
    ["0/0 at 30g", input({ zeroZeroUse: "LIGHT_DILUTION", totalDyeGrams: 30 })],
    ["0/0 at 45.7g", input({ zeroZeroUse: "LIGHT_DILUTION", totalDyeGrams: 45.7 })],
    ["0/0 at 60.1g", input({ zeroZeroUse: "LIGHT_DILUTION", totalDyeGrams: 60.1 })],
  ] as const)("matches Employee after shared Corrector/0/0 orchestration for %s", (_name, args) => {
    const { solver, employee, employeeStatus, employeeComponents } = solverEmployeeSnapshot(args);
    expect(solver.status).toBe(employeeStatus);
    const employeeChemicalRules = employee.trace?.chemicalRules ?? [];
    const developerTraceStart = employeeChemicalRules.findIndex((entry) => entry.rule === "DYE_DEVELOPER_STATUS");
    const employeeAdjustmentTrace = developerTraceStart < 0 ? employeeChemicalRules : employeeChemicalRules.slice(0, developerTraceStart);
    expect(solver.chemicalTrace).toEqual(employeeAdjustmentTrace);
    expect(employeeChemicalRules.slice(0, employeeAdjustmentTrace.length)).toEqual(solver.chemicalTrace);
    expect(solver.components).toEqual(employeeComponents);
    expect(solver.components.map((part) => part.code)).toEqual(employee.formula?.map((part) => part.code) ?? []);
    expect(solver.reasonCodes).toEqual(expectedEmployeeReasonCodes(employee));
    expect(solver.warningCodes).toEqual(expectedEmployeeWarningCodes(employee));
    expect(solver.totalDyeGramsProvisional).toBe(employee.formula === null ? null : args.totalDyeGrams);
    expectSolverDecisionFieldParity(solver, employee);
  });

  it("passes the existing employee oxidant volume, processing window, and checkpoint without recalculation", () => {
    const cases = [
      input({ currentHairColor: "5", targetLevel: 6 }),
      input({ currentHairColor: "5", targetLevel: 7 }),
      input({ currentHairColor: "5", targetLevel: 8 }),
    ];
    const decisions = cases.map((args) => {
      const solver = solveDyeFormula(args);
      const employee = employeeInput(args);
      expectSolverDecisionFieldParity(solver, employee);
      return {
        volume: solver.oxidantVolume,
        min: solver.processingTimeMin,
        max: solver.processingTimeMax,
        checkpoint: solver.processingCheckpointMinutes,
      };
    });
    expect(decisions).toEqual([
      { volume: 10, min: 20, max: 20, checkpoint: 15 },
      { volume: 20, min: 35, max: 40, checkpoint: 35 },
      { volume: 30, min: 40, max: 45, checkpoint: 40 },
    ]);
  });

  it("preserves the shared anticipated/diagnosed corrector non-stacking decision", () => {
    const args = input({
      currentHairColor: "3",
      targetLevel: 5,
      targetReflection: "/1",
      unwantedReflection: "RED",
      unwantedReflectionSeverity: "STRONG",
    });
    const { solver, employee } = solverEmployeeSnapshot(args);
    expect(employee.status).toBe("NEEDS_CORRECTOR_ASSESSMENT");
    expect(solver.status).toBe("assessment_required");
    expect(solver.components).toEqual([]);
    expect(solver.reasonCodes).toEqual(expectedEmployeeReasonCodes(employee));
    expect(solver.warningCodes).toEqual(expectedEmployeeWarningCodes(employee));
  });

  it("preserves the shared six-gram corrector ceiling assessment", () => {
    const args = input({
      currentHairColor: "4",
      targetLevel: 6,
      targetReflection: "/57",
      correctorReinforcement: "STRONG",
    });
    const { solver, employee } = solverEmployeeSnapshot(args);
    expect(employee.status).toBe("NEEDS_CORRECTOR_ASSESSMENT");
    const ceilingTrace = employee.trace?.chemicalRules.find((entry) => entry.rule === "CORRECTOR_TOTAL_CEILING");
    expect(ceilingTrace?.detail).toContain("BLUE 4.8g + RED 3g = 7.8g");
    expect(ceilingTrace?.detail).toContain("ceiling 6g");
    expect(employee.formula).toBeNull();
    expect(solver.status).toBe("assessment_required");
    expect(solver.components).toEqual([]);
    expect(solver.totalDyeGramsProvisional).toBeNull();
    expect(solver.reasonCodes).toEqual(expectedEmployeeReasonCodes(employee));
    expect(solver.warningCodes).toEqual(expectedEmployeeWarningCodes(employee));
    expect(solver.developerGramsConfirmed).toBeNull();
    expect(solver.approvedForFormulaExecution).toBe(false);
  });

  it("uses diagnosed-neutralization severity as an actual policy input", () => {
    const cases = (["LIGHT", "MEDIUM", "STRONG"] as const).map((severity) =>
      solveDyeFormula(input({ targetReflection: "/1", unwantedReflection: "ORANGE", unwantedReflectionSeverity: severity })));
    expect(cases.every((result) => result.status === "selected")).toBe(true);
    const correctorGrams = cases.map((result) =>
      result.components.find((part) => part.code === "BLUE")?.gramsProvisional ?? null);
    expect(new Set(correctorGrams).size).toBeGreaterThan(1);
  });

  it("compares every base shade result to Chemical Brain status, exact fractions, and trace-derived reasons", () => {
    const args = input({ greyPercentage: 55, greyCoverageStrategy: "FULL_COVERAGE", totalDyeGrams: 45.7 });
    const solver = solveDyeFormula(args);
    const brain = deriveChemicalBrain({
      currentHairColor: args.currentHairColor,
      targetColor: String(args.targetLevel),
      greyPercentage: args.greyPercentage ?? 0,
      porosity: args.porosity,
      ...(args.greyCoverageStrategy == null ? {} : { greyCoverageStrategy: args.greyCoverageStrategy }),
      stubbornGrey: args.stubbornGrey === true,
    });
    expect(solver.status).toBe(brain.formula ? "selected" : brain.status === "NEEDS REPIGMENTATION ASSESSMENT" ? "assessment_required" : "blocked");
    if (brain.formula && solver.status === "selected") {
      expect(solver.components.map((part) => [part.code, part.percent]))
        .toEqual(brain.formula.map((part) => [part.code, part.fraction.numerator / part.fraction.denominator * 100]));
      expect(solver.components.map((part) => part.gramsProvisional))
        .toEqual(brain.formula.map((part) => 45.7 * part.fraction.numerator / part.fraction.denominator));
    }
  });

  it("uses the shared adjustment orchestrator and reports one hair-condition warning", () => {
    const args = input({ hairCondition: "DRY_OR_SLIGHTLY_DAMAGED" });
    const { solver, employee, employeeStatus, employeeComponents } = solverEmployeeSnapshot(args);
    expect(solver.status).toBe(employeeStatus);
    expect(solver.components).toEqual(employeeComponents);
    expect(solver.reasonCodes).toEqual(expectedEmployeeReasonCodes(employee));
    expect(solver.warningCodes.filter((code) => code === "HAIR_CONDITION_WARNING")).toHaveLength(1);
    expect(solver.warningCodes).toEqual(expectedEmployeeWarningCodes(employee));
  });

  it.each([
    ["null", null],
    ["undefined", undefined],
  ] as const)("derives the same selected formula without %s totalDyeGrams", (_label, totalDyeGrams) => {
    const weighted = solveDyeFormula(input({ totalDyeGrams: 60 }));
    const absent = solveDyeFormula(input({ totalDyeGrams }));
    expect(absent.status).toBe(weighted.status);
    expect(absent.components.map(({ code, percent }) => ({ code, percent })))
      .toEqual(weighted.components.map(({ code, percent }) => ({ code, percent })));
    expect(absent.components.every((part) => part.gramsProvisional === null)).toBe(true);
    expect(absent.totalDyeGramsProvisional).toBeNull();
    expect(absent.oxidantGramsProvisional).toBeNull();
    expect(absent.mixingRatio).toBe(weighted.mixingRatio);
    expect(absent.oxidantVolume).toBe(weighted.oxidantVolume);
    expect(absent.processingTimeMin).toBe(weighted.processingTimeMin);
    expect(absent.processingTimeMax).toBe(weighted.processingTimeMax);
    expect(absent.processingCheckpointMinutes).toBe(weighted.processingCheckpointMinutes);
    expect({
      repigmentationStep: absent.repigmentationStep,
      totalProcessingMinutes: absent.totalProcessingMinutes,
      stubbornGrey: absent.stubbornGrey,
      greyDistributionLevel: absent.greyDistributionLevel,
      explanation: absent.explanation,
      salonNote: absent.salonNote,
      blockingReason: absent.blockingReason,
      conditionWarning: absent.conditionWarning,
      chemicalTrace: absent.chemicalTrace,
    }).toEqual({
      repigmentationStep: weighted.repigmentationStep,
      totalProcessingMinutes: weighted.totalProcessingMinutes,
      stubbornGrey: weighted.stubbornGrey,
      greyDistributionLevel: weighted.greyDistributionLevel,
      explanation: weighted.explanation,
      salonNote: weighted.salonNote,
      blockingReason: weighted.blockingReason,
      conditionWarning: weighted.conditionWarning,
      chemicalTrace: weighted.chemicalTrace,
    });
    expect(absent.reasonCodes).toEqual(weighted.reasonCodes);
    expect(absent.warningCodes).toEqual(weighted.warningCodes);
    expect(absent.developerGramsConfirmed).toBeNull();
    expect(absent.approvedForFormulaExecution).toBe(false);
  });

  it.each([
    ["zero", 0],
    ["negative", -1],
    ["NaN", Number.NaN],
    ["Infinity", Number.POSITIVE_INFINITY],
  ] as const)("blocks invalid %s totalDyeGrams", (_label, totalDyeGrams) => {
    const result = solveDyeFormula(input({ totalDyeGrams }));
    expect(result.status).toBe("blocked");
    expect(result.reasonCodes).toEqual(["INVALID_DYE_GRAMS"]);
    expect(result.components).toEqual([]);
    expect(result.totalDyeGramsProvisional).toBeNull();
  });

  it.each([
    ["grey", input({ greyPercentage: 55, greyCoverageStrategy: "FULL_COVERAGE" })],
    ["Corrector", input({ targetReflection: "/55", correctorReinforcement: "LIGHT" })],
    ["0/0", input({ zeroZeroUse: "LIGHT_DILUTION" })],
  ] as const)("keeps %s derivation independent of absent weight", (_label, args) => {
    const weighted = solveDyeFormula(args);
    const absent = solveDyeFormula({ ...args, totalDyeGrams: undefined });
    expect(absent.status).toBe(weighted.status);
    expect(absent.components.map(({ code, percent }) => ({ code, percent })))
      .toEqual(weighted.components.map(({ code, percent }) => ({ code, percent })));
    expect(absent.components.every((part) => part.gramsProvisional === null)).toBe(true);
    expect(absent.totalDyeGramsProvisional).toBeNull();
    expect(absent.oxidantGramsProvisional).toBeNull();
    expect(absent.mixingRatio).toBe(weighted.mixingRatio);
    expect(absent.oxidantVolume).toBe(weighted.oxidantVolume);
    expect(absent.processingTimeMin).toBe(weighted.processingTimeMin);
    expect(absent.processingTimeMax).toBe(weighted.processingTimeMax);
    expect(absent.processingCheckpointMinutes).toBe(weighted.processingCheckpointMinutes);
    expect({
      repigmentationStep: absent.repigmentationStep,
      totalProcessingMinutes: absent.totalProcessingMinutes,
      stubbornGrey: absent.stubbornGrey,
      greyDistributionLevel: absent.greyDistributionLevel,
      explanation: absent.explanation,
      salonNote: absent.salonNote,
      blockingReason: absent.blockingReason,
      conditionWarning: absent.conditionWarning,
      chemicalTrace: absent.chemicalTrace,
    }).toEqual({
      repigmentationStep: weighted.repigmentationStep,
      totalProcessingMinutes: weighted.totalProcessingMinutes,
      stubbornGrey: weighted.stubbornGrey,
      greyDistributionLevel: weighted.greyDistributionLevel,
      explanation: weighted.explanation,
      salonNote: weighted.salonNote,
      blockingReason: weighted.blockingReason,
      conditionWarning: weighted.conditionWarning,
      chemicalTrace: weighted.chemicalTrace,
    });
  });

  it.each([
    ["assessment", input({ colourRemovalAssessmentPending: true })],
    ["blocked", input({ greyPercentage: 55, greyCoverageStrategy: null })],
  ] as const)("preserves %s priority when weight is absent", (_label, args) => {
    const weighted = solveDyeFormula(args);
    const absent = solveDyeFormula({ ...args, totalDyeGrams: null });
    expect(absent.status).toBe(weighted.status);
    expect(absent.reasonCodes).toEqual(weighted.reasonCodes);
    expect(absent.explanation).toEqual(weighted.explanation);
    expect(absent.components).toEqual([]);
  });

  it("passes 120g through as provisional oxidant grams at 1:1", () => {
    const result = solveDyeFormula(input({ totalDyeGrams: 120 }));
    expect(result.status).toBe("selected");
    expect(result.mixingRatio).toBe("1:1");
    expect(result.oxidantGramsProvisional).toBe(120);
  });

  it("preserves omitted stubbornGrey as an omitted solver result field", () => {
    const result = solveDyeFormula(input({ stubbornGrey: undefined }));
    expect(result.stubbornGrey).toBeUndefined();
  });

  it("does not preflight-block Corrector or 0/0 solely because either selector is present", async () => {
    const { readFile } = await import("node:fs/promises");
    const source = await readFile(new URL("../../src/app/dye-formula-gates.ts", import.meta.url), "utf8");
    expect(source.includes(["return stop(", '"assessment_required"', '"ZERO_ZERO_ASSESSMENT_REQUIRED"'].join(" "))).toBe(false);
    expect(source.includes(["return stop(", '"assessment_required"', '"CORRECTOR_ASSESSMENT_REQUIRED"'].join(" "))).toBe(false);
  });

  it("blocks a non-DYE service explicitly without falling back to DYE", () => {
    const result = solveDyeFormula(input({ serviceType: "TONER" }));
    expect(result.status).toBe("blocked");
    expect(result.reasonCodes).toEqual(["SERVICE_TYPE_NOT_DYE"]);
    expect(result.components).toEqual([]);
  });

  it("blocks an unavailable catalog shade without substitution", () => {
    const args = input({ targetLevel: 6, availableCatalogCodes: availableCatalogCodes.filter((code) => code !== "6") });
    const result = solveDyeFormula(args);
    expect(result.status).toBe("blocked");
    expect(result.reasonCodes).toContain("NOT_IN_CATALOG");
    expect(result.components).toEqual([]);
  });

  it("keeps Corrector plus 0/0 in assessment with no components", () => {
    const result = solveDyeFormula(input({
      targetReflection: "/1",
      correctorReinforcement: "LIGHT",
      zeroZeroUse: "LIGHT_DILUTION",
    }));
    expect(result.status).toBe("assessment_required");
    expect(result.reasonCodes).toContain("ZERO_ZERO_ASSESSMENT_REQUIRED");
    expect(result.components).toEqual([]);
  });

  it("preserves repigmentation assessment from the explicit hair-history/current-level inputs", () => {
    const result = solveDyeFormula(input({
      hairHistory: "PREVIOUSLY_LIGHTENED",
      currentHairColor: "9",
      targetLevel: 6,
      targetReflection: "NATURAL",
    }));
    expect(result.status).toBe("assessment_required");
    expect(result.reasonCodes).toContain("REPIGMENTATION_REQUIRED");
    expect(result.components).toEqual([]);
  });

  it("preserves the external post-removal assessment with a narrow explicit trigger", () => {
    const result = solveDyeFormula(input({ colourRemovalAssessmentPending: true }));
    expect(result.status).toBe("assessment_required");
    expect(result.reasonCodes).toContain("COLOUR_REMOVAL_REDIAGNOSIS_REQUIRED");
    expect(result.components).toEqual([]);
  });

  it("requires explicit grey strategy rather than defaulting it", () => {
    const result = solveDyeFormula(input({ greyPercentage: 55, greyCoverageStrategy: null }));
    expect(result.status).toBe("blocked");
    expect(result.reasonCodes).toContain("NO_VALID_DERIVATION");
  });

  it("proves Shadow developer-decision compatibility without asking Shadow for a formula", () => {
    const args = input();
    const solver = solveDyeFormula(args);
    const shadow = decideShadowDyeDeveloper({
      serviceType: "DYE", hairHistory: "NATURAL", currentLevel: 5, targetLevel: 6,
      ash: 0, beige: 0, greyPercentage: 0, greyStrategy: undefined, stubbornGrey: false,
      hairTexture: "unknown", hairResistance: "unknown", porosity: "NORMAL",
      hairCondition: "HEALTHY", dyeGrams: 60,
    });
    expect(solver.status).toBe("selected");
    expect(shadow.status).toBe("selected");
    expect(shadow.reasonCodes).toContain("LIFT_UP_TO_ONE_DEFAULT_10");
    expect(shadow.developerGramsConfirmed).toBeNull();
    expect(shadow.approvedForFormulaExecution).toBe(false);
    expect(solver.approvedForFormulaExecution).toBe(false);
  });

  it("compares a shared high-porosity intense-Ash target while preserving the Planner's distinct scoring path", () => {
    const args = input({
      currentHairColor: "5/00", targetLevel: 6, targetReflection: "/55",
      porosity: "HIGH", totalDyeGrams: 30,
    });
    const solver = solveDyeFormula(args);
    const planner = planDiagnosisMixShadow({
      zoneId: "roots", serviceType: "DYE", currentShadeCode: "5/00",
      hairHistory: "NATURAL", greyPercentage: 0, porosity: "HIGH", hairCondition: "HEALTHY",
    }, {
      targetLevel: 6, reflection: { red: 1 },
      reflectionIntensity: 1.5, totalGrams: 30,
    }, buildNumericShadeCards());
    expect(solver.status).toBe("selected");
    expect(solver.components).toEqual([
      {
        code: "6/55",
        fraction: { numerator: 1, denominator: 2 },
        explanation: "High porosity can increase pigment uptake and deposit intensity. Reduce the intense reflection by blending it with the same-level natural shade.",
        percent: 50,
        gramsProvisional: 15,
      },
      {
        code: "6",
        fraction: { numerator: 1, denominator: 2 },
        explanation: "The natural component reduces intense pigment concentration and helps limit excessive deposit on highly porous hair.",
        percent: 50,
        gramsProvisional: 15,
      },
    ]);
    expect(planner.status).toBe("ready-shadow");
    expect(planner.candidates[0]?.components).toEqual([{ shadeCode: "6/55", grams: 30 }]);
    expect(planner.approvedForFormulaExecution).toBe(false);
    expect(planner.candidates[0]?.components.map((part) => part.shadeCode))
      .not.toEqual(solver.components.map((part) => part.code));
  });

  it("preserves Employee Base component fractions and explanations across the formula roles", () => {
    const cases = [
      ["simple", input()],
      ["grey Natural", input({ greyPercentage: 55, greyCoverageStrategy: "FULL_COVERAGE" })],
      ["corrector", input({ targetReflection: "/55", correctorReinforcement: "LIGHT" })],
      ["0/0", input({ zeroZeroUse: "LIGHT_DILUTION" })],
    ] as const;

    for (const [label, args] of cases) {
      const { solver, employee } = solverEmployeeSnapshot(args);
      expect(solver.status, label).toBe("selected");
      expect(solver.components.map(({ code, fraction, explanation, percent }) =>
        ({ code, fraction, explanation, percent }))).toEqual(
        (employee.formula ?? []).map((part) => ({
          code: part.code,
          fraction: part.fraction,
          explanation: part.explanation,
          percent: part.fraction.numerator / part.fraction.denominator * 100,
        })),
      );
      expect(solver.components.map((part) => part.code)).toEqual(employee.formula?.map((part) => part.code));
    }
  });

  it("preserves exact one-sixth fractions when percent is repeating", () => {
    const result = solveDyeFormula(input({
      currentHairColor: "4",
      targetLevel: 6,
      zeroZeroUse: "LIGHTENING_ENHANCEMENT",
    }));
    const zeroZero = result.components.find((part) => part.code === "0/0");
    expect(result.status).toBe("selected");
    expect(zeroZero?.fraction).toEqual({ numerator: 1, denominator: 6 });
    expect(zeroZero?.percent).toBeCloseTo(100 / 6, 12);
    if (zeroZero === undefined) return;
    expect(zeroZero.fraction.numerator / zeroZero.fraction.denominator).not.toBe(
      Math.round(zeroZero.percent * 1000) / 100_000,
    );
  });

  it("returns positive-denominator, reduced integer fractions summing exactly to one", () => {
    const cases = [
      input(),
      input({ greyPercentage: 55, greyCoverageStrategy: "FULL_COVERAGE" }),
      input({ targetReflection: "/55", correctorReinforcement: "LIGHT" }),
      input({ zeroZeroUse: "LIGHT_DILUTION" }),
      input({ currentHairColor: "4", targetLevel: 6, zeroZeroUse: "LIGHTENING_ENHANCEMENT" }),
    ];
    for (const args of cases) {
      const result = solveDyeFormula(args);
      if (result.status !== "selected") continue;
      expect(result.components.reduce((sum, part) =>
        sum + part.fraction.numerator / part.fraction.denominator, 0)).toBe(1);
      for (const part of result.components) {
        expect(Number.isInteger(part.fraction.numerator)).toBe(true);
        expect(Number.isInteger(part.fraction.denominator)).toBe(true);
        expect(part.fraction.denominator).toBeGreaterThan(0);
        let left = Math.abs(part.fraction.numerator);
        let right = Math.abs(part.fraction.denominator);
        while (right !== 0) [left, right] = [right, left % right];
        expect(left).toBe(1);
      }
    }
  });

  it.each([
    ["null", null],
    ["undefined", undefined],
  ] as const)("keeps fraction and explanation unchanged with %s weight", (_label, totalDyeGrams) => {
    const weighted = solveDyeFormula(input({ totalDyeGrams: 60 }));
    const absent = solveDyeFormula(input({ totalDyeGrams }));
    expect(absent.components.map(({ code, fraction, explanation, percent }) =>
      ({ code, fraction, explanation, percent }))).toEqual(
      weighted.components.map(({ code, fraction, explanation, percent }) =>
        ({ code, fraction, explanation, percent })),
    );
    expect(absent.components.every((part) => part.gramsProvisional === null)).toBe(true);
  });

  it("keeps repigmentation step components identical to the Employee Base source", () => {
    const args = input({
      hairHistory: "PREVIOUSLY_LIGHTENED",
      currentHairColor: "9",
      targetLevel: 6,
      targetReflection: "NATURAL",
    });
    const solver = solveDyeFormula(args);
    const employee = employeeInput(args);
    expect(solver.status).toBe("assessment_required");
    expect(solver.repigmentationStep?.formula.map(({ code, fraction, explanation }) =>
      ({ code, fraction, explanation }))).toEqual(
      employee.repigmentationStep?.formula.map(({ code, fraction, explanation }) =>
        ({ code, fraction, explanation })),
    );
  });

  it("keeps execution and confirmed developer grams closed", () => {
    const result = solveDyeFormula(input({ totalDyeGrams: 30.3 }));
    expect(result.developerGramsConfirmed).toBeNull();
    expect(result.approvedForFormulaExecution).toBe(false);
    expect(result.components.reduce((sum, part) => sum + (part.gramsProvisional ?? 0), 0)).toBeCloseTo(30.3, 8);
  });
});

 
describe("Employee DYE adjustment orchestration", () => {
  it("routes the Employee pipeline through the shared adjustment orchestrator", async () => {
    const { readFile } = await import("node:fs/promises");
    const source = await readFile(new URL("../../src/app/employee-input-model.ts", import.meta.url), "utf8");
    expect(source).toContain("applyDyeFormulaAdjustments(");
    expect(source).not.toContain("applyAutomaticCorrectors(");
    expect(source).not.toContain("applyDiagnosedNeutralization(");
    expect(source).not.toContain("applyEmployeeZeroZero(");
  });

  it("preserves the selected corrector adjustment result", () => {
    const result = employeeInput(input({ targetReflection: "/55", correctorReinforcement: "LIGHT" }));
    expect(result.formula).not.toBeNull();
    expect(result.formula?.some((part) => part.code === "RED")).toBe(true);
    expect(result.formula?.reduce((sum, part) => sum + (part.grams ?? 0), 0)).toBeCloseTo(60, 6);
    expect(result.approvedForFormulaExecution).toBe(false);
  });

  it("preserves the optional 0/0 dilution result", () => {
    const result = employeeInput(input({ zeroZeroUse: "LIGHT_DILUTION" }));
    expect(result.status).toBe("DIRECT_MATCH");
    expect(result.formula?.find((part) => part.code === "0/0")?.grams).toBe(12);
    expect(result.formula?.reduce((sum, part) => sum + (part.grams ?? 0), 0)).toBeCloseTo(60, 6);
    expect(result.approvedForFormulaExecution).toBe(false);
  });
});

describe("final adjusted DYE developer ratio", () => {
  it.each([
    ["ordinary formula", input()],
    ["Corrector adjustment", input({ targetReflection: "/55", correctorReinforcement: "LIGHT" })],
    ["0/0 adjustment", input({ zeroZeroUse: "LIGHT_DILUTION" })],
    ["Corrector plus 0/0", input({ targetReflection: "/55", correctorReinforcement: "LIGHT", zeroZeroUse: "LIGHT_DILUTION" })],
    ["missing weight null", input({ totalDyeGrams: null })],
    ["missing weight undefined", input({ totalDyeGrams: undefined })],
  ] as const)("exposes the numeric post-adjustment developer ratio for %s", (_label, args) => {
    const result = solveDyeFormula(args);
    expect(result.status).toBe("selected");
    expect(result.developerRatio).toBe(1);
    expect(result.chemicalTrace).toContainEqual({ rule: "DEVELOPER_RATIO", detail: "1" });
    expect(result.developerGramsConfirmed).toBeNull();
    expect(result.approvedForFormulaExecution).toBe(false);
  });

  it("does not invent a Developer ratio when the solver blocks before final Developer selection", () => {
    const result = solveDyeFormula(input({
      hairHistory: "PREVIOUSLY_COLORED",
      currentHairColor: "6",
      targetLevel: 7,
    }));
    expect(result.status).toBe("assessment_required");
    expect(result.oxidantVolume).toBeNull();
    expect(result.developerRatio).toBeNull();
  });

  it("keeps invalid-weight rejection ahead of Developer selection", () => {
    const result = solveDyeFormula(input({ totalDyeGrams: 0 }));
    expect(result.status).toBe("blocked");
    expect(result.reasonCodes).toEqual(["INVALID_DYE_GRAMS"]);
    expect(result.developerRatio).toBeNull();
  });
});
