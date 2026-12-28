import { describe, expect, it, vi } from "vitest";
import modaStylingCatalog from "../../data/elgon/italy/moda-styling.catalog.json";
import { deriveEmployeeDyeAdapter, buildEmployeeDyeSolverInput } from "../../src/app/employee-dye-adapter.js";
import { solveDyeFormula } from "../../src/app/dye-formula-solver.js";
import {
  decideShadowDyeLiftLowlightService,
  type ShadowServiceDecisionInput,
} from "../../src/app/shadow-dye-lift-lowlight-service-decision.js";
import type { EmployeeInputValues } from "../../src/app/employee-input-values.js";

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

type CompleteShadowServiceDecisionInput = Omit<ShadowServiceDecisionInput, "solverInput"> & {
  solverInput: NonNullable<ShadowServiceDecisionInput["solverInput"]>;
};

function decisionInput(
  overrides: Partial<EmployeeInputValues> = {},
  weight: number | null | undefined = 60,
  intent = "DYE_LIFT_LOWLIGHT",
): CompleteShadowServiceDecisionInput {
  return {
    intent,
    solverInput: buildEmployeeDyeSolverInput(values(overrides), weight, catalogCodes),
    zoneId: "midLengths",
  };
}

describe("Shadow DYE lift lowlight service decision", () => {
  it("routes natural hair with a lighter catalog target and mirrors the canonical solver", () => {
    const solverInput = buildEmployeeDyeSolverInput(values(), 60, catalogCodes);
    const input: ShadowServiceDecisionInput = { intent: "DYE_LIFT_LOWLIGHT", solverInput, zoneId: "midLengths" };
    const result = decideShadowDyeLiftLowlightService(input);
    expect(result.status).toBe("solver_routed");
    if (result.status !== "solver_routed") return;
    expect(result.solverResult).toEqual(solveDyeFormula(solverInput));
    expect(result.zoneId).toBe("midLengths");
    expect(result.developerGramsConfirmed).toBeNull();
    expect(result.approvedForFormulaExecution).toBe(false);
  });

  it.each([
    ["same level", { currentShadeCode: "5", targetLevel: "5" }],
    ["darker level", { currentShadeCode: "5", targetLevel: "4" }],
  ] as const)("routes natural hair with an equal or darker target (%s) to ordinary DYE", (_label, overrides) => {
    const result = decideShadowDyeLiftLowlightService(decisionInput(overrides));
    expect(result.status).toBe("solver_routed");
  });

  it("requires consultation for previously-coloured hair with a lighter target without invoking solver", () => {
    const solver = vi.fn(solveDyeFormula);
    const result = decideShadowDyeLiftLowlightService(
      decisionInput({ hairHistory: "PREVIOUSLY_COLORED", currentShadeCode: "6/3", targetLevel: "8" }),
      solver,
    );
    expect(result.status).toBe("consultation_required");
    expect(solver).not.toHaveBeenCalled();
    if (result.status !== "consultation_required") return;
    expect(result.reasonCodes).toContain("DYE_CANNOT_LIFT_PREVIOUS_ARTIFICIAL_COLOR");
    expect(result.components).toEqual([]);
    expect(result.developerRatio).toBeNull();
    expect(result.processingTimeMin).toBeNull();
    expect(result.processingTimeMax).toBeNull();
    expect(result.processingCheckpointMinutes).toBeNull();
    expect(result.developerGramsConfirmed).toBeNull();
    expect(result.approvedForFormulaExecution).toBe(false);
    expect(result.nextStep).toContain("مسار تفتيح منفصل");
  });

  it.each([
    ["same level", { hairHistory: "PREVIOUSLY_COLORED", currentShadeCode: "6/3", targetLevel: "6" }],
    ["darker level", { hairHistory: "PREVIOUSLY_COLORED", currentShadeCode: "6/3", targetLevel: "5" }],
  ] as const)("does not broadly block previously-coloured hair at an equal or darker target (%s)", (_label, overrides) => {
    const result = decideShadowDyeLiftLowlightService(decisionInput(overrides));
    expect(result.status).toBe("solver_routed");
  });

  it("requires assessment for unknown hair history without invoking solver", () => {
    const solver = vi.fn(solveDyeFormula);
    const result = decideShadowDyeLiftLowlightService(
      decisionInput({ hairHistory: "" }),
      solver,
    );
    expect(result.status).toBe("assessment_required");
    expect(solver).not.toHaveBeenCalled();
    if (result.status !== "assessment_required") return;
    expect(result.reasonCodes).toContain("HAIR_HISTORY_UNKNOWN");
    expect(result.components).toEqual([]);
    expect(result.developerRatio).toBeNull();
    expect(result.processingTimeMin).toBeNull();
    expect(result.developerGramsConfirmed).toBeNull();
  });

  it.each([
    ["absent target", null],
    ["non-finite target", Number.NaN],
    ["non-quarter fractional target", 6.1],
  ] as const)("requires assessment for an absent or invalid target level (%s) without invoking solver", (_label, targetLevel) => {
    const solver = vi.fn(solveDyeFormula);
    const input = decisionInput();
    const result = decideShadowDyeLiftLowlightService({
      ...input,
      solverInput: { ...input.solverInput, targetLevel },
    }, solver);
    expect(result.status).toBe("assessment_required");
    expect(solver).not.toHaveBeenCalled();
    if (result.status !== "assessment_required") return;
    expect(result.reasonCodes).toContain("TARGET_LEVEL_OR_REFLECTION_INVALID");
    expect(result.components).toEqual([]);
  });

  it("requires assessment for an absent target reflection without invoking solver", () => {
    const solver = vi.fn(solveDyeFormula);
    const input = decisionInput();
    const result = decideShadowDyeLiftLowlightService({
      ...input,
      solverInput: { ...input.solverInput, targetReflection: null },
    }, solver);
    expect(result.status).toBe("assessment_required");
    expect(solver).not.toHaveBeenCalled();
    if (result.status !== "assessment_required") return;
    expect(result.reasonCodes).toContain("TARGET_LEVEL_OR_REFLECTION_INVALID");
    expect(result.components).toEqual([]);
  });

  it("preserves NOT_IN_CATALOG for 8/85 before the previous-colour lift guard", () => {
    const solver = vi.fn(solveDyeFormula);
    const result = decideShadowDyeLiftLowlightService(
      decisionInput({ hairHistory: "PREVIOUSLY_COLORED", currentShadeCode: "6/3", targetLevel: "8", targetReflection: "/85" }),
      solver,
    );
    expect(result.status).toBe("blocked");
    expect(solver).not.toHaveBeenCalled();
    if (result.status !== "blocked") return;
    expect(result.reasonCodes).toContain("NOT_IN_CATALOG");
  });

  it("keeps Corrector plus 0/0 assessment owned by the solver", () => {
    const result = decideShadowDyeLiftLowlightService(
      decisionInput({ targetReflection: "/1", correctorReinforcement: "LIGHT", zeroZeroUse: "LIGHT_DILUTION" }),
    );
    expect(result.status).toBe("solver_routed");
    if (result.status !== "solver_routed") return;
    expect(result.solverResult.status).toBe("assessment_required");
    expect(result.solverResult.components).toEqual([]);
    expect(result.solverResult.processingTimeMin).toBeNull();
    expect(result.solverResult.processingTimeMax).toBeNull();
    expect(result.solverResult.developerGramsConfirmed).toBeNull();
    expect(result.solverResult.approvedForFormulaExecution).toBe(false);
  });

  it("preserves component fractions and explanations without weight and leaves grams null", () => {
    const input = decisionInput({ targetReflection: "/55" }, null);
    const result = decideShadowDyeLiftLowlightService(input);
    expect(result.status).toBe("solver_routed");
    if (result.status !== "solver_routed") return;
    expect(result.solverResult.status).toBe("selected");
    expect(result.solverResult.components.length).toBeGreaterThan(0);
    expect(result.solverResult.components.every((part) => part.gramsProvisional === null)).toBe(true);
    expect(result.solverResult.components.every((part) =>
      part.fraction.numerator > 0 && part.explanation.length > 0)).toBe(true);
    expect(result.solverResult.developerGramsConfirmed).toBeNull();
    expect(result.solverResult.approvedForFormulaExecution).toBe(false);
  });

  it("keeps an invalid weight blocked by the canonical solver", () => {
    const result = decideShadowDyeLiftLowlightService(decisionInput({}, 0));
    expect(result.status).toBe("solver_routed");
    if (result.status !== "solver_routed") return;
    expect(result.solverResult.status).toBe("blocked");
    expect(result.solverResult.reasonCodes).toContain("INVALID_DYE_GRAMS");
    expect(result.solverResult.components).toEqual([]);
    expect(result.solverResult.developerGramsConfirmed).toBeNull();
    expect(result.solverResult.approvedForFormulaExecution).toBe(false);
  });

  it("leaves non-DYE service intents not applicable without invoking solver", () => {
    const solver = vi.fn(solveDyeFormula);
    const result = decideShadowDyeLiftLowlightService(decisionInput({}, 60, "TONER"), solver);
    expect(result.status).toBe("not_applicable");
    expect(solver).not.toHaveBeenCalled();
    expect(result.zoneId).toBe("midLengths");
    expect(result.developerGramsConfirmed).toBeNull();
    expect(result.approvedForFormulaExecution).toBe(false);
  });

  it("requires assessment when lift lowlight solver inputs are absent", () => {
    const solver = vi.fn(solveDyeFormula);
    const result = decideShadowDyeLiftLowlightService({
      intent: "DYE_LIFT_LOWLIGHT",
      solverInput: null,
      zoneId: "midLengths",
    }, solver);
    expect(result.status).toBe("assessment_required");
    expect(solver).not.toHaveBeenCalled();
    if (result.status !== "assessment_required") return;
    expect(result.reasonCodes).toContain("SERVICE_DECISION_INPUTS_REQUIRED");
    expect(result.developerGramsConfirmed).toBeNull();
    expect(result.approvedForFormulaExecution).toBe(false);
  });

  it("does not change Employee adapter output or mutate its input", () => {
    const employeeValues = values({ targetReflection: "/55" });
    const solverInput = buildEmployeeDyeSolverInput(employeeValues, 60, catalogCodes);
    const before = deriveEmployeeDyeAdapter(employeeValues, 60, catalogCodes);
    decideShadowDyeLiftLowlightService({ intent: "DYE_LIFT_LOWLIGHT", solverInput });
    const after = deriveEmployeeDyeAdapter(employeeValues, 60, catalogCodes);
    expect(after).toEqual(before);
    expect(employeeValues.targetReflection).toBe("/55");
  });
});
