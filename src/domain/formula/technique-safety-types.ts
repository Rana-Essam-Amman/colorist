export type TechniqueFinish = "SILVER" | "PEARL" | "LILAC" | "OTHER";
export type TechniqueHue = "YELLOW" | "RED" | "ORANGE" | "OTHER";
export type TechniqueCorrectorHue = "BLUE" | "GREEN" | "OTHER";
export type TechniqueDecisionStatus =
  | "ALLOWED_SCREEN_ONLY" | "BLOCKED_UNKNOWN" | "BLOCKED" | "REJECTED"
  | "WARNING" | "NOT_APPLICABLE";

export interface TechniqueSafetyInput {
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
  suggestedCorrectorHue?: "BLUE" | "GREEN";
}
export interface TechniqueSafetyResult {
  status: "CLEAR_SCREEN_ONLY" | "BLOCKED";
  decisions: TechniqueDecision[];
  trace: Array<{ rule: TechniqueDecision["rule"]; detail: string }>;
  executionAuthorized: false;
}
