import { describe, expect, it } from "vitest";
import {
  assessLearningCohort,
  assessServiceOutcome,
  type ServiceOutcomeRecord
} from "../../src/domain/outcomes/service-outcome.js";

const grant = (status: "granted" | "denied" | "revoked") => ({
  status, recordedAt: "2026-11-28T12:00:00.000Z", policyVersion: "privacy-v1"
} as const);

const completeRecord = (recordId = "case-001"): ServiceOutcomeRecord => ({
  schemaVersion: 1,
  recordId,
  subjectRef: "subject-pseudo-001",
  service: "fullColor",
  createdAt: "2026-11-28T12:00:00.000Z",
  consent: {
    serviceRecord: grant("granted"),
    secondaryLearning: grant("granted"),
    photography: grant("denied")
  },
  diagnosisId: "diagnosis-001",
  planned: {
    planId: "plan-001",
    planVersion: "plan-v1",
    diagnosisId: "diagnosis-001",
    sourceRuleIds: ["elgon-rule-001"],
    zones: ["roots", "midLengths"],
    summary: "Professionally reviewed plan reference only"
  },
  actual: {
    recordedAt: "2026-11-28T13:00:00.000Z",
    recordedBy: "staff-pseudo-01",
    zones: [{
      zone: "roots",
      products: [{ productCode: "ELGON-SHADE-REF", amountGrams: 30, purpose: "record of actual use" }],
      developerLabel: "recorded label",
      processingMinutes: 35,
      applicationOrder: 1,
      notes: ""
    }],
    deviationsFromPlan: ["Actual work is recorded separately"]
  },
  outcome: {
    observedAt: "2026-11-28T14:00:00.000Z",
    zones: [{
      zone: "roots",
      observedShade: "observed chart reference",
      observedLevel: 6,
      evenness: "even",
      conditionAfterService: "unchanged",
      notes: ""
    }],
    clientSatisfaction: "satisfied",
    professionalAssessment: "metTarget",
    notes: "",
    photoReferences: []
  }
});

