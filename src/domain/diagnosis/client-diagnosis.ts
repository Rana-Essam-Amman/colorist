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
  porosity: Porosity;
  condition: HairCondition;
  resistantOrCoarse: boolean | null;
}

export interface ChemicalHistoryEntry {
  treatment: ChemicalTreatment;
  occurredAt: string | null;
  details: string | null;
}

export interface ClientDiagnosis {
  schemaVersion: 1;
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
  | "grey_percent_missing"
  | "grey_percent_invalid"
  | "chemical_history_incomplete"
  | "chemical_history_unknown"
  | "scalp_assessment_required"
  | "scalp_condition_hold"
  | "strand_test_required"
  | "strand_test_failed"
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

const addIssue = (
  issues: DiagnosisIssue[],
  code: DiagnosisIssueCode,
  field: string,
  severity: DiagnosisIssue["severity"],
  message: string
): void => {
  issues.push({ code, field, severity, message });
};

export const assessDiagnosis = (diagnosis: ClientDiagnosis): DiagnosisAssessment => {
  const issues: DiagnosisIssue[] = [];

  if (diagnosis.service === null) addIssue(issues, "service_missing", "service", "blocking", "Select the salon service.");
  if (!diagnosis.currentSwatchId) addIssue(issues, "current_swatch_missing", "currentSwatchId", "blocking", "Select the closest current Elgon chart swatch.");
  if (!diagnosis.targetSwatchId) addIssue(issues, "target_swatch_missing", "targetSwatchId", "blocking", "Select the target Elgon chart swatch.");
  if (diagnosis.length === null) addIssue(issues, "length_missing", "length", "blocking", "Record hair length.");
  if (diagnosis.density === null) addIssue(issues, "density_missing", "density", "blocking", "Record hair density.");

  for (const zone of HAIR_ZONES) {
    const profile = diagnosis.zones[zone];
    if (profile.naturalLevel === null && profile.artificialLevel === null) {
      addIssue(issues, "zone_level_missing", `zones.${zone}`, "blocking", "Record a natural or artificial level for this zone.");
    }
    for (const [levelName, level] of [["naturalLevel", profile.naturalLevel], ["artificialLevel", profile.artificialLevel]] as const) {
      if (level !== null && (!Number.isInteger(level) || level < 1 || level > 12)) {
        addIssue(issues, "zone_level_invalid", `zones.${zone}.${levelName}`, "blocking", "Hair level must be an integer from 1 to 12 or left unrecorded.");
      }
    }
    if (profile.greyPercent !== null && (!Number.isInteger(profile.greyPercent) || profile.greyPercent < 0 || profile.greyPercent > 100)) {
      addIssue(issues, "grey_percent_invalid", `zones.${zone}.greyPercent`, "blocking", "Grey percentage must be a whole number from 0 to 100.");
    }
    if (profile.porosity === "unknown") {
      addIssue(issues, "zone_porosity_unknown", `zones.${zone}.porosity`, "blocking", "Assess porosity professionally for this zone.");
    }
    if (profile.condition === "unknown") {
      addIssue(issues, "zone_condition_unknown", `zones.${zone}.condition`, "blocking", "Assess condition and elasticity for this zone.");
    }
    if (profile.greyPercent === null) {
      addIssue(issues, "grey_percent_missing", `zones.${zone}.greyPercent`, "blocking", "Record grey percentage for this zone.");
    }
  }

  if (diagnosis.chemicalHistory.completeness !== "complete") {
    addIssue(issues, diagnosis.chemicalHistory.completeness === "unknown" ? "chemical_history_unknown" : "chemical_history_incomplete",
      "chemicalHistory.completeness", "blocking", "Complete the dated chemical history; do not assume untreated hair.");
  }

  const riskTreatments: ChemicalTreatment[] = ["henna", "metallicDye", "relaxer", "straightening", "keratin", "unknown", "other"];
  if (diagnosis.chemicalHistory.entries.some((entry) => riskTreatments.includes(entry.treatment))) {
    addIssue(issues, "high_risk_chemical_history", "chemicalHistory.entries", "blocking",
      "Complex or potentially incompatible chemical history requires an in-person professional assessment and strand test.");
  }

  if (diagnosis.scalpAssessment === "unknown") {
    addIssue(issues, "scalp_assessment_required", "scalpAssessment", "blocking", "Complete the scalp assessment before any chemical service.");
  }
  if (diagnosis.scalpAssessment === "irritated" || diagnosis.scalpAssessment === "wounded") {
    addIssue(issues, "scalp_condition_hold", "scalpAssessment", "blocking", "Do not proceed with a chemical service while the scalp is irritated or wounded.");
  }
  if (diagnosis.strandTest === "notDone") {
    addIssue(issues, "strand_test_required", "strandTest", "blocking", "A professional strand test is required before formula authorization.");
  }
  if (diagnosis.strandTest === "failed") {
    addIssue(issues, "strand_test_failed", "strandTest", "blocking", "The strand test failed; stop and reassess the service.");
  }
  if (diagnosis.assessmentLighting !== "standardized") {
    addIssue(issues, "lighting_not_standardized", "assessmentLighting", "blocking", "Reassess swatches under standardized neutral lighting.");
  }

  const blocking = issues.some((issue) => issue.severity === "blocking");
  const holdCodes: DiagnosisIssueCode[] = [
    "scalp_condition_hold", "strand_test_failed", "high_risk_chemical_history"
  ];
  const hold = issues.some((issue) => holdCodes.includes(issue.code));

  return {
    status: hold ? "hold_for_professional_assessment" : blocking ? "needs_input" : "ready_for_professional_review",
    issues,
    formulaExecutionAllowed: false
  };
};
