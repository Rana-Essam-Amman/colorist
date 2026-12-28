import { catalogHasOrdinaryEmployeeShade, catalogHasShade, catalogShadeLevel } from "./employee-input-catalog.js";
import { solveDyeFormula, type DyeFormulaSolverInput, type DyeFormulaSolverResult } from "./dye-formula-solver.js";

export type ShadowServiceIntent = "DYE_LIFT_LOWLIGHT" | string;

export interface ShadowServiceDecisionInput {
  readonly intent: ShadowServiceIntent;
  readonly solverInput?: (Omit<DyeFormulaSolverInput, "targetLevel" | "targetReflection"> & {
    readonly targetLevel: number | null | undefined;
    readonly targetReflection: DyeFormulaSolverInput["targetReflection"] | null | undefined;
  }) | null;
  /** Opaque caller-owned zone identity; this decision does not fan out across zones. */
  readonly zoneId?: string;
  /** Runs after catalog validation and before the canonical solver. */
  readonly validateSolverInput?: (input: NonNullable<ShadowServiceDecisionInput["solverInput"]>) => string | null;
}

type ShadowServiceDecision =
  | {
      readonly status: "not_applicable";
      readonly reasonCodes: readonly [];
      readonly zoneId?: string;
      readonly developerGramsConfirmed: null;
      readonly approvedForFormulaExecution: false;
      readonly formulaGenerationAllowed: false;
      readonly executionAllowed: false;
    }
  | {
      readonly status: "assessment_required" | "blocked" | "consultation_required";
      readonly reasonCodes: readonly string[];
      readonly nextStep: string;
      readonly zoneId?: string;
      readonly components: readonly [];
      readonly developerRatio: null;
      readonly developerGramsConfirmed: null;
      readonly processingTimeMin: null;
      readonly processingTimeMax: null;
      readonly processingCheckpointMinutes: null;
      readonly approvedForFormulaExecution: false;
      readonly formulaGenerationAllowed: false;
      readonly executionAllowed: false;
    }
  | {
      readonly status: "solver_routed";
      readonly reasonCodes: readonly [];
      readonly solverResult: DyeFormulaSolverResult;
      readonly zoneId?: string;
      readonly developerGramsConfirmed: null;
      readonly approvedForFormulaExecution: false;
      readonly formulaGenerationAllowed: false;
      readonly executionAllowed: false;
    };

export type DyeFormulaSolver = (input: DyeFormulaSolverInput) => DyeFormulaSolverResult;

const closedDecision = (
  status: "assessment_required" | "blocked" | "consultation_required",
  reason: string,
  nextStep: string,
  zoneId: string | undefined,
): ShadowServiceDecision => ({
  status,
  reasonCodes: [reason],
  nextStep,
  ...(zoneId === undefined ? {} : { zoneId }),
  components: [],
  developerRatio: null,
  developerGramsConfirmed: null,
  processingTimeMin: null,
  processingTimeMax: null,
  processingCheckpointMinutes: null,
  approvedForFormulaExecution: false,
  formulaGenerationAllowed: false,
  executionAllowed: false,
});

function targetCatalogCodes(
  targetLevel: number,
  targetReflection: NonNullable<DyeFormulaSolverInput["targetReflection"]>,
): string[] | null {
  if (!Number.isFinite(targetLevel) || targetLevel < 1 ||
      (targetLevel > 10 && targetLevel !== 12) ||
      (!Number.isInteger(targetLevel) &&
        (!Number.isInteger(targetLevel * 4) || targetLevel <= 1 || targetLevel >= 10))) return null;
  if (targetReflection !== "NATURAL" && !/^\/[0-9]+$/.test(targetReflection)) return null;

  const suffix = targetReflection === "NATURAL" ? "" : targetReflection;
  if (Number.isInteger(targetLevel)) return [`${targetLevel}${suffix}`];
  const lower = Math.floor(targetLevel);
  return [`${lower}${suffix}`, `${lower + 1}${suffix}`];
}

function targetIsInCatalog(
  input: Pick<DyeFormulaSolverInput, "availableCatalogCodes">,
  codes: readonly string[],
  targetLevel: number,
): boolean {
  const ordinaryCatalogCheck = Number.isInteger(targetLevel)
    ? codes.every(catalogHasOrdinaryEmployeeShade)
    : codes.every(catalogHasShade);
  return ordinaryCatalogCheck && codes.every((code) => input.availableCatalogCodes.includes(code));
}

