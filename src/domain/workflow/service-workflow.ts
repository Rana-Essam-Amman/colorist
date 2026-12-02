import type { ApplicationZone } from "../application/application-plan.js";
import type { ServiceType } from "../diagnosis/client-diagnosis.js";
import type { WorkOrderStageKind } from "../formula/staff-work-order.js";

export interface ServiceWorkflowTemplate {
  readonly service: ServiceType;
  readonly requiredApplicationZones: readonly ApplicationZone[];
  readonly coreStages: readonly WorkOrderStageKind[];
  readonly conditionalStages: readonly WorkOrderStageKind[];
  readonly unresolvedDecisions: readonly string[];
  readonly formulaGenerationAllowed: false;
  readonly executionAllowed: false;
}

const COMMON_CORE_STAGES = [
  "consultation", "sectioning", "color_application",
  "processing_check", "removal", "aftercare"
] as const satisfies readonly WorkOrderStageKind[];

const LIGHTENING_CONDITIONAL_STAGES = [
  "pre_lightening", "rinse", "toning"
] as const satisfies readonly WorkOrderStageKind[];

const TONING_CONDITIONAL_STAGES = ["rinse", "toning"] as const satisfies readonly WorkOrderStageKind[];

const unresolved = [
  "Professional confirmation of the exact service objective and treated zones",
  "Product selection and compatibility for the current market",
  "Any chemical mix, ratio, oxidant strength, amount and processing duration",
  "Whether pre-lightening, rinsing or a separate toning stage is required",
  "Application technique, placement and sequence"
] as const;

const template = (
  service: ServiceType,
  requiredApplicationZones: readonly ApplicationZone[],
  conditionalStages: readonly WorkOrderStageKind[] = []
): ServiceWorkflowTemplate => ({
  service, requiredApplicationZones, coreStages: COMMON_CORE_STAGES,
  conditionalStages, unresolvedDecisions: unresolved,
  formulaGenerationAllowed: false, executionAllowed: false
});

const TEMPLATES: Readonly<Record<ServiceType, ServiceWorkflowTemplate>> = {
  fullColor: template("fullColor", ["roots", "midLengths", "ends"], TONING_CONDITIONAL_STAGES),
  rootRetouch: template("rootRetouch", ["roots"]),
  colorUnification: template("colorUnification", ["roots", "midLengths", "ends"], TONING_CONDITIONAL_STAGES),
  greyCoverage: template("greyCoverage", ["roots", "midLengths", "ends"]),
  colorWithHighlights: template("colorWithHighlights", ["roots", "midLengths", "ends", "selectedSections"], LIGHTENING_CONDITIONAL_STAGES),
  highlightsOnly: template("highlightsOnly", ["selectedSections"], LIGHTENING_CONDITIONAL_STAGES),
  babylights: template("babylights", ["selectedSections"], LIGHTENING_CONDITIONAL_STAGES),
  balayage: template("balayage", ["selectedSections"], LIGHTENING_CONDITIONAL_STAGES),
  ombre: template("ombre", ["selectedSections"], LIGHTENING_CONDITIONAL_STAGES),
  foilyage: template("foilyage", ["selectedSections"], LIGHTENING_CONDITIONAL_STAGES),
  partialHighlights: template("partialHighlights", ["selectedSections"], LIGHTENING_CONDITIONAL_STAGES),
  fullHighlights: template("fullHighlights", ["selectedSections"], LIGHTENING_CONDITIONAL_STAGES),
  lowlights: template("lowlights", ["selectedSections"]),
  tonerAfterLightening: template("tonerAfterLightening", ["midLengths", "ends", "selectedSections"], TONING_CONDITIONAL_STAGES),
  colorCorrection: template("colorCorrection", ["roots", "midLengths", "ends"], LIGHTENING_CONDITIONAL_STAGES),
  lightening: template("lightening", ["roots", "midLengths", "ends"], LIGHTENING_CONDITIONAL_STAGES),
  bleachAndColor: template("bleachAndColor", ["roots", "midLengths", "ends", "selectedSections"], LIGHTENING_CONDITIONAL_STAGES),
  repigmentation: template("repigmentation", ["midLengths", "ends"])
};

export const getServiceWorkflowTemplate = (service: string): ServiceWorkflowTemplate | null => {
  if (!Object.prototype.hasOwnProperty.call(TEMPLATES, service)) return null;
  return TEMPLATES[service as ServiceType];
};

export const SERVICE_WORKFLOW_TEMPLATES: readonly ServiceWorkflowTemplate[] =
  Object.values(TEMPLATES);
