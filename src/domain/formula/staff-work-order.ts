import { calculateMixtureMass, type MixingRatio } from "./mass.js";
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
  | "identity_missing" | "duplicate_rule_decision_id" | "mixes_missing" | "duplicate_mix_id"
  | "ingredients_missing" | "duplicate_ingredient_id" | "invalid_mass"
  | "invalid_ingredient_strength" | "color_mass_mismatch"
  | "oxidant_mass_mismatch" | "ratio_mismatch" | "mix_rule_missing"
  | "mix_rule_blocked" | "stages_missing" | "stage_order_invalid"
  | "stage_instruction_missing" | "stage_zone_missing" | "stage_mix_unknown"
  | "stage_duration_invalid" | "stage_rule_missing" | "stage_rule_blocked";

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

const addIssue = (
  issues: WorkOrderIssue[],
  code: WorkOrderIssueCode,
  path: string,
  message: string
): void => { issues.push({ code, path, message }); };

const ruleState = (
  ids: readonly string[],
  decisions: StaffWorkOrder["ruleDecisions"]
): "ok" | "missing" | "blocked" => {
  if (ids.length === 0) return "missing";
  for (const id of ids) {
    const entry = decisions.find((item) => item.ruleId === id);
    if (!entry) return "missing";
    if (!entry.decision.executable) return "blocked";
  }
  return "ok";
};

