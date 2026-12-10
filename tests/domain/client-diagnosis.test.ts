import { describe, expect, it } from "vitest";
import { assessDiagnosis, type ClientDiagnosis } from "../../src/domain/diagnosis/client-diagnosis.js";

const completeDiagnosis = (): ClientDiagnosis => ({
  schemaVersion: 2,
  service: "fullColor",
  currentSwatchId: "elgon-5",
  targetSwatchId: "elgon-7.1",
  length: "medium",
  density: "medium",
  zones: {
    roots: { naturalLevel: 5, artificialLevel: null, shadeCode: "5", greyPercent: 20, porosity: "medium", condition: "healthy", pigmentObservation: { dominantFamily: "orange", intensity: "moderate" }, resistantOrCoarse: false },
    midLengths: { naturalLevel: null, artificialLevel: 5, shadeCode: "5", greyPercent: 10, porosity: "medium", condition: "healthy", pigmentObservation: { dominantFamily: "orange", intensity: "moderate" }, resistantOrCoarse: false },
    ends: { naturalLevel: null, artificialLevel: 6, shadeCode: "6", greyPercent: 0, porosity: "low", condition: "healthy", pigmentObservation: { dominantFamily: "yellow", intensity: "subtle" }, resistantOrCoarse: false }
  },
  chemicalHistory: { entries: [{ treatment: "permanentColor", occurredAt: "2026-06-01", details: "Previous color" }], completeness: "complete" },
  strandTest: "passed",
  allergyAlertTest: { status: "noReaction", performedAt: "2026-06-02", observationCompletedAt: "2026-06-04", testedProductRef: "fixture product reference", instructionSourceRef: "fixture product-market instruction reference", instructionsFollowed: true },
  scalpAssessment: "normal",
  assessmentLighting: "standardized",
  notes: ""
});

