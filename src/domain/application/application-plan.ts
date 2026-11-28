export const APPLICATION_ZONES = ["roots", "midLengths", "ends", "selectedSections"] as const;
export type ApplicationZone = (typeof APPLICATION_ZONES)[number];

export const HEAD_REGIONS = [
  "frontHairline", "leftTemple", "rightTemple", "top", "crown", "leftSide", "rightSide", "back", "nape"
] as const;
export type HeadRegion = (typeof HEAD_REGIONS)[number];

export type SectionTechnique = "global" | "slice" | "weave" | "microWeave" | "teasey" | "freehand" | "panel";
export type FoilPlacement = "none" | "foil" | "film" | "board";
export type FoilDensity = "none" | "low" | "medium" | "high";

export interface NormalizedRegion {
  /** Coordinates are integer thousandths of the selected head-view canvas (0..1000). */
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ApplicationSection {
  id: string;
  order: number;
  headRegion: HeadRegion;
  zone: ApplicationZone;
  technique: SectionTechnique;
  placement: FoilPlacement;
  density: FoilDensity;
  geometry: NormalizedRegion;
  /** A visual grouping label only; it does not encode a chemical formula. */
  formulaSlotId: string | null;
  notes: string;
}

export type ApplicationStepKind =
  | "consultation"
  | "sectioning"
  | "isolation"
  | "application"
  | "professionalCheck"
  | "removal"
  | "aftercare";

export interface ApplicationStep {
  order: number;
  kind: ApplicationStepKind;
  zone: ApplicationZone | null;
  sectionIds: string[];
  formulaSlotId: string | null;
  instruction: string;
}

export interface ApplicationPlan {
  schemaVersion: 1;
  diagnosisId: string;
  service: string;
  declaredZones: ApplicationZone[];
  sections: ApplicationSection[];
  steps: ApplicationStep[];
  review: {
    status: "draft" | "professionallyReviewed";
    reviewerId: string | null;
    reviewedAt: string | null;
    sourceRuleIds: string[];
  };
}

export type ApplicationPlanIssueCode =
  | "diagnosis_id_missing"
  | "service_missing"
  | "declared_zones_missing"
  | "duplicate_declared_zone"
  | "sections_missing"
  | "duplicate_section_id"
  | "invalid_section_order"
  | "invalid_geometry"
  | "invalid_foil_configuration"
  | "section_zone_not_declared"
  | "section_zone_uncovered"
  | "steps_missing"
  | "duplicate_step_order"
  | "step_order_not_sequential"
  | "step_section_unknown"
  | "step_zone_mismatch"
  | "step_formula_slot_mismatch"
  | "zone_without_application_step"
  | "review_metadata_incomplete"
  | "source_rules_missing";

export interface ApplicationPlanIssue {
  code: ApplicationPlanIssueCode;
  path: string;
  message: string;
}

export interface ApplicationPlanAssessment {
  status: "invalid" | "draft_ready_for_professional_review" | "reviewed_plan";
  issues: ApplicationPlanIssue[];
  executionAllowed: false;
}

const addIssue = (issues: ApplicationPlanIssue[], code: ApplicationPlanIssueCode, path: string, message: string): void => {
  issues.push({ code, path, message });
};

const validGeometry = (geometry: NormalizedRegion): boolean =>
  Number.isInteger(geometry.x) &&
  Number.isInteger(geometry.y) &&
  Number.isInteger(geometry.width) &&
  Number.isInteger(geometry.height) &&
  geometry.x >= 0 &&
  geometry.y >= 0 &&
  geometry.width > 0 &&
  geometry.height > 0 &&
  geometry.x + geometry.width <= 1000 &&
  geometry.y + geometry.height <= 1000;

export const assessApplicationPlan = (plan: ApplicationPlan): ApplicationPlanAssessment => {
  const issues: ApplicationPlanIssue[] = [];

  if (!plan.diagnosisId.trim()) addIssue(issues, "diagnosis_id_missing", "diagnosisId", "Link the plan to a saved client diagnosis.");
  if (!plan.service.trim()) addIssue(issues, "service_missing", "service", "Select the salon service.");
  if (plan.declaredZones.length === 0) addIssue(issues, "declared_zones_missing", "declaredZones", "Declare every zone intended for treatment.");
  if (new Set(plan.declaredZones).size !== plan.declaredZones.length) {
    addIssue(issues, "duplicate_declared_zone", "declaredZones", "Each treatment zone must be declared once.");
  }
  if (plan.sections.length === 0) addIssue(issues, "sections_missing", "sections", "Add the professionally selected head sections.");

  const sectionIds = new Set<string>();
  const sectionById = new Map<string, ApplicationSection>();
  for (const [index, section] of plan.sections.entries()) {
    if (sectionIds.has(section.id)) addIssue(issues, "duplicate_section_id", `sections.${index}.id`, "Section IDs must be unique.");
    sectionIds.add(section.id);
    sectionById.set(section.id, section);
    if (!Number.isInteger(section.order) || section.order < 1) {
      addIssue(issues, "invalid_section_order", `sections.${index}.order`, "Section order must be a positive integer.");
    }
    if (!validGeometry(section.geometry)) {
      addIssue(issues, "invalid_geometry", `sections.${index}.geometry`, "Map geometry must be integer coordinates within the 0..1000 canvas.");
    }
    if (!plan.declaredZones.includes(section.zone)) {
      addIssue(issues, "section_zone_not_declared", `sections.${index}.zone`, "Section zone is not included in the plan's declared treatment zones.");
    }
    if (section.placement === "none" && section.density !== "none") {
      addIssue(issues, "invalid_foil_configuration", `sections.${index}`, "Density must be none when no foil, film or board isolation is used.");
    }
    if (section.placement !== "none" && section.density === "none") {
      addIssue(issues, "invalid_foil_configuration", `sections.${index}`, "Choose an isolation density when foil, film or board is used.");
    }
  }

  const sectionZones = new Set(plan.sections.map((section) => section.zone));
  for (const zone of plan.declaredZones) {
    if (!sectionZones.has(zone)) addIssue(issues, "section_zone_uncovered", "sections", `No head section is assigned to declared zone '${zone}'.`);
  }

  if (plan.steps.length === 0) addIssue(issues, "steps_missing", "steps", "Add an ordered execution-map instruction sequence.");
  const stepOrders = new Set<number>();
  const sortedSteps = [...plan.steps].sort((a, b) => a.order - b.order);
  for (const [index, step] of sortedSteps.entries()) {
    if (stepOrders.has(step.order)) addIssue(issues, "duplicate_step_order", `steps.${index}.order`, "Step order values must be unique.");
    stepOrders.add(step.order);
    if (step.order !== index + 1) addIssue(issues, "step_order_not_sequential", `steps.${index}.order`, "Step order must be sequential starting at 1.");
    for (const sectionId of step.sectionIds) {
      const section = sectionById.get(sectionId);
      if (!section) {
        addIssue(issues, "step_section_unknown", `steps.${index}.sectionIds`, `Unknown section ID '${sectionId}'.`);
      } else if (step.zone !== null && section.zone !== step.zone) {
        addIssue(issues, "step_zone_mismatch", `steps.${index}.zone`, "Step zone does not match one or more referenced sections.");
      }
    }
    if (step.formulaSlotId !== null && !plan.sections.some((section) =>
      step.sectionIds.includes(section.id) && section.formulaSlotId === step.formulaSlotId
    )) {
      addIssue(issues, "step_formula_slot_mismatch", `steps.${index}.formulaSlotId`, "Formula slot must match a referenced section; slots are labels, not formula instructions.");
    }
  }

  for (const zone of plan.declaredZones) {
    const hasApplication = plan.steps.some((step) => step.kind === "application" && step.zone === zone);
    if (!hasApplication) addIssue(issues, "zone_without_application_step", "steps", `Declared zone '${zone}' has no explicit application step.`);
  }

  if (plan.review.status === "professionallyReviewed") {
    if (!plan.review.reviewerId?.trim() || !plan.review.reviewedAt) {
      addIssue(issues, "review_metadata_incomplete", "review", "Professional review requires reviewer identity and timestamp.");
    }
    if (plan.review.sourceRuleIds.length === 0) {
      addIssue(issues, "source_rules_missing", "review.sourceRuleIds", "A reviewed technical plan must cite its applicable source rule IDs.");
    }
  }

  return {
    status: issues.length > 0 ? "invalid" : plan.review.status === "professionallyReviewed" ? "reviewed_plan" : "draft_ready_for_professional_review",
    issues,
    executionAllowed: false
  };
};

/** Deterministic map projection. It preserves authored geometry and never invents section placement. */
export const buildApplicationMap = (plan: ApplicationPlan): ApplicationSection[] =>
  [...plan.sections].sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