export const assessStaffWorkOrder = (order: StaffWorkOrder): StaffWorkOrderAssessment => {
  const issues: WorkOrderIssue[] = [];
  const decisionIds = new Set<string>();
  for (const [index, entry] of order.ruleDecisions.entries()) {
    if (decisionIds.has(entry.ruleId)) {
      addIssue(issues, "duplicate_rule_decision_id", `ruleDecisions.${index}.ruleId`, "Each technical rule must have exactly one evaluated decision.");
    }
    decisionIds.add(entry.ruleId);
  }
  if (!order.id.trim() || !order.diagnosisId.trim()) {
    addIssue(issues, "identity_missing", "id", "A work order must link to a saved diagnosis and have its own ID.");
  }
  if (order.mixes.length === 0) addIssue(issues, "mixes_missing", "mixes", "Add at least one separately weighed mix.");
  const mixIds = new Set<string>();

  for (const [mixIndex, mix] of order.mixes.entries()) {
    const path = `mixes.${mixIndex}`;
    if (mixIds.has(mix.id)) addIssue(issues, "duplicate_mix_id", `${path}.id`, "Mix IDs must be unique.");
    mixIds.add(mix.id);
    if (mix.ingredients.length === 0) addIssue(issues, "ingredients_missing", `${path}.ingredients`, "Every mix must list its weighed ingredients.");
    const ingredientIds = new Set<string>();
    let colorTotal = 0;
    let oxidantTotal = 0;
    for (const [lineIndex, line] of mix.ingredients.entries()) {
      const linePath = `${path}.ingredients.${lineIndex}`;
      if (ingredientIds.has(line.id)) addIssue(issues, "duplicate_ingredient_id", `${linePath}.id`, "Ingredient line IDs must be unique within a mix.");
      ingredientIds.add(line.id);
      if (!line.productCode.trim() || !line.label.trim() || !Number.isSafeInteger(line.massMg) || line.massMg <= 0) {
        addIssue(issues, "invalid_mass", `${linePath}.massMg`, "Each ingredient needs a product code, label and positive integer milligram mass.");
      }
      if (line.kind === "oxidant") {
        oxidantTotal += line.massMg;
        if (!line.strength?.trim()) addIssue(issues, "invalid_ingredient_strength", `${linePath}.strength`, "Oxidant strength must be explicit.");
      } else {
        colorTotal += line.massMg;
      }
    }
    if (colorTotal !== mix.colorMassMg) addIssue(issues, "color_mass_mismatch", `${path}.colorMassMg`, "Color-side mass must equal the sum of non-oxidant ingredient lines.");
    if (oxidantTotal !== mix.oxidantMassMg) addIssue(issues, "oxidant_mass_mismatch", `${path}.oxidantMassMg`, "Oxidant mass must equal the sum of oxidant ingredient lines.");
    try {
      const calculated = calculateMixtureMass(mix.colorMassMg, mix.ratio);
      if (calculated.oxidantMassMg !== mix.oxidantMassMg) {
        addIssue(issues, "ratio_mismatch", `${path}.ratio`, "The listed oxidant mass does not match the stated mixing ratio.");
      }
    } catch {
      addIssue(issues, "ratio_mismatch", `${path}.ratio`, "Mixing ratio and color mass must be positive safe integers.");
    }
    const state = ruleState(mix.sourceRuleIds, order.ruleDecisions);
    if (state === "missing") addIssue(issues, "mix_rule_missing", `${path}.sourceRuleIds`, "Every mix must cite applicable technical rules evaluated for this consultation.");
    if (state === "blocked") addIssue(issues, "mix_rule_blocked", `${path}.sourceRuleIds`, "At least one technical rule for this mix is not authorized.");
  }

  if (order.stages.length === 0) addIssue(issues, "stages_missing", "stages", "Add the complete ordered application procedure.");
  const sortedStages = [...order.stages].sort((a, b) => a.order - b.order);
  for (const [index, stage] of sortedStages.entries()) {
    const path = `stages.${index}`;
    if (!Number.isInteger(stage.order) || stage.order !== index + 1) {
      addIssue(issues, "stage_order_invalid", `${path}.order`, "Stage order must be sequential, starting at 1.");
    }
    if (!stage.instruction.trim()) addIssue(issues, "stage_instruction_missing", `${path}.instruction`, "Every stage needs a staff-facing instruction.");
    if (stage.zones.length === 0) addIssue(issues, "stage_zone_missing", `${path}.zones`, "Every stage must identify the hair zones involved.");
    if (stage.mixIds.some((id) => !mixIds.has(id))) addIssue(issues, "stage_mix_unknown", `${path}.mixIds`, "A stage references a mix that does not exist.");
    if (stage.durationMinutes && (
      !Number.isInteger(stage.durationMinutes.min) ||
      !Number.isInteger(stage.durationMinutes.max) ||
      stage.durationMinutes.min < 0 ||
      stage.durationMinutes.max < stage.durationMinutes.min
    )) {
      addIssue(issues, "stage_duration_invalid", `${path}.durationMinutes`, "Stage duration must be a valid sourced minute range.");
    }
    const state = ruleState(stage.sourceRuleIds, order.ruleDecisions);
    if (state === "missing") addIssue(issues, "stage_rule_missing", `${path}.sourceRuleIds`, "Every chemical or timing instruction must cite an applicable technical rule.");
    if (state === "blocked") addIssue(issues, "stage_rule_blocked", `${path}.sourceRuleIds`, "At least one technical rule for this stage is not authorized.");
  }

  const structuralCodes: WorkOrderIssueCode[] = [
    "identity_missing", "duplicate_rule_decision_id", "mixes_missing", "duplicate_mix_id", "ingredients_missing",
    "duplicate_ingredient_id", "invalid_mass", "invalid_ingredient_strength",
    "color_mass_mismatch", "oxidant_mass_mismatch", "ratio_mismatch",
    "stages_missing", "stage_order_invalid", "stage_instruction_missing",
    "stage_zone_missing", "stage_mix_unknown", "stage_duration_invalid"
  ];
  const invalid = issues.some((issue) => structuralCodes.includes(issue.code));
  const blocked = issues.length > 0;
  return {
    status: invalid ? "invalid" : blocked ? "blocked_unverified_rules" : "draft_for_professional_review",
    issues,
    staffCanExecute: false
  };
};

/** Exact display conversion: integer mg to a two-decimal gram string. */
export const formatMassGrams = (massMg: number): string => {
  if (!Number.isSafeInteger(massMg) || massMg < 0) throw new RangeError("Mass must be a non-negative safe integer in milligrams.");
  return (massMg / 1000).toFixed(2);
};
