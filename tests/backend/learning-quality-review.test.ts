import type { Pool } from "pg";
import { describe, expect, it, vi } from "vitest";
import { recordCaseLearningQualityReview } from "../../backend/api/src/learning-quality-review-write.js";

const tenantId = "11111111-1111-4111-8111-111111111111";
const caseId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

function createPool(status: string, failOn?: string) {
  const calls: { query: string; values: readonly unknown[] | undefined }[] = [];
  const release = vi.fn();
  const client = {
    query: async <Row extends Record<string, unknown>>(
      query: string,
      values?: readonly unknown[]
    ): Promise<{ rows: Row[] }> => {
      calls.push({ query, values });
      if (failOn && query.includes(failOn)) throw new Error("database failure");
      return { rows: query.includes("record_case_learning_quality_review")
        ? [{ status } as unknown as Row] : [] };
    },
    release
  };
  return { pool: { connect: async () => client } as unknown as Pool, calls, release };
}

describe("case learning quality review database adapter", () => {
  it("uses verified transaction context and the narrow database function", async () => {
    const pool = createPool("created");
    await expect(recordCaseLearningQualityReview(
      pool.pool, "verified-subject", tenantId, caseId, "approved",
      "quality-review-v1", "quality-review-key-0001", "a".repeat(64)
    )).resolves.toBe("created");
    expect(pool.calls.map((call) => call.query)).toEqual([
      "BEGIN",
      "SELECT set_config('app.user_subject', $1, true)",
      "SELECT set_config('app.tenant_id', $1, true)",
      "SET LOCAL ROLE colorist_api_runtime",
      "SELECT app.record_case_learning_quality_review($1::uuid, $2::uuid, $3, $4, $5, $6) AS status",
      "COMMIT"
    ]);
    expect(pool.calls[4]?.values).toEqual([
      tenantId, caseId, "approved", "quality-review-v1",
      "quality-review-key-0001", "a".repeat(64)
    ]);
    expect(pool.release).toHaveBeenCalledOnce();
  });

  it("rolls back and releases on database failure", async () => {
    const pool = createPool("created", "record_case_learning_quality_review");
    await expect(recordCaseLearningQualityReview(
      pool.pool, "verified-subject", tenantId, caseId, "blocked",
      "quality-review-v1", "quality-review-key-0002", "b".repeat(64)
    )).rejects.toThrow("database failure");
    expect(pool.calls.at(-1)?.query).toBe("ROLLBACK");
    expect(pool.release).toHaveBeenCalledOnce();
  });
});
