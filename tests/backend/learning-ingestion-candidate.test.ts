import { describe, expect, it } from "vitest";
import type {
  IngestionCaseRow, IngestionEvidenceRow
} from "../../backend/api/src/learning-ingestion-contracts.js";
import { buildServerLearningCandidate } from "../../backend/api/src/learning-ingestion-candidate.js";
import { deriveStartingLevelBand } from "../../backend/api/src/learning-ingestion-authorization.js";

const caseRow: IngestionCaseRow = {
  id: "8aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  tenant_id: "81111111-1111-4111-8111-111111111111",
  client_ref: "pseudonymous-client-ref",
  service_key: "fullColor",
  schema_version: 1,
  catalog_version: "elgon-catalog-v1",
  created_at: "2026-11-29T08:00:00.000Z",
  diagnosis: {
    zones: {
      roots: { naturalLevel: 5, artificialLevel: null }
    }
  },
  planned_snapshot: {
    planId: "plan-1",
    planVersion: "1",
    diagnosisId: "diagnosis-1",
    sourceRuleIds: ["rule-1"],
    zones: ["roots"]
  },
  actual_work: {
    recordedAt: "2026-11-29T09:00:00.000Z",
    recordedBy: "staff-ref-1",
    zones: [{
      zone: "roots",
      products: [{ productCode: "ELGON-1", amountGrams: 30, purpose: "actual use" }],
      developerLabel: "recorded-label",
      processingMinutes: 30,
      applicationOrder: 1
    }]
  },
  observed_result: {
    observedAt: "2026-11-29T10:00:00.000Z",
    zones: [{
      zone: "roots",
      observedLevel: 6,
      evenness: "even",
      conditionAfterService: "unchanged"
    }],
    clientSatisfaction: "satisfied",
    professionalAssessment: "metTarget"
  }
};

const evidence: IngestionEvidenceRow = {
  salon_record_decision: "granted",
  salon_record_policy_version: "consent-v1",
  salon_record_decided_at: "2026-11-29T07:00:00.000Z",
  secondary_learning_decision: "granted",
  secondary_learning_policy_version: "consent-v1",
  secondary_learning_decided_at: "2026-11-29T07:00:00.000Z",
  participation_decision: "granted",
  participation_agreement_version: "salon-agreement-v1",
  participation_decided_at: "2026-11-29T06:00:00.000Z",
  jurisdiction_code: "JO",
  jurisdiction_declared_at: "2026-11-29T06:00:00.000Z",
  jurisdiction_approval_decision: "approved",
  jurisdiction_approval_version: "jo-approval-v1",
  jurisdiction_approval_effective_at: "2026-11-01T00:00:00.000Z",
  jurisdiction_approval_recorded_at: "2026-11-28T06:00:00.000Z",
  staff_governance_decision: "approved",
  staff_governance_policy_version: "staff-policy-v1",
  staff_governance_effective_at: "2026-11-01T00:00:00.000Z",
  staff_governance_recorded_at: "2026-11-28T06:00:00.000Z",
  catalog_approval_decision: "approved",
  catalog_approval_version: "catalog-approval-v1",
  catalog_approval_effective_at: "2026-11-01T00:00:00.000Z",
  catalog_approval_recorded_at: "2026-11-28T06:00:00.000Z",
  quality_review_decision: "approved",
  quality_review_version: "quality-review-v1",
  quality_reviewed_at: "2026-11-29T11:00:00.000Z",
  has_photo_references: false
};

describe("server-built learning ingestion candidate", () => {
  it("builds a minimized contribution only from a complete trusted evidence envelope", () => {
    const candidate = buildServerLearningCandidate(caseRow, evidence);
    expect(candidate).toEqual({
      jurisdictionCode: "JO",
      serviceKey: "fullColor",
      catalogVersion: "elgon-catalog-v1",
      startingLevelBand: "4-6",
      observedMonth: "2026-11",
      targetResult: "metTarget",
      evenness: "even"
    });
    expect(JSON.stringify(candidate)).not.toContain(caseRow.id);
    expect(JSON.stringify(candidate)).not.toContain(caseRow.client_ref);
  });

  it("refuses a learning candidate when source-rule provenance is absent", () => {
    const draftCase: IngestionCaseRow = {
      ...caseRow,
      planned_snapshot: {
        ...(caseRow.planned_snapshot as Record<string, unknown>),
        sourceRuleIds: []
      }
    };
    expect(buildServerLearningCandidate(draftCase, evidence)).toBeNull();
  });

  it("does not invent a starting band when worked zones cross level bands", () => {
    const mixed: IngestionCaseRow = {
      ...caseRow,
      diagnosis: {
        zones: {
          roots: { naturalLevel: 5, artificialLevel: null },
          ends: { naturalLevel: 8, artificialLevel: null }
        }
      },
      actual_work: {
        ...caseRow.actual_work,
        zones: [
          ...(caseRow.actual_work.zones as Record<string, unknown>[]),
          {
            zone: "ends",
            products: [{ productCode: "ELGON-2", amountGrams: 20, purpose: "actual use" }],
            developerLabel: null,
            processingMinutes: null,
            applicationOrder: 2
          }
        ]
      }
    };
    expect(deriveStartingLevelBand(mixed)).toBeNull();
    expect(buildServerLearningCandidate(mixed, evidence)).toBeNull();
  });

  it("builds a projection while quality review is pending for database-side gating", () => {
    const candidate = buildServerLearningCandidate(caseRow, {
      ...evidence,
      quality_review_decision: null,
      quality_review_version: null,
      quality_reviewed_at: null
    });
    expect(candidate).toEqual({
      jurisdictionCode: "JO",
      serviceKey: "fullColor",
      catalogVersion: "elgon-catalog-v1",
      startingLevelBand: "4-6",
      observedMonth: "2026-11",
      targetResult: "metTarget",
      evenness: "even"
    });
  });

  it("does not treat browser-independent projection as an authorization decision", () => {
    expect(buildServerLearningCandidate(caseRow, {
      ...evidence,
      secondary_learning_decided_at: "2026-11-29T09:00:00.000Z"
    })).not.toBeNull();
    expect(buildServerLearningCandidate(caseRow, {
      ...evidence,
      quality_reviewed_at: "2026-11-29T09:30:00.000Z"
    })).not.toBeNull();
    expect(buildServerLearningCandidate(caseRow, {
      ...evidence,
      secondary_learning_decision: "denied"
    })).not.toBeNull();
    expect(buildServerLearningCandidate(caseRow, {
      ...evidence,
      has_photo_references: true
    })).toBeNull();
  });
});
