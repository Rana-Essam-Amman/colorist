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
  | "duplicate_section_order"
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
  | "review_timestamp_invalid"
  | "source_rules_invalid"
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

