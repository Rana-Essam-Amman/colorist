import type { Pool } from "pg";
import { describe, expect, it, vi } from "vitest";
import { ingestServiceCase } from "../../backend/api/src/learning-ingestion-write.js";
import type {
  IngestionCaseRow, IngestionEvidenceRow
} from "../../backend/api/src/learning-ingestion-contracts.js";

const tenantId = "81111111-1111-4111-8111-111111111111";
const caseId = "8aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

const caseRow: IngestionCaseRow = {
  id: caseId,
  tenant_id: tenantId,
  client_ref: "pseudonymous-client-ref",
  service_key: "fullColor",
  schema_version: 1,
  catalog_version: "elgon-catalog-v1",
  created_at: "2026-11-29T08:00:00.000Z",
  diagnosis: { zones: { roots: { naturalLevel: 5, artificialLevel: null } } },
  planned_snapshot: {
    planId: "plan-1", planVersion: "1", diagnosisId: "diagnosis-1",
    sourceRuleIds: ["rule-1"], zones: ["roots"]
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
      zone: "roots", observedLevel: 6, evenness: "even",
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
  participation_agreement_version: "agreement-v1",
  participation_decided_at: "2026-11-29T06:00:00.000Z",
  jurisdiction_code: "JO",
  jurisdiction_declared_at: "2026-11-29T06:00:00.000Z",
  jurisdiction_approval_decision: "approved",
  jurisdiction_approval_version: "jo-v1",
  jurisdiction_approval_effective_at: "2026-11-01T00:00:00.000Z",
  jurisdiction_approval_recorded_at: "2026-11-28T06:00:00.000Z",
  staff_governance_decision: "approved",
  staff_governance_policy_version: "staff-v1",
  staff_governance_effective_at: "2026-11-01T00:00:00.000Z",
  staff_governance_recorded_at: "2026-11-28T06:00:00.000Z",
  catalog_approval_decision: "approved",
  catalog_approval_version: "catalog-v1",
  catalog_approval_effective_at: "2026-11-01T00:00:00.000Z",
  catalog_approval_recorded_at: "2026-11-28T06:00:00.000Z",
  quality_review_decision: "approved",
  quality_review_version: "quality-v1",
  quality_reviewed_at: "2026-11-29T11:00:00.000Z",
  has_photo_references: false
};

function createPool(resultStatus: string, evidenceValue: IngestionEvidenceRow = evidence) {
  const calls: { query: string; values: readonly unknown[] | undefined }[] = [];
  const release = vi.fn();
  const client = {
    query: async <Row extends Record<string, unknown>>(
      query: string,
      values?: readonly unknown[]
    ): Promise<{ rows: Row[] }> => {
      calls.push({ query, values });
      if (query.includes("FROM app.service_cases")) return { rows: [caseRow as unknown as Row] };
      if (query.includes("app.read_case_learning_evidence")) return { rows: [evidenceValue as unknown as Row] };
      if (query.includes("app.ingest_case_learning_contribution")) {
        return { rows: [{ status: resultStatus } as unknown as Row] };
      }
      return { rows: [] };
    },
    release
  };
  return { pool: { connect: async () => client } as unknown as Pool, calls, release };
}

describe("trusted learning ingestion transaction", () => {
  it("loads case and current evidence, then calls one atomic database capability", async () => {
    const mock = createPool("accepted");
    await expect(ingestServiceCase(
      mock.pool, "verified-subject", tenantId, caseId,
      "learning-ingestion-key-0001", "a".repeat(64), "learning-ingestion-v1"
    )).resolves.toBe("accepted");

    expect(mock.calls.map((call) => call.query)).toEqual([
      "BEGIN",
      "SELECT set_config('app.user_subject', $1, true)",
      "SELECT set_config('app.tenant_id', $1, true)",
      "SET LOCAL ROLE colorist_api_runtime",
      expect.stringContaining("FROM app.service_cases"),
      "SELECT * FROM app.read_case_learning_evidence($1::uuid, $2::uuid)",
      "SELECT app.ingest_case_learning_contribution($1::uuid, $2::uuid, $3::jsonb, $4, $5, $6) AS status",
      "COMMIT"
    ]);
    const ingestion = mock.calls[6]?.values;
    expect(ingestion?.[0]).toBe(tenantId);
    expect(ingestion?.[1]).toBe(caseId);
    expect(JSON.parse(String(ingestion?.[2]))).toEqual({
      jurisdictionCode: "JO",
      serviceKey: "fullColor",
      catalogVersion: "elgon-catalog-v1",
      startingLevelBand: "4-6",
      observedMonth: "2026-11",
      targetResult: "metTarget",
      evenness: "even"
    });
    expect(ingestion?.[3]).toMatch(/^[0-9a-f]{64}$/);
    expect(ingestion?.[4]).toBe("a".repeat(64));
    expect(ingestion?.[5]).toBe("learning-ingestion-v1");
    expect(mock.release).toHaveBeenCalledOnce();
  });

  it("preserves a retryable pending-quality-review result from the database", async () => {
    const mock = createPool("awaiting_review");
    await expect(ingestServiceCase(
      mock.pool, "verified-subject", tenantId, caseId,
      "learning-ingestion-key-pending", "c".repeat(64), "learning-ingestion-v1"
    )).resolves.toBe("awaiting_review");
    expect(mock.calls[6]?.query).toContain("app.ingest_case_learning_contribution");
    expect(mock.release).toHaveBeenCalledOnce();
  });

  it("records a withheld outcome when domain validation cannot build a candidate", async () => {
    const mock = createPool("withheld", { ...evidence, has_photo_references: true });
    await expect(ingestServiceCase(
      mock.pool, "verified-subject", tenantId, caseId,
      "learning-ingestion-key-0002", "b".repeat(64), "learning-ingestion-v1"
    )).resolves.toBe("withheld");
    expect(mock.calls[6]?.values?.[2]).toBeNull();
  });
});
