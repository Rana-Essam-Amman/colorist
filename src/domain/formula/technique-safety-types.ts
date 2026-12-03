export type TechniqueCorrectorHue = "BLUE" | "GREEN" | "VIOLET" | "OTHER";
export type TechniqueDecisionStatus =
  | "ALLOWED_SCREEN_ONLY" | "BLOCKED_UNKNOWN" | "BLOCKED" | "REJECTED"
  | "WARNING" | "NOT_APPLICABLE";

export interface TechniqueShadeComponentInput {
  code: string;
  grams: number;
}
export interface TechniqueCaseValidation {
  id: "AWR-001" | "AWR-018" | "AWR-063" | "CORRECTOR-INPUT";
  status: "BLOCKED_UNKNOWN" | "REJECTED" | "VERIFIED_INPUT";
  detail: string;
}
export interface TechniqueSafetyInput {
  /** Elgon numeric current shade notation, e.g. 5.0. */
  currentHairCode?: string;
  /** Elgon Moda&Styling target shade codes, kept as individual components. */
  targetShadeCodes?: readonly string[];
  /** User-entered component masses; never treated as AWR-001 calculations. */
  shadeComponents?: readonly TechniqueShadeComponentInput[];
  targetMode?: "SINGLE" | "MIXING";
  currentHairCondition?: "HEALTHY" | "NORMAL" | "DRY" | "WEAK" | "DAMAGED" | "UNKNOWN";
  moisture?: "NORMAL" | "DRY" | "HEALTHY" | "UNKNOWN";
  /** Numeric Elgon reflection digit, e.g. .3. */
  unwantedReflectionCode?: string;
  /** Catalog name is separate from complementary correction semantics. */
  unwantedReflectionName?: "GOLDEN" | "YELLOW" | "ORANGE" | "RED" | "OTHER";
  /** Confirmed employee/user input, never a calculated output. */
  confirmedOxidantVol?: 10 | 20 | 30 | 40;
  /** Educational AWR-141 screening quantity supplied explicitly in grams. */
  correctorAmountGrams?: number;
  baseBuilderCompleted?: boolean;
  selectedCorrectorHue?: TechniqueCorrectorHue;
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
  caseValidations: TechniqueCaseValidation[];
  executionAuthorized: false;
}
