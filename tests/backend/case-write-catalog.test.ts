import type { Pool } from "pg";
import { describe, expect, it, vi } from "vitest";
import { createServiceCase } from "../../backend/api/src/case-write.js";
import type { CreateServiceCaseInput } from "../../backend/api/src/case-contracts.js";

const tenantId = "11111111-1111-4111-8111-111111111111";
const caseId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const input: CreateServiceCaseInput = {
  clientRef: "client-ref-000001",
  serviceKey: "hair-color",
  schemaVersion: 1,
  diagnosis: {},
  plannedSnapshot: {},
  actualWork: {},
  observedResult: {},
  consents: [
    { scope: "salon_record", decision: "granted" },
    { scope: "secondary_learning", decision: "denied" },
    { scope: "photography", decision: "denied" }
  ]
};

describe("service case catalog provenance", () => {
  it("persists the server-selected catalog version in the same case transaction", async () => {
    const calls: { query: string; values: readonly unknown[] | undefined }[] = [];
    const release = vi.fn();
    const client = {
      query: async <Row extends Record<string, unknown>>(
        query: string,
        values?: readonly unknown[]
      ): Promise<{ rows: Row[] }> => {
        calls.push({ query, values });
        if (query.includes("INSERT INTO app.service_cases")) {
          return { rows: [{
            id: caseId,
            tenant_id: tenantId,
            client_ref: input.clientRef,
            service_key: input.serviceKey,
            schema_version: input.schemaVersion,
            case_version: 1,
            diagnosis: input.diagnosis,
            planned_snapshot: input.plannedSnapshot,
            actual_work: input.actualWork,
            observed_result: input.observedResult,
            created_at: "2026-11-29T12:00:00.000Z"
          } as unknown as Row] };
        }
        if (query.includes("SELECT DISTINCT ON (scope)")) {
          return { rows: input.consents.map((consent) => ({
            scope: consent.scope,
            decision: consent.decision,
            policy_version: "consent-v1",
            decided_at: "2026-11-29T12:00:00.000Z"
          })) as unknown as Row[] };
        }
        return { rows: [] };
      },
      release
    };
    const pool = { connect: async () => client } as unknown as Pool;

    const result = await createServiceCase(
      pool, "verified-subject", tenantId, input, "elgon-catalog-v1",
      "case-create-key-0001", "a".repeat(64), "consent-v1"
    );

    expect(result.kind).toBe("created");
    const insert = calls.find((call) => call.query.includes("INSERT INTO app.service_cases"));
    expect(insert?.query).toContain("catalog_version");
    expect(insert?.values?.[5]).toBe("elgon-catalog-v1");
    expect(calls.at(-1)?.query).toBe("COMMIT");
    expect(release).toHaveBeenCalledOnce();
  });
});
