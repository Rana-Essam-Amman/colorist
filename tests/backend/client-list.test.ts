import type { Pool, PoolClient } from "pg";
import { describe, expect, it, vi } from "vitest";
import { listTenantClients } from "../../backend/api/src/client-list.js";
import { parseClientSummaryCursor } from "../../backend/api/src/client-cursor.js";

const tenantId = "11111111-1111-4111-8111-111111111111";
const lastSeenAt = "2026-11-29T12:00:00.123456Z";
const row = {
  clientRef: "client-ref-000001",
  serviceCount: 3,
  firstRecordedAt: "2026-11-20T12:00:00.000000Z",
  lastRecordedAt: lastSeenAt,
  lastSeenCursor: lastSeenAt
};

describe("tenant pseudonymous client directory", () => {
  it("uses a tenant transaction and stable keyset ordering", async () => {
    const query = vi.fn(async (sql: string) =>
      sql.includes("FROM app.service_cases") ? { rows: [row, { ...row, clientRef: "client-ref-000002" }] } : { rows: [] }
    );
    const release = vi.fn();
    const client = { query, release } as unknown as PoolClient;
    const pool = { connect: vi.fn(async () => client) } as unknown as Pool;

    const result = await listTenantClients(pool, "verified-subject", tenantId, 1, null);

    expect(result.clients).toEqual([{
      clientRef: row.clientRef,
      serviceCount: 3,
      firstRecordedAt: row.firstRecordedAt,
      lastRecordedAt: row.lastRecordedAt
    }]);
    expect(result.nextCursor).toBe(
      Buffer.from(`${lastSeenAt}|${row.clientRef}`).toString("base64url")
    );
    expect(query).toHaveBeenCalledWith(
      expect.stringContaining("GROUP BY client_ref"),
      [tenantId, null, null, 2]
    );
    expect(query).toHaveBeenCalledWith(
      expect.stringContaining("SET LOCAL ROLE colorist_api_runtime")
    );
    expect(query).toHaveBeenCalledWith("COMMIT");
    expect(release).toHaveBeenCalledOnce();
  });

  it("validates canonical cursors and rejects unsafe client references", () => {
    const valid = Buffer.from(`${lastSeenAt}|client-ref-000001`).toString("base64url");
    expect(parseClientSummaryCursor(valid)).toEqual({
      lastSeenAt,
      clientRef: "client-ref-000001"
    });
    expect(parseClientSummaryCursor("not-a-cursor")).toBeNull();
    expect(parseClientSummaryCursor(
      Buffer.from(`${lastSeenAt}|client name`).toString("base64url")
    )).toBeNull();
    expect(parseClientSummaryCursor(
      Buffer.from("2026-11-29T12:00:00.123Z|client-ref-000001").toString("base64url")
    )).toBeNull();
  });

  it("rolls back and releases the connection when the query fails", async () => {
    const query = vi.fn(async (sql: string) => {
      if (sql.includes("FROM app.service_cases")) throw new Error("private query failure");
      return { rows: [] };
    });
    const release = vi.fn();
    const client = { query, release } as unknown as PoolClient;
    const pool = { connect: vi.fn(async () => client) } as unknown as Pool;

    await expect(listTenantClients(pool, "verified-subject", tenantId, 20, null))
      .rejects.toThrow("private query failure");
    expect(query).toHaveBeenCalledWith("ROLLBACK");
    expect(release).toHaveBeenCalledOnce();
  });
});
