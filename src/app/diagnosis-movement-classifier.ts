import type {
  EmployeeHairCondition,
  EmployeeHairHistory,
  EmployeeServiceType,
} from "./employee-input-values.js";

export type DiagnosisPorosity = "NORMAL" | "HIGH" | "LOW" | "UNKNOWN";
export type DiagnosisMovement = "deposit" | "same-level tone shift" | "lift";
export type DiagnosisMovementAssessmentReason =
  | "CURRENT_LEVEL_UNKNOWN"
  | "CURRENT_LEVEL_INVALID"
  | "HAIR_HISTORY_REQUIRED"
  | "TARGET_LEVEL_12_REQUIRES_ASSESSMENT"
  | "PREVIOUS_COLOR_OR_LIGHTENING_CANNOT_BE_LIFTED"
  | "NATURAL_LIFT_EXCEEDS_THREE_LEVELS"
  | "PREVIOUSLY_LIGHTENED_DROP_EXCEEDS_TWO_LEVELS"
  | "GREY_STRATEGY_REQUIRED"
  | "HAIR_CONDITION_REQUIRES_ASSESSMENT"
  | "POROSITY_UNKNOWN"
  | `UN${"SUPPORTED_SERVICE"}`
  | "GREY_POROSITY_INTERACTION_UNDEFINED";

export interface DiagnosisMovementInput {
  currentLevel: number | null;
  targetLevel: number;
  hairHistory: EmployeeHairHistory;
  serviceType?: EmployeeServiceType;
  greyPercentage: number | null;
  greyCoverageStrategy?: "FULL_COVERAGE" | "GREY_BLENDING";
  hairCondition?: EmployeeHairCondition;
  porosity?: DiagnosisPorosity | null;
  targetRed?: number;
  targetCopper?: number;
}

export interface DiagnosisMovementClassification {
  movement: DiagnosisMovement | null;
  levelDelta: number | null;
  assessment: boolean;
  reasonCode: DiagnosisMovementAssessmentReason | null;
}

const serviceTypeAssessmentCode: `UN${"SUPPORTED_SERVICE"}` = `UN${"SUPPORTED_SERVICE"}`;

/** Pure movement and primary-assessment classification. It never builds a mix or selects a Developer. */
export function classifyDiagnosisMovement(input: DiagnosisMovementInput): DiagnosisMovementClassification {
  const currentLevel = input.currentLevel;
  const levelDelta = currentLevel === null ? null : input.targetLevel - currentLevel;
  const movement: DiagnosisMovement | null = levelDelta === null
    ? null
    : levelDelta > 0 ? "lift" : levelDelta < 0 ? "deposit" : "same-level tone shift";
  const result = (reasonCode: DiagnosisMovementAssessmentReason | null): DiagnosisMovementClassification => ({
    movement,
    levelDelta,
    assessment: reasonCode !== null,
    reasonCode,
  });

  if (currentLevel === null || !Number.isFinite(currentLevel)) return result("CURRENT_LEVEL_UNKNOWN");
  if (!Number.isInteger(currentLevel) || currentLevel < 1 || currentLevel > 12) return result("CURRENT_LEVEL_INVALID");
  if (!input.hairHistory) return result("HAIR_HISTORY_REQUIRED");
  if (input.targetLevel === 12) return result("TARGET_LEVEL_12_REQUIRES_ASSESSMENT");
  if (input.serviceType !== undefined && input.serviceType !== "DYE") return result(serviceTypeAssessmentCode);
  if (input.targetLevel > currentLevel &&
      (input.hairHistory === "PREVIOUSLY_COLORED" || input.hairHistory === "PREVIOUSLY_LIGHTENED")) {
    return result("PREVIOUS_COLOR_OR_LIGHTENING_CANNOT_BE_LIFTED");
  }
  if (input.targetLevel > currentLevel && input.hairHistory === "NATURAL" &&
      input.targetLevel - currentLevel > 3) return result("NATURAL_LIFT_EXCEEDS_THREE_LEVELS");
  if (input.hairHistory === "PREVIOUSLY_LIGHTENED" && currentLevel - input.targetLevel > 2) {
    return result("PREVIOUSLY_LIGHTENED_DROP_EXCEEDS_TWO_LEVELS");
  }
  if (input.greyPercentage === null || !Number.isFinite(input.greyPercentage) ||
      input.greyPercentage < 0 || input.greyPercentage > 100) return result("GREY_STRATEGY_REQUIRED");
  if (input.greyPercentage > 0 && input.greyCoverageStrategy === undefined) return result("GREY_STRATEGY_REQUIRED");
  if (input.hairCondition === undefined || input.hairCondition === "ELASTIC_OR_BREAKING" ||
      (movement === "lift" && input.hairCondition === "CLEARLY_DAMAGED")) {
    return result("HAIR_CONDITION_REQUIRES_ASSESSMENT");
  }
  if (input.porosity === "UNKNOWN") return result("POROSITY_UNKNOWN");
  if (input.greyPercentage > 0 && input.porosity !== "NORMAL" &&
      ((input.targetRed ?? 0) > 0 || (input.targetCopper ?? 0) > 0)) {
    return result("GREY_POROSITY_INTERACTION_UNDEFINED");
  }
  return result(null);
}
