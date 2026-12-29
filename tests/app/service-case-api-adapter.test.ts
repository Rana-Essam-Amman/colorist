import { describe, expect, it } from "vitest";
import type { ClientDiagnosis } from "../../src/domain/diagnosis/client-diagnosis.js";
import type { ServiceOutcomeRecord } from "../../src/domain/outcomes/service-outcome.js";
import { toCreateServiceCaseInput } from "../../src/app/service-case-api-adapter.js";

const diagnosis: ClientDiagnosis = {
  schemaVersion: 2,
  service: "fullColor",
  currentSwatchId: "5/0",
  targetSwatchId: "6/0",
  length: "medium",
  density: "medium",
  zones: {
    roots: { naturalLevel: 5, artificialLevel: null, shadeCode: "PRIVATE_SHADE_DESCRIPTION", greyPercent: 0, porosity: "medium", condition: "healthy", pigmentObservation: { dominantFamily: "orange", intensity: "moderate" }, resistantOrCoarse: false },
    midLengths: { naturalLevel: 5, artificialLevel: null, shadeCode: null, greyPercent: 0, porosity: "medium", condition: "healthy", pigmentObservation: { dominantFamily: "yellow", intensity: "subtle" }, resistantOrCoarse: false },
    ends: { naturalLevel: 5, artificialLevel: null, shadeCode: null, greyPercent: 0, porosity: "medium", condition: "healthy", pigmentObservation: { dominantFamily: "unclear", intensity: "unclear" }, resistantOrCoarse: false }
  },
  chemicalHistory: {
    completeness: "complete",
    entries: [{ treatment: "permanentColor", occurredAt: "2026-01-01", details: "PRIVATE_CLIENT_DETAIL" }]
  },
  strandTest: "passed",
  allergyAlertTest: { status: "noReaction", performedAt: "2026-06-02", observationCompletedAt: "2026-06-04", testedProductRef: "ELGON-PRODUCT-REF", instructionSourceRef: "ELGON-INSTRUCTIONS-JO-2026", instructionsFollowed: true },
  scalpAssessment: "normal",
  assessmentLighting: "standardized",
  notes: "PRIVATE_DIAGNOSIS_NOTE"
};

const record: ServiceOutcomeRecord = {
  schemaVersion: 1,
  recordId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  subjectRef: "client-ref-000001",
  service: "fullColor",
  createdAt: "2026-11-29T12:00:00.000Z",
  consent: {
    serviceRecord: { status: "granted", recordedAt: "2026-11-29T12:00:00.000Z", policyVersion: "policy-v1" },
    secondaryLearning: { status: "denied", recordedAt: "2026-11-29T12:00:00.000Z", policyVersion: "policy-v1" },
    photography: { status: "denied", recordedAt: "2026-11-29T12:00:00.000Z", policyVersion: "policy-v1" }
  },
  diagnosisId: "diagnosis-session-0001",
  planned: {
    planId: "plan-000001",
    planVersion: "plan-v1",
    diagnosisId: "diagnosis-session-0001",
    sourceRuleIds: ["rule-000001"],
    zones: ["roots"],
    summary: "PRIVATE_PLAN_SUMMARY"
  },
  actual: {
    recordedAt: "2026-11-29T12:00:00.000Z",
    recordedBy: "staff-ref-000001",
    zones: [{
      zone: "roots",
      products: [{ productCode: "ELGON-5/0", amountGrams: 30, purpose: "actual recorded use" }],
      developerLabel: "20 vol",
      processingMinutes: 30,
      applicationOrder: 1,
      notes: "PRIVATE_ACTUAL_NOTE"
    }],
    deviationsFromPlan: ["PRIVATE_DEVIATION_NOTE"]
  },
  outcome: {
    observedAt: "2026-11-29T13:00:00.000Z",
    zones: [{
      zone: "roots",
      observedShade: "PRIVATE_OBSERVED_DESCRIPTION",
      observedLevel: 6,
      evenness: "even",
      conditionAfterService: "unchanged",
      notes: "PRIVATE_OUTCOME_NOTE"
    }],
    clientSatisfaction: "satisfied",
    professionalAssessment: "metTarget",
    notes: "PRIVATE_OUTCOME_SUMMARY",
    photoReferences: []
  }
};

describe("service case API projection", () => {
  it("keeps structured technical facts and excludes free text and photo references", () => {
    const payload = toCreateServiceCaseInput(record, diagnosis);
    const serialized = JSON.stringify(payload);

    expect(payload.clientRef).toBe("client-ref-000001");
    expect(payload.serviceKey).toBe("fullColor");
    expect(payload.consents).toEqual([
      { scope: "salon_record", decision: "granted" },
      { scope: "secondary_learning", decision: "denied" },
      { scope: "photography", decision: "denied" }
    ]);
    expect(payload.diagnosis).toMatchObject({
      zones: {
        roots: { pigmentObservation: { dominantFamily: "orange", intensity: "moderate" } },
        midLengths: { pigmentObservation: { dominantFamily: "yellow", intensity: "subtle" } },
        ends: { pigmentObservation: { dominantFamily: "unclear", intensity: "unclear" } }
      }
    });
    expect(payload.diagnosis).toMatchObject({
      allergyAlertTest: {
        status: "noReaction",
        performedAt: "2026-06-02",
        observationCompletedAt: "2026-06-04",
        testedProductRef: "ELGON-PRODUCT-REF",
        instructionSourceRef: "ELGON-INSTRUCTIONS-JO-2026",
        instructionsFollowed: true
      }
    });
    expect(payload.plannedSnapshot).toMatchObject({
      planId: "plan-000001",
      planVersion: "plan-v1",
      sourceRuleIds: ["rule-000001"]
    });
    expect(payload.actualWork).toHaveProperty("zones");
    expect(payload.observedResult).toHaveProperty("professionalAssessment", "metTarget");

    for (const privateText of [
      "PRIVATE_CLIENT_DETAIL",
      "PRIVATE_SHADE_DESCRIPTION",
      "PRIVATE_DIAGNOSIS_NOTE",
      "PRIVATE_PLAN_SUMMARY",
      "PRIVATE_ACTUAL_NOTE",
      "PRIVATE_DEVIATION_NOTE",
      "PRIVATE_OBSERVED_DESCRIPTION",
      "PRIVATE_OUTCOME_NOTE",
      "PRIVATE_OUTCOME_SUMMARY"
    ]) {
      expect(serialized).not.toContain(privateText);
    }
    expect(serialized).not.toContain("photoReferences");
  });
});
