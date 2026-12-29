import { randomUUID } from "node:crypto";
import type { Pool } from "pg";
import type { CaseConsentDecision } from "./case-contracts.js";
import { beginTenantTransaction } from "./tenant-transaction.js";

export async function appendConsentEvent(
  pool: Pool,
  subject: string,
  tenantId: string,
  caseId: string,
  decision: CaseConsentDecision,
  idempotencyKey: string,
  requestFingerprint: string,
  policyVersion: string
): Promise<"created" | "replayed" | "conflict"> {
  const client = await beginTenantTransaction(pool, subject, tenantId);
  try {
    const inserted = await client.query(
      `INSERT INTO app.case_consent_events (
         id, tenant_id, case_id, scope, decision, policy_version,
         actor_user_subject, decided_at, idempotency_key, request_fingerprint
       ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5, $6, $7, now(), $8, $9)
       ON CONFLICT (tenant_id, idempotency_key) DO NOTHING
       RETURNING id`,
      [
        randomUUID(), tenantId, caseId, decision.scope, decision.decision,
        policyVersion, subject, idempotencyKey, requestFingerprint
      ]
    );

    if (inserted.rows.length === 0) {
      const existing = await client.query<{ request_fingerprint: string }>(
        `SELECT request_fingerprint FROM app.case_consent_events
         WHERE tenant_id = $1::uuid AND idempotency_key = $2
         LIMIT 1`,
        [tenantId, idempotencyKey]
      );
      const same = existing.rows[0]?.request_fingerprint === requestFingerprint;
      await client.query("COMMIT");
      return same ? "replayed" : "conflict";
    }

    await client.query(
      `INSERT INTO audit.events (
         id, tenant_id, actor_user_subject, action, object_type, object_ref, outcome
       ) VALUES ($1::uuid, $2::uuid, $3, 'consent.decision_recorded', 'service_case', $4, 'success')`,
      [randomUUID(), tenantId, subject, caseId]
    );
    await client.query("COMMIT");
    return "created";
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
