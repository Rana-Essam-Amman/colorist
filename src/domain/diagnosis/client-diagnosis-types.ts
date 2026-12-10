import type { PigmentObservation } from "../color-theory/color-theory.js";

export const HAIR_ZONES = ["roots", "midLengths", "ends"] as const;
export type HairZone = (typeof HAIR_ZONES)[number];

export const SERVICE_TYPES = [
  "fullColor",
  "rootRetouch",
  "colorUnification",
  "greyCoverage",
  "colorWithHighlights",
  "highlightsOnly",
  "babylights",
  "balayage",
  "ombre",
  "foilyage",
  "partialHighlights",
  "fullHighlights",
  "lowlights",
  "tonerAfterLightening",
  "colorCorrection",
  "lightening",
  "bleachAndColor",
  "repigmentation"
] as const;
export type ServiceType = (typeof SERVICE_TYPES)[number];

export type Porosity = "low" | "medium" | "high" | "unknown";
export type HairCondition = "healthy" | "dry" | "porous" | "damaged" | "elasticityConcern" | "unknown";
export type Density = "light" | "medium" | "dense";
export type Length = "short" | "medium" | "long";
export const GREY_COVERAGE_BANDS = ["0-40", "41-70", "71-100"] as const;
export type GreyCoverageBand = (typeof GREY_COVERAGE_BANDS)[number];
export type ChemicalTreatment =
  | "permanentColor"
  | "demiPermanentColor"
  | "semiPermanentColor"
  | "bleach"
  | "highlights"
  | "henna"
  | "metallicDye"
  | "relaxer"
  | "straightening"
  | "keratin"
  | "directDye"
  | "other"
  | "none"
  | "unknown";

export interface ZoneDiagnosis {
  naturalLevel: number | null;
  artificialLevel: number | null;
  shadeCode: string | null;
  greyPercent: number | null;
  /** Diagnostic-only band; never an input to formula or coverage calculations. */
  greyCoverageBand?: GreyCoverageBand | null;
  porosity: Porosity;
  condition: HairCondition;
  pigmentObservation?: PigmentObservation;
  resistantOrCoarse: boolean | null;
}

export interface ChemicalHistoryEntry {
  treatment: ChemicalTreatment;
  occurredAt: string | null;
  details: string | null;
}

export interface AllergyAlertTest {
  status: "notDone" | "noReaction" | "reaction";
  performedAt: string | null;
  observationCompletedAt: string | null;
  testedProductRef: string | null;
  instructionSourceRef: string | null;
  instructionsFollowed: boolean;
}

export interface ClientDiagnosis {
  schemaVersion: 2;
  service: ServiceType | null;
  currentSwatchId: string | null;
  targetSwatchId: string | null;
  length: Length | null;
  density: Density | null;
  zones: Record<HairZone, ZoneDiagnosis>;
  chemicalHistory: {
    entries: ChemicalHistoryEntry[];
    completeness: "complete" | "incomplete" | "unknown";
  };
  strandTest: "notDone" | "passed" | "failed" | "notApplicable";
  allergyAlertTest: AllergyAlertTest;
  scalpAssessment: "normal" | "irritated" | "wounded" | "unknown";
  assessmentLighting: "standardized" | "nonStandardized" | "unknown";
  notes: string;
}

export type DiagnosisIssueCode =
  | "service_missing"
  | "current_swatch_missing"
  | "target_swatch_missing"
  | "length_missing"
  | "density_missing"
  | "zone_level_missing"
  | "zone_level_invalid"
  | "zone_porosity_unknown"
  | "zone_condition_unknown"
  | "zone_pigment_unclear"
  | "grey_percent_missing"
  | "grey_percent_invalid"
  | "grey_band_invalid"
  | "grey_band_percent_mismatch"
  | "chemical_history_incomplete"
  | "chemical_history_unknown"
  | "chemical_history_date_missing"
  | "chemical_history_date_in_future"
  | "assessment_date_invalid"
  | "scalp_assessment_required"
  | "scalp_condition_hold"
  | "strand_test_required"
  | "strand_test_failed"
  | "allergy_alert_test_required"
  | "allergy_alert_test_evidence_missing"
  | "allergy_alert_test_instructions_unconfirmed"
  | "allergy_alert_test_reaction"
  | "lighting_not_standardized"
  | "high_risk_chemical_history";

export interface DiagnosisIssue {
  code: DiagnosisIssueCode;
  field: string;
  severity: "blocking" | "warning";
  message: string;
}

export interface DiagnosisAssessment {
  status: "needs_input" | "hold_for_professional_assessment" | "ready_for_professional_review";
  issues: DiagnosisIssue[];
  formulaExecutionAllowed: false;
}
