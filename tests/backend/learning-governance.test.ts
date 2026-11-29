import type { Pool } from "pg";
import { describe, expect, it, vi } from "vitest";
import { readTenantLearningGovernance } from "../../backend/api/src/learning-governance-read.js";
import {
  recordTenantLearningJurisdiction, recordTenantLearningParticipation
} from "../../backend/api/src/learning-governance-write.js";

const tenantId = "11111111-1111-4111-8111-111111111111";

interface QueryCall {
  query: string;
  values: readonly unknown[] | undefined;
}

function createPool(rows: Record<string, unknown>[], failOn?: string) {
  const calls: QueryCall[] = [];
  const release = vi.fn();
  const client = {
    query: async <Row extends Record<string, unknown>>(
      query: string,
      values?: readonly unknown[]
    ): Promise<{ rows: Row[] }> => {
      calls.push({ query, values });
      if (failOn && query.includes(failOn)) throw new Error("database failure");
      return { rows: rows as Row[] };
    },
    release
  };
  return {
    pool: { connect: async () => client } as unknown as Pool,
    calls,
    release
  };
}

describe("tenant learning governance database adapter", () => {
  it("uses verified transaction context and maps only the minimal read projection", async () => {
    const pool = createPool([{
      participation_decision: "granted",
      participation_agreement_version: "agreement-v1",
      participation_decided_at: "2026-11-29T12:00:00.000Z",
      jurisdiction_code: "JO",
      jurisdiction_declared_at: "2026-11-29T12:05:00.000Z",
      jurisdiction_approval_decision: "approved",
      jurisdiction_approval_version: "jo-v1",
      jurisdiction_approval_effective_at: "2026-11-01T00:00:00.000Z",
      jurisdiction_approval_recorded_at: "2026-11-29T12:10:00.000Z",
      approval_reference: "operator-private-reference"
    }]);
    const result = await readTenantLearningGovernance(pool.pool, "verified-subject", tenantId);
    expect(result).toEqual({
      participation: {
        decision: "granted",
        agreementVersion: "agreement-v1",
        decidedAt: "2026-11-29T12:00:00.000Z"
      },
      jurisdiction: {
        code: "JO",
        declaredAt: "2026-11-29T12:05:00.000Z",
        approval: {
          decision: "approved",
          version: "jo-v1",
          effectiveAt: "2026-11-01T00:00:00.000Z",
          recordedAt: "2026-11-29T12:10:00.000Z"
        }
      }
    });
    expect(pool.calls.map((call) => call.query)).toEqual([
      "BEGIN",
      "SELECT set_config('app.user_subject', $1, true)",
      "SELECT set_config('app.tenant_id', $1, true)",
      "SET LOCAL ROLE colorist_api_runtime",
      "SELECT * FROM app.read_tenant_learning_governance($1::uuid)",
      "COMMIT"
    ]);
    expect(pool.calls[4]?.values).toEqual([tenantId]);
    expect(pool.release).toHaveBeenCalledOnce();
  });

  it("returns null when the database function hides an inaccessible tenant", async () => {
    const pool = createPool([]);
    await expect(
      readTenantLearningGovernance(pool.pool, "verified-subject", tenantId)
    ).resolves.toBeNull();
    expect(pool.calls.at(-1)?.query).toBe("COMMIT");
  });

  it("calls the participation function with the server-selected agreement version", async () => {
    const pool = createPool([{ status: "created" }]);
    await expect(recordTenantLearningParticipation(
      pool.pool, "verified-subject", tenantId, "granted", "agreement-v3",
      "learning-participation-key-01", "a".repeat(64)
    )).resolves.toBe("created");
    expect(pool.calls[4]).toEqual({
      query: "SELECT app.record_tenant_learning_participation($1::uuid, $2, $3, $4, $5) AS status",
      values: [
        tenantId, "granted", "agreement-v3",
        "learning-participation-key-01", "a".repeat(64)
      ]
    });
  });

  it("passes jurisdiction clear as null without exposing approval writes", async () => {
    const pool = createPool([{ status: "replayed" }]);
    await expect(recordTenantLearningJurisdiction(
      pool.pool, "verified-subject", tenantId, null,
      "learning-jurisdiction-key-01", "b".repeat(64)
    )).resolves.toBe("replayed");
    expect(pool.calls[4]).toEqual({
      query: "SELECT app.record_tenant_learning_jurisdiction($1::uuid, $2, $3, $4) AS status",
      values: [tenantId, null, "learning-jurisdiction-key-01", "b".repeat(64)]
    });
  });

  it("rolls back and releases the connection on a database error", async () => {
    const pool = createPool([], "app.record_tenant_learning_participation");
    await expect(recordTenantLearningParticipation(
      pool.pool, "verified-subject", tenantId, "denied", "agreement-v1",
      "learning-participation-key-02", "c".repeat(64)
    )).rejects.toThrow("database failure");
    expect(pool.calls.map((call) => call.query).at(-1)).toBe("ROLLBACK");
    expect(pool.release).toHaveBeenCalledOnce();
  });
});