describe("client diagnosis assessment", () => {
  it("marks a complete profile ready only for professional review, never formula execution", () => {
    const result = assessDiagnosis(completeDiagnosis());
    expect(result.status).toBe("ready_for_professional_review");
    expect(result.formulaExecutionAllowed).toBe(false);
    expect(result.issues).toHaveLength(0);
  });

  it("blocks missing zone-specific diagnosis and incomplete chemical history", () => {
    const diagnosis = completeDiagnosis();
    diagnosis.zones.ends.porosity = "unknown";
    diagnosis.zones.roots.greyPercent = null;
    diagnosis.chemicalHistory.completeness = "incomplete";
    const result = assessDiagnosis(diagnosis);
    expect(result.status).toBe("needs_input");
    expect(result.issues.map((issue) => issue.code)).toEqual(expect.arrayContaining([
      "zone_porosity_unknown", "grey_percent_missing", "chemical_history_incomplete"
    ]));
  });

  it("accepts a diagnostic grey band without requiring an exact percentage", () => {
    const diagnosis = completeDiagnosis();
    diagnosis.zones.roots.greyPercent = null;
    diagnosis.zones.roots.greyCoverageBand = "0-40";
    const result = assessDiagnosis(diagnosis);
    expect(result.issues.some((issue) =>
      issue.code === "grey_percent_missing" && issue.field === "zones.roots.greyCoverageBand"
    )).toBe(false);
    expect(result.formulaExecutionAllowed).toBe(false);
  });

  it("rejects invalid or contradictory grey coverage bands", () => {
    const diagnosis = completeDiagnosis();
    diagnosis.zones.roots.greyPercent = 41;
    diagnosis.zones.roots.greyCoverageBand = "0-40";
    const mismatch = assessDiagnosis(diagnosis);
    expect(mismatch.issues.some((issue) => issue.code === "grey_band_percent_mismatch")).toBe(true);

    diagnosis.zones.roots.greyPercent = null;
    Reflect.set(diagnosis.zones.roots, "greyCoverageBand", "40-70");
    const invalid = assessDiagnosis(diagnosis);
    expect(invalid.issues.some((issue) => issue.code === "grey_band_invalid")).toBe(true);
    expect(invalid.formulaExecutionAllowed).toBe(false);
  });

  it("blocks unclear or missing underlying pigment observations by hair zone", () => {
    const diagnosis = completeDiagnosis();
    diagnosis.zones.roots.pigmentObservation = { dominantFamily: "unclear", intensity: "moderate" };
    const result = assessDiagnosis(diagnosis);
    expect(result.status).toBe("needs_input");
    expect(result.issues).toContainEqual(expect.objectContaining({
      code: "zone_pigment_unclear",
      field: "zones.roots.pigmentObservation",
      severity: "blocking"
    }));

    delete diagnosis.zones.midLengths.pigmentObservation;
    expect(assessDiagnosis(diagnosis).issues).toContainEqual(expect.objectContaining({
      code: "zone_pigment_unclear",
      field: "zones.midLengths.pigmentObservation"
    }));
  });

  it("blocks a known prior chemical treatment when its date is missing or invalid", () => {
    const diagnosis = completeDiagnosis();
    diagnosis.chemicalHistory.entries[0]!.occurredAt = null;
    const missing = assessDiagnosis(diagnosis);
    expect(missing.status).toBe("needs_input");
    expect(missing.issues.some((issue) => issue.code === "chemical_history_date_missing")).toBe(true);

    diagnosis.chemicalHistory.entries[0]!.occurredAt = "2026-02-31";
    const invalid = assessDiagnosis(diagnosis);
    expect(invalid.issues.some((issue) => issue.code === "chemical_history_date_missing")).toBe(true);
  });

  it("requires a separately documented allergy alert test, not a strand-test substitute", () => {
    const diagnosis = completeDiagnosis();
    diagnosis.allergyAlertTest = {
      status: "notDone",
      performedAt: null,
      observationCompletedAt: null,
      testedProductRef: null,
      instructionSourceRef: null,
      instructionsFollowed: false
    };
    const result = assessDiagnosis(diagnosis);
    expect(result.status).toBe("needs_input");
    expect(result.issues.some((issue) => issue.code === "allergy_alert_test_required")).toBe(true);
    expect(result.formulaExecutionAllowed).toBe(false);
  });

  it("requires date, manufacturer instruction reference, and confirmation of instruction compliance", () => {
    const diagnosis = completeDiagnosis();
    diagnosis.allergyAlertTest = {
      status: "noReaction",
      performedAt: "2026-02-31",
      observationCompletedAt: "2026-06-03",
      testedProductRef: "",
      instructionSourceRef: "",
      instructionsFollowed: false
    };
    const result = assessDiagnosis(diagnosis);
    expect(result.issues.map((issue) => issue.code)).toEqual(expect.arrayContaining([
      "allergy_alert_test_evidence_missing",
      "allergy_alert_test_instructions_unconfirmed"
    ]));
    expect(result.formulaExecutionAllowed).toBe(false);
  });

  it("rejects an observation completion date earlier than the allergy alert test", () => {
    const diagnosis = completeDiagnosis();
    diagnosis.allergyAlertTest = {
      ...diagnosis.allergyAlertTest,
      performedAt: "2026-06-04",
      observationCompletedAt: "2026-06-03"
    };
    const result = assessDiagnosis(diagnosis);
    expect(result.issues.some((issue) => issue.code === "allergy_alert_test_evidence_missing")).toBe(true);
    expect(result.formulaExecutionAllowed).toBe(false);
  });

  it("rejects allergy test dates that have not occurred yet", () => {
    const diagnosis = completeDiagnosis();
    diagnosis.allergyAlertTest = {
      ...diagnosis.allergyAlertTest,
      performedAt: "2999-01-01",
      observationCompletedAt: "2999-01-02"
    };
    expect(assessDiagnosis(diagnosis).issues.some(
      (issue) => issue.code === "allergy_alert_test_evidence_missing"
    )).toBe(true);
    expect(assessDiagnosis(diagnosis).formulaExecutionAllowed).toBe(false);
  });

  it("holds the service when an allergy alert test reaction is recorded", () => {
    const diagnosis = completeDiagnosis();
    diagnosis.allergyAlertTest = {
      ...diagnosis.allergyAlertTest,
      status: "reaction"
    };
    expect(assessDiagnosis(diagnosis).status).toBe("hold_for_professional_assessment");
  });

  it("holds high-risk chemical history for an in-person assessment", () => {
    const diagnosis = completeDiagnosis();
    diagnosis.chemicalHistory.entries.push({ treatment: "henna", occurredAt: null, details: "Unknown product" });
    const result = assessDiagnosis(diagnosis);
    expect(result.status).toBe("hold_for_professional_assessment");
    expect(result.issues.some((issue) => issue.code === "high_risk_chemical_history")).toBe(true);
    expect(result.formulaExecutionAllowed).toBe(false);
  });

  it("holds irritated scalp and failed strand test", () => {
    const diagnosis = completeDiagnosis();
    diagnosis.scalpAssessment = "irritated";
    diagnosis.strandTest = "failed";
    expect(assessDiagnosis(diagnosis).status).toBe("hold_for_professional_assessment");
  });

  it("does not treat non-standard lighting as reliable shade selection", () => {
    const diagnosis = completeDiagnosis();
    diagnosis.assessmentLighting = "nonStandardized";
    expect(assessDiagnosis(diagnosis).issues.some((issue) => issue.code === "lighting_not_standardized")).toBe(true);
  });

  it("rejects out-of-range hair levels and grey percentages", () => {
    const diagnosis = completeDiagnosis();
    diagnosis.zones.roots.naturalLevel = 13;
    diagnosis.zones.midLengths.greyPercent = 101;
    const result = assessDiagnosis(diagnosis);
    expect(result.status).toBe("needs_input");
    expect(result.issues.map((issue) => issue.code)).toEqual(expect.arrayContaining([
      "zone_level_invalid", "grey_percent_invalid"
    ]));
  });
});
