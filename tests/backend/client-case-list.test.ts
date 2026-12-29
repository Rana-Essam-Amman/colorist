import type { Pool, PoolClient } from "pg";
import { describe, expect, it, vi } from "vitest";
import { listClientServiceCases } from "../../backend/api/src/client-case-list.js";

const tenantId = "11111111-1111-4111-8111-111111111111";
const clientRef = "client-ref-000001";
const caseId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const createdAt = "2026-11-29T12:00:00.000Z";
const cursorTimestamp = "2026-11-29T12:00:00.123456Z";

describe("tenant-scoped client service history", () => {
  it("filters by tenant and exact client reference with bounded keyset pagination", async () => {
    const row = {
      id: caseId, tenant_id: tenantId, client_ref: clientRef,
      service_key: "hair-color", case_version: 2, created_at: createdAt,
      created_at_cursor: cursorTimestamp
    };
    const consent = {
      case_id: caseId, scope: "salon_record", decision: "granted",
      policy_version: "test-v1", decided_at: createdAt
    };
    const query = vi.fn(async (sql: string, _values?: unknown[]) => {
      if (sql.includes("FROM app.service_cases")) return { rows: [row, { ...row, id: "00000000-0000-4000-8000-000000000001" }] };
      if (sql.includes("FROM app.case_consent_events")) return { rows: [consent] };
      return { rows: [] };
    });
    const release = vi.fn();
    const client = { query, release } as unknown as PoolClient;
    const pool = { connect: vi.fn(async () => client) } as unknown as Pool;

    const result = await listClientServiceCases(pool, "verified-subject", tenantId, clientRef, 1, null);

    expect(result.cases).toEqual([{
      id: caseId, tenantId, clientRef, serviceKey: "hair-color", caseVersion: 2,
      createdAt, consents: [{
        scope: "salon_record", decision: "granted",
        policyVersion: "test-v1", decidedAt: createdAt
      }]
    }]);
    expect(result.nextCursor).toBe(Buffer.from(`${cursorTimestamp}|${caseId}`).toString("base64url"));
    const listCall = query.mock.calls.find(([sql]) => sql.includes("FROM app.service_cases"));
    expect(listCall?.[0]).toContain("tenant_id = $1::uuid AND client_ref = $2");
    expect(listCall?.[1]).toEqual([tenantId, clientRef, null, null, 2]);
    expect(query).toHaveBeenCalledWith(expect.stringContaining("SET LOCAL ROLE colorist_api_runtime"));
    expect(query).toHaveBeenCalledWith("COMMIT");
    expect(release).toHaveBeenCalledOnce();
  });

  it("rolls back and releases the connection when a client history query fails", async () => {
    const query = vi.fn(async (sql: string, _values?: unknown[]) => {
      if (sql.includes("FROM app.service_cases")) throw new Error("private query failure");
      return { rows: [] };
    });
    const release = vi.fn();
    const client = { query, release } as unknown as PoolClient;
    const pool = { connect: vi.fn(async () => client) } as unknown as Pool;

    await expect(listClientServiceCases(pool, "verified-subject", tenantId, clientRef, 20, null))
      .rejects.toThrow("private query failure");
    expect(query).toHaveBeenCalledWith("ROLLBACK");
    expect(release).toHaveBeenCalledOnce();
  });
});
