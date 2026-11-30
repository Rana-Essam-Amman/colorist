import type { StaffWorkOrder, StaffWorkOrderAssessment, WorkOrderIngredient, WorkOrderMix, WorkOrderStage } from "./staff-work-order-types.js";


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
