import { describe, expect, it } from "vitest";
import type { ServiceOutcomeRecord } from "../../src/domain/outcomes/service-outcome.js";
import type { TrustedLearningAuthorization } from "../../src/domain/learning/trusted-learning-eligibility.js";
import { buildLearningContributions } from "../../src/domain/learning/outcome-learning-adapter.js";
import { assessTrustedLearningEligibility } from "../../src/domain/learning/trusted-learning-eligibility.js";

const grant = (status: "granted" | "denied" | "revoked") => ({
  status, recordedAt: "2026-11-28T12:00:00.000Z", policyVersion: "privacy-v1"
} as const);

const record = (recordId = "private-case-id"): ServiceOutcomeRecord => ({
  schemaVersion: 1,
  recordId,
  subjectRef: "private-subject-ref",
  service: "fullColor",
  createdAt: "2026-11-28T12:00:00.000Z",
  consent: {
    serviceRecord: grant("granted"),
    secondaryLearning: grant("granted"),
    photography: grant("denied")
  },
  diagnosisId: "private-diagnosis-id",
  planned: {
    planId: "private-plan-id",
    planVersion: "plan-v1",
    diagnosisId: "private-diagnosis-id",
    sourceRuleIds: ["manufacturer-rule-reference"],
    zones: ["roots"],
    summary: "private plan notes"
  },
  actual: {
    recordedAt: "2026-11-28T13:00:00.000Z",
    recordedBy: "private-staff-ref",
    zones: [{
      zone: "roots",
      products: [{ productCode: "ELGON-REF", amountGrams: 28, purpose: "actual recorded use" }],
      developerLabel: "recorded label",
      processingMinutes: 30,
      applicationOrder: 1,
      notes: "private execution notes"
    }],
    deviationsFromPlan: []
  },
  outcome: {
    observedAt: "2026-11-28T14:00:00.000Z",
    zones: [{
      zone: "roots",
      observedShade: "private shade observation",
      observedLevel: 6,
      evenness: "even",
      conditionAfterService: "unchanged",
      notes: "private outcome notes"
    }],
    clientSatisfaction: "satisfied",
    professionalAssessment: "metTarget",
    notes: "private notes",
    photoReferences: []
  }
});

const authorization: TrustedLearningAuthorization = {
  salonParticipation: {
    decision: "granted" as const, version: "salon-agreement-v1",
    decidedAt: "2026-11-28T11:00:00.000Z"
  },
  clientConsent: {
    salonRecord: {
      decision: "granted" as const, version: "privacy-v1",
      decidedAt: "2026-11-28T11:00:00.000Z"
    },
    secondaryLearning: {
      decision: "granted" as const, version: "privacy-v1",
      decidedAt: "2026-11-28T11:00:00.000Z"
    }
  },
  jurisdiction: {
    status: "approved" as const, version: "transfer-v1",
    approvedAt: "2026-11-27T11:00:00.000Z", jurisdictionCode: "JO"
  },
  staffGovernance: {
    status: "approved" as const, version: "staff-governance-v1",
    approvedAt: "2026-11-27T11:00:00.000Z"
  },
  catalog: {
    status: "approved" as const, version: "catalog-review-v1",
    approvedAt: "2026-11-27T11:00:00.000Z", catalogVersion: "moda-styling-it-v1"
  },
  quality: { status: "approved" as const, reviewedAt: "2026-11-28T15:00:00.000Z" },
  startingLevelBand: "4-6" as const
};

const approved = (
  item: ServiceOutcomeRecord,
  overrides: Partial<TrustedLearningAuthorization> = {}
) => ({ record: item, authorization: { ...authorization, ...overrides } });

