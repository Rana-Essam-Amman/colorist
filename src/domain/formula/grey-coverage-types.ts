export type GreyHairDistribution = "FRONT" | "FULL" | "SCATTERED";
export type GreyApplicationHairState = "DRY" | "WET";

export interface GreyCoverageInput {
  distribution?: GreyHairDistribution;
  applicationHairState?: GreyApplicationHairState;
  applicationDurationMinutes?: number;
  resistantGrey?: boolean;
  previouslyBlackColored?: boolean;
  strandTestCompleted?: boolean;
  coverageShadeCode?: string;
  productLine?: "MODA_STYLING";
}

export type GreyCoverageRule = "AWR-150" | "AWR-151" | "AWR-152" | "AWR-153";
export type GreyCoverageDecisionStatus =
  | "ALLOWED_SCREEN_ONLY" | "BLOCKED_UNKNOWN" | "BLOCKED" | "REJECTED" | "NOT_APPLICABLE";

export interface GreyCoverageDecision {
  rule: GreyCoverageRule;
  status: GreyCoverageDecisionStatus;
  detail: string;
}

export interface GreyCoverageResult {
  status: "CLEAR_SCREEN_ONLY" | "BLOCKED";
  decisions: GreyCoverageDecision[];
  trace: Array<{ rule: GreyCoverageRule; detail: string }>;
  executionAuthorized: false;
}
