import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { adaptEmployeeDyeFormula } from "../../src/app/employee-dye-adapter.js";
import { solveDyeFormula } from "../../src/app/dye-formula-solver.js";
import type { EmployeeInputValues } from "../../src/app/employee-input-values.js";
import type { DyeFormulaReflection } from "../../src/app/dye-formula-gates.js";
import { targetReflectionOptionsForLevel } from "../../src/app/employee-input-catalog.js";
import { deriveEmployeeInput, deriveEmployeeInputZones } from "../../src/app/employee-input-model.js";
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

function isDyeFormulaReflection(value: string): value is DyeFormulaReflection {
  return value === "NATURAL" || /^\/\d+$/.test(value);
}

function solverInput(employee: EmployeeInputValues, totalDyeGrams: number | null) {
  const option = targetReflectionOptionsForLevel(employee.targetLevel)
    .find((candidate) => candidate.value === employee.targetReflection);
  if (!option || !isDyeFormulaReflection(option.value)) throw new Error("Employee fixture target reflection is not valid for its level.");
  return {
    serviceType: employee.serviceType ?? "DYE",
    hairHistory: employee.hairHistory,
    currentHairColor: employee.currentShadeCode,
    targetLevel: Number(employee.targetLevel),
    targetReflection: option.value,
    greyPercentage: employee.greyPercentage,
    stubbornGrey: employee.stubbornGrey,
    greyCoverageStrategy: employee.greyCoverageStrategy ?? null,
    porosity: employee.porosity,
    hairCondition: employee.hairCondition,
    correctorReinforcement: employee.correctorReinforcement ?? "NONE",
    unwantedReflection: employee.unwantedReflection,
    unwantedReflectionSeverity: employee.unwantedReflectionSeverity,
    zeroZeroUse: employee.zeroZeroUse ?? "NONE",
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
    const expectedStatus = solver.status === "selected"
      ? Number.isInteger(Number(employee.targetLevel)) ? "DIRECT_MATCH" : "DERIVED_FRACTIONAL_LEVEL"
      : solver.reasonCodes[0] === "REPIGMENTATION_REQUIRED" ? "NEEDS REPIGMENTATION ASSESSMENT"
        : solver.reasonCodes[0] === "PREVIOUS_COLOR_OR_LIGHTENING_CANNOT_BE_LIFTED" || solver.reasonCodes[0] === "NATURAL_LIFT_EXCEEDS_THREE_LEVELS" ? "NEEDS LIGHTENING ASSESSMENT"
          : solver.reasonCodes[0] === "NEEDS_HIGH_LIFT_ASSESSMENT" ? "NEEDS_HIGH_LIFT_ASSESSMENT"
            : solver.reasonCodes[0] === "CORRECTOR_ASSESSMENT_REQUIRED" ? "NEEDS_CORRECTOR_ASSESSMENT"
              : solver.reasonCodes[0] === "ZERO_ZERO_ASSESSMENT_REQUIRED" ? "يلزم تقييم قبل استعمال 0/0"
                : solver.reasonCodes[0] === "HAIR_CONDITION_REQUIRES_ASSESSMENT" ? "NEEDS_CONDITION_ASSESSMENT"
                  : solver.reasonCodes[0] === "COLOUR_REMOVAL_REDIAGNOSIS_REQUIRED" ? "NEEDS_POST_REMOVAL_ASSESSMENT"
                    : solver.reasonCodes[0] === "NOT_IN_CATALOG" ? "NOT IN CATALOG" : "BLOCKED - NO VALID DERIVATION";
    expect(adapted.status).toBe(expectedStatus);
    expect(adapted.formula).toEqual(solver.status === "selected" ? solver.components.map((part) => ({
      code: part.code, fraction: part.fraction, explanation: part.explanation, grams: part.gramsProvisional,
    })) : null);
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

  it.each([
    {
      name: "previously coloured lift",
      employee: values({ hairHistory: "PREVIOUSLY_COLORED", currentShadeCode: "7/3", targetLevel: "7.25", targetReflection: "/3", unwantedReflection: "NONE" }),
      status: "NEEDS LIGHTENING ASSESSMENT",
      reasonCodes: ["PREVIOUS_COLOR_OR_LIGHTENING_CANNOT_BE_LIFTED"],
      blockingReason: "PREVIOUS_COLOR_OR_LIGHTENING_CANNOT_BE_LIFTED",
      explanation: ["الصبغة ما بتفتح لون موجود. بدها تقييم تفتيح قبل التركيبة."],
    },
    {
      name: "previously lightened lift",
      employee: values({ hairHistory: "PREVIOUSLY_LIGHTENED", currentShadeCode: "9/3", targetLevel: "10", targetReflection: "/17", unwantedReflection: "NONE" }),
      status: "NEEDS LIGHTENING ASSESSMENT",
      reasonCodes: ["PREVIOUS_COLOR_OR_LIGHTENING_CANNOT_BE_LIFTED"],
      blockingReason: "PREVIOUS_COLOR_OR_LIGHTENING_CANNOT_BE_LIFTED",
      explanation: ["الصبغة ما بتفتح لون موجود. بدها تقييم تفتيح قبل التركيبة."],
    },
    {
      name: "whole target absent from catalog",
      employee: values({ hairHistory: "PREVIOUSLY_COLORED", currentShadeCode: "7/3", targetLevel: "8", targetReflection: "/85", unwantedReflection: "NONE" }),
      status: "NOT IN CATALOG",
      reasonCodes: ["NOT_IN_CATALOG"],
      blockingReason: undefined,
      explanation: ["كود الهدف الصحيح غير متوفر كدرجة عادية مؤهلة في كتالوج Moda&Styling: 8/85."],
    },
    {
      name: "fractional 7.5/85 absent upper catalog code",
      employee: values({ currentShadeCode: "6/3", targetLevel: "7.5", targetReflection: "/85" }),
      status: "NOT IN CATALOG",
      reasonCodes: ["NOT_IN_CATALOG"],
      blockingReason: undefined,
      explanation: ["أكواد الانعكاس المختار غير متوفرة معاً في المستوى المطلوب: 7/85 و8/85."],
    },
    {
      name: "0/0 lightening enhancement four-level lift",
      employee: values({ currentShadeCode: "4", targetLevel: "8", targetReflection: "NATURAL", greyCoverageStrategy: "GREY_BLENDING", zeroZeroUse: "LIGHTENING_ENHANCEMENT" }),
      status: "يلزم تقييم قبل استعمال 0/0",
      reasonCodes: ["ZERO_ZERO_ASSESSMENT_REQUIRED"],
      blockingReason: undefined,
      explanation: ["الهدف يتجاوز نطاق تقوية التفتيح؛ لا تتجاوزي فرق ثلاثة مستويات."],
    },
  ])("preserves Base employee output for $name across solver and adapter", ({ employee, status, reasonCodes, blockingReason, explanation }) => {
    const solver = solveDyeFormula(solverInput(employee, 60));
    const adapted = adaptEmployeeDyeFormula(employee, 60);
    const employeeResult = deriveEmployeeInput(employee, 60);

    for (const result of [adapted, employeeResult]) {
      expect(result.status).toBe(status);
      expect(result.blockingReason).toBe(blockingReason);
      expect(result.explanation).toEqual(explanation);
      expect(result.salonNote).toBeUndefined();
      expect(result.formula).toBeNull();
      expect(result.mixingRatio).toBeNull();
      expect(result.oxidantGrams).toBeNull();
      expect(result.oxidantVolume).toBeNull();
      expect(result.processingTimeMin).toBeNull();
      expect(result.processingTimeMax).toBeNull();
      expect(result.processingCheckpointMinutes).toBeNull();
      expect(result.approvedForFormulaExecution).toBe(false);
    }
    expect(solver.status).toBe(status === "يلزم تقييم قبل استعمال 0/0" ? "assessment_required" : "blocked");
    expect(solver.reasonCodes).toEqual(reasonCodes);
    expect(solver.blockingReason).toBe(blockingReason);
    expect(solver.explanation).toEqual(explanation);
    expect(solver.salonNote).toBeUndefined();
    expect(solver.components).toEqual([]);
    expect(solver.mixingRatio).toBeNull();
    expect(solver.oxidantGramsProvisional).toBeNull();
    expect(solver.oxidantVolume).toBeNull();
    expect(solver.processingTimeMin).toBeNull();
    expect(solver.processingTimeMax).toBeNull();
    expect(solver.processingCheckpointMinutes).toBeNull();
    expect(solver.developerGramsConfirmed).toBeNull();
    expect(solver.approvedForFormulaExecution).toBe(false);
  });

  it("keeps the mixed lengths zone blocked by the same Base lift decision", () => {
    const zones = deriveEmployeeInputZones(
      { serviceType: "DYE", targetLevel: "6.5", targetReflection: "/85" },
      { hairHistory: "NATURAL", currentShadeCode: "5/3", greyPercentage: 0, porosity: "NORMAL", weight: 30, hairCondition: "HEALTHY" },
      { hairHistory: "PREVIOUSLY_COLORED", currentShadeCode: "6/3", greyPercentage: 0, porosity: "NORMAL", weight: 60, hairCondition: "HEALTHY" },
    );
    expect(zones.executionReady).toBe(false);
    expect(zones.blockedZones).toMatchObject([{
      zone: "الأطوال",
      status: "NEEDS LIGHTENING ASSESSMENT",
      explanation: ["الصبغة ما بتفتح لون موجود. بدها تقييم تفتيح قبل التركيبة."],
    }]);
    expect(zones.roots).toBeNull();
    expect(zones.lengths).toBeNull();
    expect(zones.totalDyeGrams).toBeNull();
    expect(zones.totalOxidantGrams).toBeNull();
    expect(zones.startOrder).toBeNull();
    expect(zones.staggerMinutes).toBeNull();
    expect(zones.applicationInstruction).toBeNull();
  });

  it("keeps blockingReason owned by one shared type and never synthesizes it in the adapter", async () => {
    const adapter = await readFile(new URL("../../src/app/employee-dye-adapter.ts", import.meta.url), "utf8");
    const resultTypes = await readFile(new URL("../../src/app/employee-input-result.ts", import.meta.url), "utf8");
    const adjustments = await readFile(new URL("../../src/app/dye-formula-adjustments.ts", import.meta.url), "utf8");
    const solver = await readFile(new URL("../../src/app/dye-formula-solver.ts", import.meta.url), "utf8");
    expect(resultTypes).toContain("export type EmployeeInputBlockingReason");
    expect(adjustments).toContain('import type { EmployeeInputBlockingReason } from "./employee-input-result.js"');
    expect(adjustments).not.toMatch(/blockingReason\?:\s*"/);
    expect(adapter).toContain("decision.blockingReason");
    expect(adapter).not.toContain("reasonCodes");
    expect(adapter).not.toContain("PREVIOUS_COLOR_OR_LIGHTENING_CANNOT_BE_LIFTED");
    expect(adapter).not.toContain("الصبغة ما بتفتح لون موجود");
    expect(solver).toContain("blockingReason: adjusted.blockingReason");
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
