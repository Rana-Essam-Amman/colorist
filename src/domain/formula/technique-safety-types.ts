export type TechniqueFinish = "SILVER" | "PEARL" | "LILAC" | "OTHER";
export type TechniqueHue = "RED" | "ORANGE" | "OTHER";
export type TechniqueCorrectorHue = "BLUE" | "GREEN" | "VIOLET" | "OTHER";
export type TechniqueDecisionStatus =
  | "ALLOWED_SCREEN_ONLY" | "BLOCKED_UNKNOWN" | "BLOCKED" | "REJECTED"
  | "WARNING" | "NOT_APPLICABLE";

export interface TechniqueSafetyInput {
  /** Elgon numeric current shade notation, e.g. 5.0. */
  currentHairCode?: string;
  /** Elgon Moda&Styling target shade codes, kept as individual components. */
  targetShadeCodes?: readonly string[];
  targetMode?: "SINGLE" | "MIXING";
  currentHairCondition?: "NORMAL" | "DRY" | "WEAK" | "DAMAGED" | "UNKNOWN";
  moisture?: "NORMAL" | "DRY" | "HEALTHY" | "UNKNOWN";
  /** Numeric Elgon reflection digit, e.g. .3; never a colour-name field. */
  unwantedReflectionCode?: string;
  /** Educational AWR-141 screening quantity supplied explicitly in grams. */
  correctorAmountGrams?: number;
  currentHairLevel?: number;
  currentHairHue?: "YELLOW" | "OTHER";
  targetFinish?: TechniqueFinish;
  baseBuilderCompleted?: boolean;
  unwantedHue?: TechniqueHue;
  selectedCorrectorHue?: TechniqueCorrectorHue;
  darkCorrectorAmount?: "FINGER_JOINT_OR_LESS" | "ABOVE_FINGER_JOINT";
  liftAndToneOrder?: readonly ("LIFT" | "TONER")[];
  rinseHairState?: "WET" | "DRY";
  rinseOxidantPercent?: number;
  rinseDurationMinutes?: number;
}

export interface TechniqueDecision {
  rule: "AWR-140" | "AWR-141" | "AWR-142" | "AWR-143";
  status: TechniqueDecisionStatus;
  detail: string;
  suggestedCorrectorHue?: "BLUE" | "GREEN" | "VIOLET";
}
export interface TechniqueSafetyResult {
  status: "CLEAR_SCREEN_ONLY" | "BLOCKED";
  decisions: TechniqueDecision[];
  trace: Array<{ rule: TechniqueDecision["rule"]; detail: string }>;
  targetShadeValidation: Array<{ code: string; status: "VERIFIED" | "UNKNOWN" }>;
  executionAuthorized: false;
}
