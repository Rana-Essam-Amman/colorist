import type { UnwantedReflection, UnwantedReflectionSeverity } from "../domain/formula/corrector-policy.js";
import type { HairPorosity } from "../domain/formula/chemical-brain.js";

export type EmployeeHairHistory = "" | "NATURAL" | "PREVIOUSLY_COLORED" | "PREVIOUSLY_LIGHTENED";
export type EmployeeServiceType = "DYE" | "TONER" | "CHROMA" | "CLEAR_GLOSS" | "FANTASY_PASTEL" | "TONE_ON_TONE_STRANDS" | "ZERO_ZERO_COLOUR_REMOVAL";
export type EmployeeZeroZeroRemovalStrength = "LIGHT" | "STRONG";
export type EmployeeHairCondition = "HEALTHY" | "DRY_OR_SLIGHTLY_DAMAGED" | "CLEARLY_DAMAGED" | "ELASTIC_OR_BREAKING";
export type EmployeeCorrectorReinforcement = "NONE" | "LIGHT" | "STRONG";
export type EmployeeZeroZeroUse = "NONE" | "LIGHT_DILUTION" | "STRONG_DILUTION" | "RESISTANT_GREY" | "LIGHTENING_ENHANCEMENT";

export interface EmployeeInputValues {
  zeroZeroRemovalStrength?: EmployeeZeroZeroRemovalStrength;
  strandTestAccepted?: boolean;
  colourRemovalAssessmentPending?: boolean;
  serviceType?: EmployeeServiceType | undefined;
  /** Explicit DYE service intent; absent/null preserves the legacy Employee path. */
  serviceIntent?: string | null | undefined;
  longHairDilution?: boolean;
  hairHistory: EmployeeHairHistory;
  currentShadeCode: string;
  targetLevel: string;
  targetReflection: string;
  greyPercentage: number | null;
  porosity: HairPorosity;
  stubbornGrey?: boolean;
  greyCoverageStrategy?: "FULL_COVERAGE" | "GREY_BLENDING" | undefined;
  unwantedReflection?: UnwantedReflection | undefined;
  unwantedReflectionSeverity?: UnwantedReflectionSeverity | undefined;
  hairCondition?: EmployeeHairCondition;
  correctorReinforcement?: EmployeeCorrectorReinforcement | undefined;
  zeroZeroUse?: EmployeeZeroZeroUse | undefined;
}