describe("service outcome ledger", () => {
  it("keeps planned work and actual work as separate versioned records", () => {
    const result = assessServiceOutcome(completeRecord());
    expect(result.status).toBe("recordable");
    expect(result.eligibleForSecondaryLearning).toBe(true);
    expect(result.formulaGenerationAllowed).toBe(false);
    expect(result.chemicalExecutionAllowed).toBe(false);
  });

  it("does not include cases without explicit secondary-learning consent", () => {
    const record = completeRecord();
    const withoutLearning = {
      ...record,
      consent: { ...record.consent, secondaryLearning: grant("denied") }
    };
    const result = assessServiceOutcome(withoutLearning);
    expect(result.status).toBe("recordable_without_learning_consent");
    expect(result.eligibleForSecondaryLearning).toBe(false);
  });


  it("keeps unassessed outcomes out of the learning cohort without invalidating the salon record", () => {
    const record = completeRecord();
    const unassessed = {
      ...record,
      outcome: { ...record.outcome!, professionalAssessment: "notAssessed" as const }
    };
    const result = assessServiceOutcome(unassessed);
    expect(result.status).toBe("recordable_without_learning_assessment");
    expect(result.eligibleForSecondaryLearning).toBe(false);
  });

  it("requires separate photography consent", () => {
    const record = completeRecord();
    const withPhoto = {
      ...record,
      outcome: { ...record.outcome!, photoReferences: ["opaque-photo-ref"] }
    };
    const result = assessServiceOutcome(withPhoto);
    expect(result.issues.map((issue) => issue.code)).toContain("photo_consent_required");
    expect(result.eligibleForSecondaryLearning).toBe(false);
  });

  it("rejects impossible calendar dates in service and consent timestamps", () => {
    const record = completeRecord();
    const invalid = {
      ...record,
      createdAt: "2026-02-31T12:00:00.000Z",
      consent: {
        ...record.consent,
        serviceRecord: { ...record.consent.serviceRecord, recordedAt: "2026-02-31T12:00:00.000Z" }
      }
    };
    const codes = assessServiceOutcome(invalid).issues.map((issue) => issue.code);
    expect(codes).toContain("record_identity_missing");
    expect(codes).toContain("consent_metadata_missing");
  });

  it("rejects a plan linked to another diagnosis", () => {
    const record = completeRecord();
    const mismatched = {
      ...record,
      planned: { ...record.planned, diagnosisId: "another-diagnosis" }
    };
    const result = assessServiceOutcome(mismatched);
    expect(result.issues.map((issue) => issue.code)).toContain("plan_diagnosis_mismatch");
  });

  it("allows private case recording without source rules but excludes it from secondary learning", () => {
    const record = completeRecord();
    const draftPlan = {
      ...record,
      planned: { ...record.planned, sourceRuleIds: [] }
    };
    const result = assessServiceOutcome(draftPlan);
    expect(result.status).toBe("recordable_without_learning_provenance");
    expect(result.issues).toHaveLength(0);
    expect(result.eligibleForSecondaryLearning).toBe(false);
    expect(assessLearningCohort([draftPlan]).eligibleRecordIds).toHaveLength(0);
  });

  it("requires observed zones to exist in the actual-work record", () => {
    const record = completeRecord();
    const invalid = {
      ...record,
      outcome: { ...record.outcome!, zones: [...record.outcome!.zones, {
        zone: "ends" as const, observedShade: null, observedLevel: null,
        evenness: "notAssessed" as const, conditionAfterService: "notAssessed" as const, notes: ""
      }] }
    };
    expect(assessServiceOutcome(invalid).issues.map((issue) => issue.code)).toContain("outcome_zone_not_worked");
  });


  it("requires real staff metadata and a product for every worked zone", () => {
    const record = completeRecord();
    const invalid = {
      ...record,
      actual: {
        ...record.actual,
        recordedBy: "",
        zones: [{ ...record.actual.zones[0]!, products: [] }]
      }
    };
    const codes = assessServiceOutcome(invalid).issues.map((issue) => issue.code);
    expect(codes).toEqual(expect.arrayContaining([
      "actual_recording_metadata_missing", "actual_zone_products_missing"
    ]));
  });

  it("rejects duplicate application order and invalid processing duration", () => {
    const record = completeRecord();
    const invalid = {
      ...record,
      actual: {
        ...record.actual,
        zones: [
          ...record.actual.zones,
          { ...record.actual.zones[0]!, zone: "midLengths" as const, applicationOrder: 1, processingMinutes: 0 }
        ]
      }
    };
    const codes = assessServiceOutcome(invalid).issues.map((issue) => issue.code);
    expect(codes).toContain("actual_application_order_duplicate");
    expect(codes).toContain("actual_processing_duration_invalid");
  });

  it("requires an observed result for at least one zone and a valid observation time", () => {
    const record = completeRecord();
    const invalid = {
      ...record,
      outcome: { ...record.outcome!, observedAt: "not-a-date", zones: [] }
    };
    const codes = assessServiceOutcome(invalid).issues.map((issue) => issue.code);
    expect(codes).toContain("outcome_timestamp_invalid");
    expect(codes).toContain("outcome_observation_missing");
  });

  it("requires twenty consented complete cases before descriptive cohort analysis", () => {
    const nineteen = Array.from({ length: 19 }, (_, index) => completeRecord(`case-${index}`));
    expect(assessLearningCohort(nineteen).status).toBe("insufficient_sample");
    const twenty = [...nineteen, completeRecord("case-19")];
    const cohort = assessLearningCohort(twenty);
    expect(cohort.status).toBe("descriptive_analysis_only");
    expect(cohort.minimumSampleSize).toBe(20);
    expect(cohort.eligibleRecordIds).toHaveLength(20);
    expect(cohort.formulaRuleMutationAllowed).toBe(false);
  });

  it("excludes a record after consent is revoked", () => {
    const record = completeRecord();
    const revoked = {
      ...record,
      consent: { ...record.consent, secondaryLearning: grant("revoked") }
    };
    expect(assessLearningCohort([revoked]).eligibleRecordIds).toHaveLength(0);
  });
});
