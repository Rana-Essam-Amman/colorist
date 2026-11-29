import { createHash } from "node:crypto";
import type { Pool } from "pg";
import { beginTenantTransaction } from "./tenant-transaction.js";

export type RetentionDeletionStatus =
  | "deleted"
  | "replayed"
  | "already_deleted"
  | "conflict"
  | "not_found";

export async function deleteServiceCaseForRetention(
  pool: Pool,
  subject: string,
  tenantId: string,
  caseId: string,
  idempotencyKey: string,
  requestFingerprint: string
): Promise<RetentionDeletionStatus> {
  const client = await beginTenantTransaction(pool, subject, tenantId);
  try {
    const deletionKeyHash = createHash("sha256").update(idempotencyKey).digest("hex");
    const result = await client.query<{ status: RetentionDeletionStatus }>(
      `SELECT app.delete_service_case_for_retention(
         $1::uuid, $2::uuid, $3, $4
       ) AS status`,
      [tenantId, caseId, deletionKeyHash, requestFingerprint]
    );
    const status = result.rows[0]?.status;
    if (!status || ![
      "deleted", "replayed", "already_deleted", "conflict", "not_found"
    ].includes(status)) {
      throw new Error("invalid_retention_deletion_result");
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
