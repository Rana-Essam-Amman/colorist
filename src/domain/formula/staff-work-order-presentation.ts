import {
  formatMassGrams,
  type StaffWorkOrder,
  type StaffWorkOrderAssessment,
  type WorkOrderIngredient,
  type WorkOrderMix,
  type WorkOrderStage
} from "./staff-work-order.js";

export interface StaffIngredientRow {
  readonly id: string;
  readonly kind: WorkOrderIngredient["kind"];
  readonly productCode: string;
  readonly label: string;
  readonly grams: string;
  readonly strength: string | null;
}

export interface StaffMixCard {
  readonly id: string;
  readonly title: string;
  readonly zone: WorkOrderMix["zone"];
  readonly ingredients: readonly StaffIngredientRow[];
  readonly colorMassGrams: string;
  readonly oxidantMassGrams: string;
  readonly ratio: string;
  readonly oxidantStrength: string;
  readonly sourceRuleIds: readonly string[];
}

export interface StaffStageCard {
  readonly order: number;
  readonly kind: WorkOrderStage["kind"];
  readonly instruction: string;
  readonly zones: readonly WorkOrderStage["zones"][number][];
  readonly mixIds: readonly string[];
  readonly duration: string | null;
  readonly sourceRuleIds: readonly string[];
}

export interface StaffWorkOrderSheet {
  readonly title: string;
  readonly workOrderId: string;
  readonly diagnosisId: string;
  readonly market: StaffWorkOrder["market"];
  readonly productLineId: StaffWorkOrder["productLineId"];
  readonly reviewStatus: StaffWorkOrderAssessment["status"];
  readonly mixes: readonly StaffMixCard[];
  readonly stages: readonly StaffStageCard[];
  readonly blockers: readonly string[];
  readonly warnings: readonly string[];
  readonly formulaGenerationAllowed: false;
  readonly staffCanExecute: false;
}

const ratioLabel = (ratio: WorkOrderMix["ratio"]): string =>
  `${ratio.colorParts}:${ratio.oxidantParts}`;

const ingredientRow = (line: WorkOrderIngredient): StaffIngredientRow => ({
  id: line.id,
  kind: line.kind,
  productCode: line.productCode,
  label: line.label,
  grams: formatMassGrams(line.massMg),
  strength: line.strength
});

const mixCard = (mix: WorkOrderMix): StaffMixCard => ({
  id: mix.id,
  title: mix.label,
  zone: mix.zone,
  ingredients: mix.ingredients.map(ingredientRow),
  colorMassGrams: formatMassGrams(mix.colorMassMg),
  oxidantMassGrams: formatMassGrams(mix.oxidantMassMg),
  ratio: ratioLabel(mix.ratio),
  oxidantStrength: mix.oxidantStrength,
  sourceRuleIds: [...mix.sourceRuleIds]
});

const stageCard = (stage: WorkOrderStage): StaffStageCard => ({
  order: stage.order,
  kind: stage.kind,
  instruction: stage.instruction,
  zones: [...stage.zones],
  mixIds: [...stage.mixIds],
  duration: stage.durationMinutes
    ? `${stage.durationMinutes.min}–${stage.durationMinutes.max} min`
    : null,
  sourceRuleIds: [...stage.sourceRuleIds]
});

/**
 * Read-only presentation projection. It never repairs, completes, or invents
 * missing formula data. Assessment blockers are preserved for the staff UI.
 */
export const buildStaffWorkOrderSheet = (
  order: StaffWorkOrder,
  assessment: StaffWorkOrderAssessment
): StaffWorkOrderSheet => ({
  title: "Salon work order",
  workOrderId: order.id,
  diagnosisId: order.diagnosisId,
  market: order.market,
  productLineId: order.productLineId,
  reviewStatus: assessment.status,
  mixes: order.mixes.map(mixCard),
  stages: [...order.stages].sort((a, b) => a.order - b.order).map(stageCard),
  blockers: assessment.issues.map((issue) => issue.message),
  warnings: [
    "Professional review required before any service.",
    "This sheet is a presentation of supplied data, not a generated or approved chemical formula."
  ],
  formulaGenerationAllowed: false,
  staffCanExecute: false
});
