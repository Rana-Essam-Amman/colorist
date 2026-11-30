import { formatMassGrams } from "./mass.js";
import type { StaffWorkOrder, StaffWorkOrderAssessment, WorkOrderIngredient, WorkOrderMix, WorkOrderStage } from "./staff-work-order-types.js";
import type { StaffIngredientRow, StaffMixCard, StaffStageCard, StaffWorkOrderSheet } from "./staff-work-order-presentation-types.js";
export type { StaffIngredientRow, StaffMixCard, StaffStageCard, StaffWorkOrderSheet } from "./staff-work-order-presentation-types.js";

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
