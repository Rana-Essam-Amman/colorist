import type { Pool } from "pg";
import { beginTenantTransaction } from "./tenant-transaction.js";
import type {
  LearningQualityReviewDecision,
  LearningQualityReviewResult
} from "./learning-quality-review-contracts.js";

export async function recordCaseLearningQualityReview(
  pool: Pool,
  subject: string,
  tenantId: string,
  caseId: string,
  decision: LearningQualityReviewDecision,
  reviewVersion: string,
  idempotencyKey: string,
  requestFingerprint: string
): Promise<LearningQualityReviewResult> {
  const client = await beginTenantTransaction(pool, subject, tenantId);
  try {
    const result = await client.query<{ status: LearningQualityReviewResult }>(
      "SELECT app.record_case_learning_quality_review($1::uuid, $2::uuid, $3, $4, $5, $6) AS status",
      [tenantId, caseId, decision, reviewVersion, idempotencyKey, requestFingerprint]
    );
    const status = result.rows[0]?.status;
    if (!status || !["created", "replayed", "conflict", "not_found"].includes(status)) {
      throw new Error("invalid_learning_quality_review_result");
    }
    await client.query("COMMIT");
    return status;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch {
      // Preserve the original failure.
    }
    throw error;
  } finally {
    client.release();
  }
}
