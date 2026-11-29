import type { Pool, PoolClient } from "pg";
import type { CaseConsentDecision, StoredServiceCase } from "./case-contracts.js";
import { beginTenantTransaction } from "./tenant-transaction.js";

interface CaseRow {
  id: string;
  tenant_id: string;
  client_ref: string;
  service_key: string;
  schema_version: number;
  case_version: number;
  diagnosis: Record<string, unknown>;
  planned_snapshot: Record<string, unknown>;
  actual_work: Record<string, unknown>;
  observed_result: Record<string, unknown>;
  created_at: Date | string;
}

interface ConsentRow {
  scope: CaseConsentDecision["scope"];
  decision: CaseConsentDecision["decision"];
  policy_version: string;
  decided_at: Date | string;
}

export function mapStoredCase(row: CaseRow, consents: ConsentRow[]): StoredServiceCase {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    clientRef: row.client_ref,
    serviceKey: row.service_key,
    schemaVersion: row.schema_version,
    caseVersion: row.case_version,
    diagnosis: row.diagnosis,
    plannedSnapshot: row.planned_snapshot,
    actualWork: row.actual_work,
    observedResult: row.observed_result,
    createdAt: new Date(row.created_at).toISOString(),
    consents: consents.map((consent) => ({
      scope: consent.scope,
      decision: consent.decision,
      policyVersion: consent.policy_version,
      decidedAt: new Date(consent.decided_at).toISOString()
    }))
  };
}

export async function readConsents(client: PoolClient, tenantId: string, caseId: string) {
  const result = await client.query<ConsentRow>(
    `SELECT DISTINCT ON (scope) scope, decision, policy_version, decided_at
     FROM app.case_consent_events
     WHERE tenant_id = $1::uuid AND case_id = $2::uuid
     ORDER BY scope, recorded_at DESC, id DESC`,
    [tenantId, caseId]
  );
  const order: Record<CaseConsentDecision["scope"], number> = {
    salon_record: 0,
    secondary_learning: 1,
    photography: 2
  };
  return result.rows.sort((left, right) => order[left.scope] - order[right.scope]);
}

export async function getServiceCase(
  pool: Pool,
  subject: string,
  tenantId: string,
  caseId: string
): Promise<StoredServiceCase | null> {
  const client = await beginTenantTransaction(pool, subject, tenantId);
  try {
    const result = await client.query<CaseRow>(
      `SELECT id::text, tenant_id::text, client_ref, service_key, schema_version,
         case_version, diagnosis, planned_snapshot, actual_work, observed_result, created_at
       FROM app.service_cases
       WHERE tenant_id = $1::uuid AND id = $2::uuid
       LIMIT 1`,
      [tenantId, caseId]
    );
    const row = result.rows[0];
    if (!row) {
      await client.query("COMMIT");
      return null;
    }
    const consents = await readConsents(client, tenantId, caseId);
    await client.query("COMMIT");
    return mapStoredCase(row, consents);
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
