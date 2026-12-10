import type {
  ChemicalTreatment,
  ClientDiagnosis,
  DiagnosisAssessment,
  DiagnosisIssue,
  DiagnosisIssueCode
} from "./client-diagnosis-types.js";
import { GREY_COVERAGE_BANDS, HAIR_ZONES } from "./client-diagnosis-types.js";
import type { GreyCoverageBand } from "./client-diagnosis-types.js";

const isGreyCoverageBand = (value: unknown): value is GreyCoverageBand =>
  typeof value === "string" && GREY_COVERAGE_BANDS.some((band) => band === value);

const greyBandForPercent = (percentage: number): GreyCoverageBand =>
  percentage <= 40 ? "0-40" : percentage <= 70 ? "41-70" : "71-100";

const isValidCalendarDate = (value: string | null): boolean => {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
};

const addIssue = (
  issues: DiagnosisIssue[],
  code: DiagnosisIssueCode,
  field: string,
  severity: DiagnosisIssue["severity"],
  message: string
): void => {
  issues.push({ code, field, severity, message });
};

export const assessDiagnosis = (
  diagnosis: ClientDiagnosis,
  asOfDate = new Date().toISOString().slice(0, 10)
): DiagnosisAssessment => {
  const issues: DiagnosisIssue[] = [];
  const today = asOfDate;
  if (!isValidCalendarDate(today)) {
    addIssue(issues, "assessment_date_invalid", "assessmentDate", "blocking", "Use a valid trusted assessment date.");
  }

  if (diagnosis.service === null) addIssue(issues, "service_missing", "service", "blocking", "Select the salon service.");
  if (!diagnosis.currentSwatchId) addIssue(issues, "current_swatch_missing", "currentSwatchId", "blocking", "Select the closest current Elgon chart swatch.");
  if (!diagnosis.targetSwatchId) addIssue(issues, "target_swatch_missing", "targetSwatchId", "blocking", "Select the target Elgon chart swatch.");
  if (diagnosis.length === null) addIssue(issues, "length_missing", "length", "blocking", "Record hair length.");
  if (diagnosis.density === null) addIssue(issues, "density_missing", "density", "blocking", "Record hair density.");

  for (const zone of HAIR_ZONES) {
    const profile = diagnosis.zones[zone];
    if (!profile.pigmentObservation ||
        profile.pigmentObservation.dominantFamily === "unclear" ||
        profile.pigmentObservation.intensity === "unclear") {
      addIssue(issues, "zone_pigment_unclear", `zones.${zone}.pigmentObservation`, "blocking",
        "Observe the exposed underlying pigment and its intensity for this zone under standardized neutral lighting.");
    }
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
    const greyBandProvided = profile.greyCoverageBand !== null && profile.greyCoverageBand !== undefined;
    const greyBandValid = isGreyCoverageBand(profile.greyCoverageBand);
    if (greyBandProvided && !greyBandValid) {
      addIssue(issues, "grey_band_invalid", `zones.${zone}.greyCoverageBand`, "blocking",
        "Grey coverage band must be 0-40, 41-70, or 71-100.");
    }
    if (profile.greyPercent !== null && Number.isInteger(profile.greyPercent) &&
        profile.greyPercent >= 0 && profile.greyPercent <= 100 && greyBandValid &&
        greyBandForPercent(profile.greyPercent) !== profile.greyCoverageBand) {
      addIssue(issues, "grey_band_percent_mismatch", `zones.${zone}.greyCoverageBand`, "blocking",
        "The recorded grey band conflicts with the separately recorded percentage; reconcile the diagnosis.");
    }
    if (profile.porosity === "unknown") {
      addIssue(issues, "zone_porosity_unknown", `zones.${zone}.porosity`, "blocking", "Assess porosity professionally for this zone.");
    }
    if (profile.condition === "unknown") {
      addIssue(issues, "zone_condition_unknown", `zones.${zone}.condition`, "blocking", "Assess condition and elasticity for this zone.");
    }
    if (profile.greyPercent === null && !greyBandProvided) {
      addIssue(issues, "grey_percent_missing", `zones.${zone}.greyCoverageBand`, "blocking",
        "Record a grey coverage band for this zone; exact percentage is optional.");
    }
  }

  if (diagnosis.chemicalHistory.completeness !== "complete") {
    addIssue(issues, diagnosis.chemicalHistory.completeness === "unknown" ? "chemical_history_unknown" : "chemical_history_incomplete",
      "chemicalHistory.completeness", "blocking", "Complete the dated chemical history; do not assume untreated hair.");
  }

  for (const [index, entry] of diagnosis.chemicalHistory.entries.entries()) {
    if (entry.treatment === "none" || entry.treatment === "unknown") continue;
    const occurredAt = entry.occurredAt;
    if (occurredAt === null || !isValidCalendarDate(occurredAt)) {
      addIssue(issues, "chemical_history_date_missing", `chemicalHistory.entries.${index}.occurredAt`, "blocking", "Record a valid date for each known prior chemical treatment.");
    } else if (isValidCalendarDate(today) && occurredAt > today) {
      addIssue(issues, "chemical_history_date_in_future", `chemicalHistory.entries.${index}.occurredAt`, "blocking", "A prior chemical treatment date cannot be in the future.");
    }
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
  const allergyTest = diagnosis.allergyAlertTest;
  if (allergyTest.status === "notDone") {
    addIssue(issues, "allergy_alert_test_required", "allergyAlertTest.status", "blocking",
      "Complete the separate allergy alert test according to the current manufacturer instructions before the service.");
  } else {
    if (!isValidCalendarDate(allergyTest.performedAt) ||
        !isValidCalendarDate(allergyTest.observationCompletedAt) ||
        (allergyTest.performedAt !== null && allergyTest.performedAt > today) ||
        (allergyTest.observationCompletedAt !== null && allergyTest.observationCompletedAt > today) ||
        (allergyTest.performedAt !== null && allergyTest.observationCompletedAt !== null && allergyTest.observationCompletedAt < allergyTest.performedAt) ||
        !allergyTest.testedProductRef?.trim() || !allergyTest.instructionSourceRef?.trim()) {
      addIssue(issues, "allergy_alert_test_evidence_missing", "allergyAlertTest", "blocking",
        "Record the test date, observation-completion date, exact product tested, and current manufacturer-instruction reference.");
    }
    if (!allergyTest.instructionsFollowed) {
      addIssue(issues, "allergy_alert_test_instructions_unconfirmed", "allergyAlertTest.instructionsFollowed", "blocking",
        "Confirm that the test was performed according to the current instructions for the exact product and market.");
    }
    if (allergyTest.status === "reaction") {
      addIssue(issues, "allergy_alert_test_reaction", "allergyAlertTest.status", "blocking",
        "A reaction was recorded; stop the service and follow the manufacturer guidance and qualified professional assessment.");
    }
  }
  if (diagnosis.assessmentLighting !== "standardized") {
    addIssue(issues, "lighting_not_standardized", "assessmentLighting", "blocking", "Reassess swatches under standardized neutral lighting.");
  }

  const blocking = issues.some((issue) => issue.severity === "blocking");
  const holdCodes: DiagnosisIssueCode[] = [
    "scalp_condition_hold", "strand_test_failed", "allergy_alert_test_reaction", "high_risk_chemical_history"
  ];
  const hold = issues.some((issue) => holdCodes.includes(issue.code));

  return {
    status: hold ? "hold_for_professional_assessment" : blocking ? "needs_input" : "ready_for_professional_review",
    issues,
    formulaExecutionAllowed: false
  };
};
