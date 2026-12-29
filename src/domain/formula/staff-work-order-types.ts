import type { MixingRatio } from "./mass.js";
import type { TechnicalRuleDecision } from "../rules/technical-rule.js";


export const WORK_ORDER_INGREDIENT_KINDS = [
  "shade", "corrector", "lightener", "additive", "oxidant"
] as const;
export type WorkOrderIngredientKind = (typeof WORK_ORDER_INGREDIENT_KINDS)[number];

export const WORK_ORDER_STAGE_KINDS = [
  "consultation", "sectioning", "pre_lightening", "rinse", "toning",
  "color_application", "processing_check", "removal", "aftercare"
] as const;
export type WorkOrderStageKind = (typeof WORK_ORDER_STAGE_KINDS)[number];

export type WorkOrderZone = "roots" | "midLengths" | "ends" | "selectedSections" | "global";

export interface WorkOrderIngredient {
  readonly id: string;
  readonly kind: WorkOrderIngredientKind;
  readonly productCode: string;
  readonly label: string;
  /** Integer milligrams; UI renders this as grams. */
  readonly massMg: number;
  /** Required for oxidant lines; e.g. manufacturer-defined Vol/concentration label. */
  readonly strength: string | null;
}

export interface WorkOrderMix {
  readonly id: string;
  readonly label: string;
  readonly zone: WorkOrderZone;
  readonly ingredients: readonly WorkOrderIngredient[];
  /** Sum of shade/corrector/lightener/additive lines, excluding oxidant. */
  readonly colorMassMg: number;
  readonly oxidantMassMg: number;
  readonly ratio: MixingRatio;
  readonly oxidantStrength: string;
  readonly sourceRuleIds: readonly string[];
}

export interface WorkOrderStage {
  readonly order: number;
  readonly kind: WorkOrderStageKind;
  readonly instruction: string;
  readonly zones: readonly WorkOrderZone[];
  readonly mixIds: readonly string[];
  readonly durationMinutes: { readonly min: number; readonly max: number } | null;
  readonly sourceRuleIds: readonly string[];
}

export interface StaffWorkOrder {
  readonly schemaVersion: 1;
  readonly id: string;
  readonly diagnosisId: string;
  readonly market: "IT" | "JO";
  readonly productLineId: "moda-styling-125ml";
  readonly mixes: readonly WorkOrderMix[];
  readonly stages: readonly WorkOrderStage[];
  /** Decisions must come from evaluateTechnicalRule; this module never invents them. */
  readonly ruleDecisions: readonly {
    readonly ruleId: string;
    readonly decision: TechnicalRuleDecision;
  }[];
}

export type WorkOrderIssueCode =
  | "identity_missing" | "mixes_missing" | "duplicate_mix_id"
  | "ingredients_missing" | "duplicate_ingredient_id" | "invalid_mass"
  | "invalid_ingredient_strength" | "color_mass_mismatch"
  | "oxidant_mass_mismatch" | "ratio_mismatch" | "mix_rule_missing"
  | "mix_rule_blocked" | "stages_missing" | "stage_order_invalid"
  | "stage_instruction_missing" | "stage_zone_missing" | "stage_mix_unknown"
  | "stage_duration_invalid" | "stage_rule_missing" | "stage_rule_blocked"
  | "duplicate_rule_decision_id" | "invalid_rule_decision_id";

export interface WorkOrderIssue {
  readonly code: WorkOrderIssueCode;
  readonly path: string;
  readonly message: string;
}

export interface StaffWorkOrderAssessment {
  readonly status: "invalid" | "blocked_unverified_rules" | "draft_for_professional_review";
  readonly issues: readonly WorkOrderIssue[];
  /** Deliberately false until the full Elgon/market approval programme is complete. */
  readonly staffCanExecute: false;
}