/**
 * Shadow-first service intent gate for DYE lift/lowlight. It decides routing only;
 * the canonical DYE solver remains authoritative for all formula and chemical rules.
 */
export function decideShadowDyeLiftLowlightService(
  decisionInput: ShadowServiceDecisionInput,
  solver: DyeFormulaSolver = solveDyeFormula,
): ShadowServiceDecision {
  const { intent, solverInput } = decisionInput;
  const zoneId = decisionInput.zoneId;

  if (intent !== "DYE_LIFT_LOWLIGHT") {
    return {
      status: "not_applicable",
      reasonCodes: [],
      ...(zoneId === undefined ? {} : { zoneId }),
      developerGramsConfirmed: null,
      approvedForFormulaExecution: false,
      formulaGenerationAllowed: false,
      executionAllowed: false,
    };
  }

  if (solverInput == null) {
    return closedDecision("assessment_required", "SERVICE_DECISION_INPUTS_REQUIRED",
      "استكملي مدخلات قرار الخدمة قبل توجيه المنطقة إلى الحلّال.", zoneId);
  }

  // Absent/invalid target input is assessed explicitly; no target default is inferred.
  const targetLevel = solverInput.targetLevel;
  const targetReflection = solverInput.targetReflection;
  if (typeof targetLevel !== "number" || !Number.isFinite(targetLevel) || targetLevel < 1 ||
      (targetLevel > 10 && targetLevel !== 12) || targetReflection == null) {
    return closedDecision("assessment_required", "TARGET_LEVEL_OR_REFLECTION_INVALID",
      "استكملي تشخيص مستوى الهدف وانعكاسه دون افتراض قيمة بديلة.", zoneId);
  }

  // Catalog validation intentionally precedes the artificial-colour lift guard.
  const codes = targetCatalogCodes(targetLevel, targetReflection);
  if (codes === null) {
    return closedDecision("assessment_required", "TARGET_LEVEL_OR_REFLECTION_INVALID",
      "استكملي تشخيص مستوى الهدف وانعكاسه دون افتراض قيمة بديلة.", zoneId);
  }
  if (!targetIsInCatalog(solverInput, codes, targetLevel)) {
    return closedDecision("blocked", "NOT_IN_CATALOG",
      "اختاري كود هدف موجوداً في كتالوج Elgon المعتمد قبل تقييم مسار الخدمة.", zoneId);
  }

  const inputMismatch = decisionInput.validateSolverInput?.(solverInput) ?? null;
  if (inputMismatch !== null) {
    return closedDecision("assessment_required", inputMismatch,
      "مدخلات الخدمة لا تطابق التشخيص الحالي؛ أعيدي توحيد تاريخ الشعر والمستوى والهدف والانعكاس قبل الحلّال.", zoneId);
  }

  if (solverInput.hairHistory === "") {
    return closedDecision("assessment_required", "HAIR_HISTORY_UNKNOWN",
      "استكملي تاريخ المعالجات الكيميائية قبل توجيه الحالة إلى الحلّال.", zoneId);
  }

  const currentLevel = catalogShadeLevel(solverInput.currentHairColor);
  if (currentLevel === null) {
    return closedDecision("assessment_required", "CURRENT_LEVEL_UNRESOLVED",
      "تحققي من مستوى اللون الحالي قبل تحديد اتجاه الخدمة.", zoneId);
  }

  if (solverInput.hairHistory === "PREVIOUSLY_COLORED" &&
      targetLevel > currentLevel) {
    return closedDecision("consultation_required", "DYE_CANNOT_LIFT_PREVIOUS_ARTIFICIAL_COLOR",
      "استشيري المختصة لتقييم مسار تفتيح منفصل أو اختيار هدف مساوٍ/أغمق؛ لا تُنشأ تركيبة بديلة هنا.", zoneId);
  }

  // Natural lift, equal/deeper targets, and previously-coloured equal/deeper targets
  // are delegated unchanged to the canonical solver.
  const canonicalSolverInput: DyeFormulaSolverInput = {
    ...solverInput,
    targetLevel,
    targetReflection,
  };
  const solverResult = solver(canonicalSolverInput);
  return {
    status: "solver_routed",
    reasonCodes: [],
    solverResult,
    ...(zoneId === undefined ? {} : { zoneId }),
    developerGramsConfirmed: null,
    approvedForFormulaExecution: false,
    formulaGenerationAllowed: false,
    executionAllowed: false,
  };
}
