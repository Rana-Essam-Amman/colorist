import { describe, expect, it } from "vitest";
import type { ServiceOutcomeRecord } from "../../src/domain/outcomes/service-outcome.js";
import { buildOutcomeIntelligence } from "../../src/domain/learning/outcome-intelligence-pipeline.js";
import type { ApprovedLearningCase } from "../../src/domain/learning/outcome-learning-adapter.js";

const grant = (status: "granted" | "denied" | "revoked") => ({
  status, recordedAt: "2026-11-28T12:00:00.000Z", policyVersion: "privacy-v1"
} as const);

const makeCase = (index: number): ApprovedLearningCase => {
  const record: ServiceOutcomeRecord = {
    schemaVersion: 1,
    recordId: `private-record-${index}`,
    subjectRef: `private-subject-${index}`,
    service: "fullColor",
    createdAt: "2026-11-28T12:00:00.000Z",
    consent: {
      serviceRecord: grant("granted"),
      secondaryLearning: grant("granted"),
      photography: grant("denied")
    },
    diagnosisId: `private-diagnosis-${index}`,
    planned: {
      planId: `private-plan-${index}`,
      planVersion: "plan-v1",
      diagnosisId: `private-diagnosis-${index}`,
      sourceRuleIds: ["manufacturer-source-ref"],
      zones: ["roots"],
      summary: "private plan summary"
    },
    actual: {
      recordedAt: "2026-11-28T13:00:00.000Z",
      recordedBy: `private-staff-${index}`,
      zones: [{
        zone: "roots",
        products: [{ productCode: "private-product-code", amountGrams: 30, purpose: "actual use" }],
        developerLabel: "recorded developer label",
        processingMinutes: 35,
        applicationOrder: 1,
        notes: "private execution note"
      }],
      deviationsFromPlan: []
    },
    outcome: {
      observedAt: `2026-11-${String(8 + Math.floor(index / 20)).padStart(2, "0")}T14:00:00.000Z`,
      zones: [{
        zone: "roots",
        observedShade: "private observed shade",
        observedLevel: 6,
        evenness: "even",
        conditionAfterService: "unchanged",
        notes: "private outcome note"
      }],
      clientSatisfaction: "satisfied",
      professionalAssessment: "metTarget",
      notes: "private notes",
      photoReferences: []
    }
  };
  return {
    record,
    catalogVersion: "moda-styling-it-v1",
    startingLevelBand: "4-6",
    qualityApproved: true
  };
};

const query = {
  service: "fullColor",
  catalogVersion: "moda-styling-it-v1",
  startingLevelBand: "4-6"
} as const;

describe("outcome intelligence pipeline", () => {
  it("keeps nineteen eligible cases below the insight threshold", () => {
    const result = buildOutcomeIntelligence(Array.from({ length: 19 }, (_, index) => makeCase(index)), query);
    expect(result.inputCaseCount).toBe(19);
    expect(result.eligibleContributionCount).toBe(19);
    expect(result.assessment.status).toBe("insufficient_evidence");
    expect(result.assessment.insight).toBeNull();
  });

  it("turns twenty eligible service outcomes into a descriptive-only insight", () => {
    const result = buildOutcomeIntelligence(Array.from({ length: 20 }, (_, index) => makeCase(index)), query);
    expect(result.eligibleContributionCount).toBe(20);
    expect(result.assessment.status).toBe("insight_available");
    expect(result.assessment.insight?.sampleSize).toBe(20);
    expect(result.assessment.insight?.targetResultCounts.metTarget).toBe(20);
    expect(result.assessment.insight?.evennessCounts.even).toBe(20);
    expect(result.formulaGenerationAllowed).toBe(false);
    expect(result.chemicalExecutionAllowed).toBe(false);
    expect(result.formulaRuleMutationAllowed).toBe(false);
  });

  it("excludes revoked consent and quality-rejected cases before aggregation", () => {
    const eligible = makeCase(1);
    const denied = makeCase(2);
    const rejected = makeCase(3);
    const cases = [
      eligible,
      {
        ...denied,
        record: {
          ...denied.record,
          consent: { ...denied.record.consent, secondaryLearning: grant("revoked") }
        }
      },
      { ...rejected, qualityApproved: false },
      ...Array.from({ length: 18 }, (_, index) => makeCase(index + 4))
    ];
    const result = buildOutcomeIntelligence(cases, query);
    expect(result.inputCaseCount).toBe(21);
    expect(result.eligibleContributionCount).toBe(19);
    expect(result.assessment.status).toBe("insufficient_evidence");
  });

  it("does not expose raw record, subject, staff, product, or note data in the insight", () => {
    const result = buildOutcomeIntelligence(Array.from({ length: 20 }, (_, index) => makeCase(index)), query);
    const serialized = JSON.stringify(result.assessment);
    expect(serialized).not.toContain("private-record");
    expect(serialized).not.toContain("private-subject");
    expect(serialized).not.toContain("private-staff");
    expect(serialized).not.toContain("private-product-code");
    expect(serialized).not.toContain("private notes");
  });
});
