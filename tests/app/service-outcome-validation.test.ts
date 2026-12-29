import { describe, expect, it } from "vitest";
import type { ClientDiagnosis } from "../../src/domain/diagnosis/client-diagnosis.js";
import { validateServiceOutcomeDraft } from "../../src/app/service-outcome-validation.js";

const completeDiagnosis: ClientDiagnosis = {
  schemaVersion: 2,
  service: "fullColor",
  currentSwatchId: "chart-current",
  targetSwatchId: "chart-target",
  length: "medium",
  density: "medium",
  zones: {
    roots: { naturalLevel: 5, artificialLevel: null, shadeCode: "5/0", greyPercent: 0, porosity: "medium", condition: "healthy", pigmentObservation: { dominantFamily: "orange", intensity: "moderate" }, resistantOrCoarse: false },
    midLengths: { naturalLevel: 5, artificialLevel: null, shadeCode: "5/0", greyPercent: 0, porosity: "medium", condition: "healthy", pigmentObservation: { dominantFamily: "orange", intensity: "moderate" }, resistantOrCoarse: false },
    ends: { naturalLevel: 5, artificialLevel: null, shadeCode: "5/0", greyPercent: 0, porosity: "medium", condition: "healthy", pigmentObservation: { dominantFamily: "orange", intensity: "moderate" }, resistantOrCoarse: false }
  },
  chemicalHistory: { entries: [], completeness: "complete" },
  strandTest: "passed",
  allergyAlertTest: { status: "noReaction", performedAt: "2026-06-02", observationCompletedAt: "2026-06-04", testedProductRef: "ELGON-PRODUCT-REF", instructionSourceRef: "ELGON-INSTRUCTIONS-JO-2026", instructionsFollowed: true },
  scalpAssessment: "normal",
  assessmentLighting: "standardized",
  notes: ""
};

const baseInput = {
  diagnosis: completeDiagnosis,
  diagnosisId: "diagnosis-001",
  clientRef: "client-12345678",
  recordedBy: "staff-12345678",
  planId: "plan-12345678",
  planVersion: "plan-v1",
  sourceRuleIds: "",
  planSummary: "",
  selectedZones: [],
  zones: {
    roots: { productCode: "", amountGrams: "", developerLabel: "", processingMinutes: "", observedShade: "", observedLevel: "", evenness: "notAssessed" as const, condition: "notAssessed" as const },
    midLengths: { productCode: "", amountGrams: "", developerLabel: "", processingMinutes: "", observedShade: "", observedLevel: "", evenness: "notAssessed" as const, condition: "notAssessed" as const },
    ends: { productCode: "", amountGrams: "", developerLabel: "", processingMinutes: "", observedShade: "", observedLevel: "", evenness: "notAssessed" as const, condition: "notAssessed" as const },
    selectedSections: { productCode: "", amountGrams: "", developerLabel: "", processingMinutes: "", observedShade: "", observedLevel: "", evenness: "notAssessed" as const, condition: "notAssessed" as const }
  },
  deviations: "",
  professionalAssessment: "notAssessed" as const,
  clientSatisfaction: "notRecorded" as const
};

describe("service outcome draft validation", () => {
  it("blocks service outcome validation until both consent decisions are explicit", () => {
    const result = validateServiceOutcomeDraft({
      ...baseInput,
      recordConsent: null,
      learningConsent: null
    });
    expect(result.error).toContain("اختاري نعم أو لا");
  });

  it("distinguishes an explicit denial from a missing consent decision", () => {
    const denied = { status: "denied" as const, recordedAt: "2026-11-30T12:00:00.000Z" };
    const result = validateServiceOutcomeDraft({
      ...baseInput,
      recordConsent: denied,
      learningConsent: denied
    });
    expect(result.error).toBeNull();
    if (result.error === null) expect(result.assessment.eligibleForSecondaryLearning).toBe(false);
  });

  it("blocks an incomplete diagnosis before checking consent or references", () => {
    const result = validateServiceOutcomeDraft({
      ...baseInput,
      diagnosis: { ...completeDiagnosis, service: null },
      recordConsent: null,
      learningConsent: null
    });
    expect(result.error).toContain("التشخيص المهني");
  });
});