describe("outcome-to-learning adapter", () => {
  it("converts one eligible service record into one minimized contribution", () => {
    const result = buildLearningContributions([approved(record())]);
    expect(result).toEqual([{
      contributionId: "private-case-id",
      eligibility: "eligible",
      jurisdictionCode: "JO",
      service: "fullColor",
      catalogVersion: "moda-styling-it-v1",
      startingLevelBand: "4-6",
      observedMonth: "2026-11",
      targetResult: "metTarget",
      evenness: "even"
    }]);
    expect(JSON.stringify(result)).not.toContain("private-subject-ref");
    expect(JSON.stringify(result)).not.toContain("private notes");
    expect(JSON.stringify(result)).not.toContain("ELGON-REF");
  });

  it("excludes denied or revoked secondary-learning consent", () => {
    const denied = record("denied-case");
    const revoked = record("revoked-case");
    const result = buildLearningContributions([
      approved(denied, { clientConsent: { ...authorization.clientConsent, secondaryLearning: { decision: "denied", version: "privacy-v1", decidedAt: "2026-11-28T11:00:00.000Z" } } }),
      approved(revoked, { clientConsent: { ...authorization.clientConsent, secondaryLearning: { decision: "revoked", version: "privacy-v1", decidedAt: "2026-11-28T11:00:00.000Z" } } })
    ]);
    expect(result).toHaveLength(0);
  });

  it("requires trusted quality approval", () => {
    expect(buildLearningContributions([approved(record(), { quality: { status: "blocked", reviewedAt: "2026-11-28T15:00:00.000Z" } })])).toHaveLength(0);
  });

  it("does not count hair zones as separate cases and withholds mixed-zone evenness", () => {
    const source = record("multi-zone-case");
    const roots = source.actual.zones[0]!;
    const rootResult = source.outcome!.zones[0]!;
    const multiZone: ServiceOutcomeRecord = {
      ...source,
      planned: { ...source.planned, zones: ["roots", "ends"] },
      actual: { ...source.actual, zones: [roots, { ...roots, zone: "ends", applicationOrder: 2 }] },
      outcome: { ...source.outcome!, zones: [rootResult, { ...rootResult, zone: "ends", evenness: "uneven" }] }
    };
    const result = buildLearningContributions([approved(multiZone)]);
    expect(result).toHaveLength(1);
    expect(result[0]?.evenness).toBe("notAssessed");
  });

  it("does not create a learning contribution without a professionally assessed target", () => {
    const source = record();
    const notAssessed: ServiceOutcomeRecord = {
      ...source,
      outcome: { ...source.outcome!, professionalAssessment: "notAssessed" }
    };
    expect(buildLearningContributions([approved(notAssessed)])).toHaveLength(0);
  });
  it("accepts only a fully authorized, pre-consented, approved case", () => {
    expect(assessTrustedLearningEligibility(record(), authorization)).toEqual({
      status: "eligible",
      reasons: [],
      jurisdictionCode: "JO",
      catalogVersion: "moda-styling-it-v1",
      startingLevelBand: "4-6"
    });
  });

  it("rejects salon participation that is missing, denied, revoked, or granted after the case", () => {
    const source = record();
    const cases = [
      { ...authorization, salonParticipation: { ...authorization.salonParticipation, decision: "missing" as const } },
      { ...authorization, salonParticipation: { ...authorization.salonParticipation, decision: "denied" as const } },
      { ...authorization, salonParticipation: { ...authorization.salonParticipation, decision: "revoked" as const } },
      { ...authorization, salonParticipation: { ...authorization.salonParticipation, decidedAt: "2026-11-29T11:00:00.000Z" } }
    ];
    for (const context of cases) {
      expect(assessTrustedLearningEligibility(source, context).status).toBe("excluded");
    }
  });

  it("rejects a client consent revocation or later opt-in even when stored case payload says granted", () => {
    const source = record();
    const revoked = {
      ...authorization,
      clientConsent: {
        ...authorization.clientConsent,
        secondaryLearning: { decision: "revoked" as const, version: "privacy-v1", decidedAt: "2026-11-28T11:00:00.000Z" }
      }
    };
    const laterOptIn = {
      ...authorization,
      clientConsent: {
        ...authorization.clientConsent,
        secondaryLearning: { decision: "granted" as const, version: "privacy-v2", decidedAt: "2026-11-29T11:00:00.000Z" }
      }
    };
    expect(assessTrustedLearningEligibility(source, revoked)).toMatchObject({
      status: "excluded", reasons: expect.arrayContaining(["client_learning_consent_not_granted"])
    });
    expect(assessTrustedLearningEligibility(source, laterOptIn)).toMatchObject({
      status: "excluded", reasons: expect.arrayContaining(["client_consent_after_case"])
    });
  });

  it("requires independently approved jurisdiction, staff governance and catalog", () => {
    const source = record();
    const blockedJurisdiction = {
      ...authorization,
      jurisdiction: { ...authorization.jurisdiction, status: "unreviewed" as const }
    };
    const blockedStaff = {
      ...authorization,
      staffGovernance: { ...authorization.staffGovernance, status: "blocked" as const }
    };
    const unreviewedCatalog = {
      ...authorization,
      catalog: { ...authorization.catalog, status: "unreviewed" as const }
    };
    expect(assessTrustedLearningEligibility(source, blockedJurisdiction).status).toBe("excluded");
    expect(assessTrustedLearningEligibility(source, blockedStaff).status).toBe("excluded");
    expect(assessTrustedLearningEligibility(source, unreviewedCatalog).status).toBe("excluded");
  });

  it("requires quality review after the observed outcome and excludes all photography", () => {
    const source = record();
    const earlyReview = {
      ...authorization,
      quality: { status: "approved" as const, reviewedAt: "2026-11-28T13:30:00.000Z" }
    };
    const withPhoto: ServiceOutcomeRecord = {
      ...source,
      outcome: { ...source.outcome!, photoReferences: ["opaque-photo-reference"] }
    };
    expect(assessTrustedLearningEligibility(source, earlyReview)).toMatchObject({
      status: "excluded", reasons: expect.arrayContaining(["quality_review_before_outcome"])
    });
    expect(assessTrustedLearningEligibility(withPhoto, authorization)).toMatchObject({
      status: "excluded", reasons: expect.arrayContaining(["photography_excluded"])
    });
  });

});
