import type { Pool, PoolClient } from "pg";
import { describe, expect, it, vi } from "vitest";
import { listServiceCases, parseServiceCaseCursor } from "../../backend/api/src/case-list.js";

const tenantId = "11111111-1111-4111-8111-111111111111";
const firstId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const secondId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const createdAt = "2026-11-29T12:00:00.123Z";
const cursorCreatedAt = "2026-11-29T12:00:00.123456Z";

const firstRow = {
  id: firstId, tenant_id: tenantId, client_ref: "client-ref-000001",
  service_key: "hair-color", case_version: 1, created_at: createdAt,
  created_at_cursor: cursorCreatedAt
};
const secondRow = { ...firstRow, id: secondId, created_at: "2026-11-28T12:00:00.000Z", created_at_cursor: "2026-11-28T12:00:00.000000Z" };

describe("tenant case history query", () => {
  it("uses tenant-scoped keyset pagination and returns a next cursor", async () => {
    const query = vi.fn(async (sql: string) => {
      if (sql.includes("FROM app.service_cases")) return { rows: [firstRow, secondRow] };
      if (sql.includes("FROM app.case_consent_events")) {
        return {
          rows: [{
            case_id: firstId, scope: "salon_record", decision: "granted",
            policy_version: "test-v1", decided_at: createdAt
          }]
        };
      }
      return { rows: [] };
    });
    const release = vi.fn();
    const client = { query, release } as unknown as PoolClient;
    const pool = { connect: vi.fn(async () => client) } as unknown as Pool;

    const result = await listServiceCases(pool, "verified-subject", tenantId, 1, null);

    expect(result.cases).toHaveLength(1);
    expect(result.cases[0]).toEqual({
      id: firstId, tenantId, clientRef: "client-ref-000001",
      serviceKey: "hair-color", caseVersion: 1, createdAt,
      consents: [{
        scope: "salon_record", decision: "granted",
        policyVersion: "test-v1", decidedAt: createdAt
      }]
    });
    expect(result.nextCursor).toBe(Buffer.from(`${cursorCreatedAt}|${firstId}`).toString("base64url"));
    const listSql = query.mock.calls.find(([sql]) => sql.includes("FROM app.service_cases"))?.[0] ?? "";
    expect(listSql).toContain("client_ref, service_key, case_version, created_at");
    expect(listSql).not.toMatch(/\b(diagnosis|planned_snapshot|actual_work|observed_result)\b/);
    expect(query).toHaveBeenCalledWith(
      expect.stringContaining("ORDER BY created_at DESC, id DESC"),
      [tenantId, null, null, 2]
    );
    expect(query).toHaveBeenCalledWith(
      expect.stringContaining("case_id = ANY($2::uuid[])"),
      [tenantId, [firstId]]
    );
    expect(query).toHaveBeenCalledWith("COMMIT");
    expect(release).toHaveBeenCalledOnce();
  });

  it("accepts only canonical timestamp and UUID cursors", () => {
    const valid = Buffer.from(`${cursorCreatedAt}|${firstId}`).toString("base64url");
    expect(parseServiceCaseCursor(valid)).toEqual({ createdAt: cursorCreatedAt, id: firstId });
    expect(parseServiceCaseCursor("not-a-cursor")).toBeNull();
    const millisecondCursor = Buffer.from(`${createdAt}|${firstId}`).toString("base64url");
    expect(parseServiceCaseCursor(millisecondCursor)).toBeNull();
    expect(parseServiceCaseCursor(Buffer.from("yesterday|not-a-uuid").toString("base64url"))).toBeNull();
    expect(parseServiceCaseCursor(`${valid}=`)).toBeNull();
  });
});
