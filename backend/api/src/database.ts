import { randomUUID } from "node:crypto";
import type { Pool } from "pg";

export type MembershipRole = "owner" | "admin" | "colorist" | "assistant" | "viewer";

export interface TenantMembership {
  tenantId: string;
  tenantName: string;
  role: MembershipRole;
}

export interface CaseConsentDecision {
  scope: "salon_record" | "secondary_learning" | "photography";
  decision: "granted" | "denied" | "revoked";
}

export interface CreateServiceCaseInput {
  clientRef: string;
  serviceKey: string;
  schemaVersion: number;
  diagnosis: Record<string, unknown>;
  plannedSnapshot: Record<string, unknown>;
  actualWork: Record<string, unknown>;
  observedResult: Record<string, unknown>;
  consents: readonly CaseConsentDecision[];
}

export interface StoredServiceCase {
  id: string;
  tenantId: string;
  clientRef: string;
  serviceKey: string;
  schemaVersion: number;
  caseVersion: number;
  diagnosis: Record<string, unknown>;
  plannedSnapshot: Record<string, unknown>;
  actualWork: Record<string, unknown>;
  observedResult: Record<string, unknown>;
  createdAt: string;
  consents: readonly {
    scope: CaseConsentDecision["scope"];
    decision: CaseConsentDecision["decision"];
    policyVersion: string;
    decidedAt: string;
  }[];
}

interface MembershipRow {
  tenant_id: string;
  tenant_name: string;
  role: MembershipRole;
}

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

export async function resolveMemberships(pool: Pool, subject: string): Promise<TenantMembership[]> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT set_config('app.user_subject', $1, true)", [subject]);
    await client.query("SET LOCAL ROLE colorist_api_runtime");
    await client.query("SET LOCAL ROLE colorist_membership_resolver");
    const result = await client.query<MembershipRow>(
      `SELECT membership.tenant_id::text, tenant.name AS tenant_name, membership.role
       FROM app.tenant_memberships AS membership
       INNER JOIN app.tenants AS tenant ON tenant.id = membership.tenant_id
       WHERE membership.user_subject = $1
         AND membership.status = 'active'
         AND tenant.status = 'active'
       ORDER BY tenant.name ASC`,
      [subject]
    );
    await client.query("COMMIT");
    return result.rows.map((row) => ({
      tenantId: row.tenant_id, tenantName: row.tenant_name, role: row.role
    }));
  } catch (error) {
    try { await client.query("ROLLBACK"); } catch { /* Preserve original error. */ }
    throw error;
  } finally {
    client.release();
  }
}

export async function resolveTenantMembership(
  pool: Pool, subject: string, tenantId: string
): Promise<TenantMembership | null> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT set_config('app.user_subject', $1, true)", [subject]);
    await client.query("SELECT set_config('app.tenant_id', $1, true)", [tenantId]);
    await client.query("SET LOCAL ROLE colorist_api_runtime");
    const result = await client.query<MembershipRow>(
      `SELECT membership.tenant_id::text, tenant.name AS tenant_name, membership.role
       FROM app.tenant_memberships AS membership
       INNER JOIN app.tenants AS tenant ON tenant.id = membership.tenant_id
       WHERE membership.tenant_id = $1::uuid
         AND membership.user_subject = $2
         AND membership.status = 'active'
         AND tenant.status = 'active'
       LIMIT 1`,
      [tenantId, subject]
    );
    await client.query("COMMIT");
    const row = result.rows[0];
    return row ? { tenantId: row.tenant_id, tenantName: row.tenant_name, role: row.role } : null;
  } catch (error) {
    try { await client.query("ROLLBACK"); } catch { /* Preserve original error. */ }
    throw error;
  } finally {
    client.release();
  }
}

async function beginTenantTransaction(
  pool: Pool, subject: string, tenantId: string
) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT set_config('app.user_subject', $1, true)", [subject]);
    await client.query("SELECT set_config('app.tenant_id', $1, true)", [tenantId]);
    await client.query("SET LOCAL ROLE colorist_api_runtime");
    return client;
  } catch (error) {
    try { await client.query("ROLLBACK"); } catch { /* Preserve original error. */ }
    client.release();
    throw error;
  }
}

function mapStoredCase(row: CaseRow, consents: ConsentRow[]): StoredServiceCase {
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

async function readConsents(client: Awaited<ReturnType<Pool["connect"]>>, tenantId: string, caseId: string) {
  const result = await client.query<ConsentRow>(
    `SELECT DISTINCT ON (scope) scope, decision, policy_version, decided_at
     FROM app.case_consent_events
     WHERE tenant_id = $1::uuid AND case_id = $2::uuid
     ORDER BY scope, recorded_at DESC, id DESC`,
    [tenantId, caseId]
  );
  return result.rows;
}

export async function createServiceCase(
  pool: Pool,
  subject: string,
  tenantId: string,
  input: CreateServiceCaseInput,
  idempotencyKey: string,
  requestFingerprint: string,
  policyVersion: string
): Promise<{ kind: "created" | "replayed" | "conflict"; record: StoredServiceCase | null }> {
  const client = await beginTenantTransaction(pool, subject, tenantId);
  try {
    const caseId = randomUUID();
    const inserted = await client.query<CaseRow>(
      `INSERT INTO app.service_cases (
         id, tenant_id, client_ref, service_key, schema_version, case_version,
         diagnosis, planned_snapshot, actual_work, observed_result,
         created_by_user_subject, idempotency_key, request_fingerprint
       ) VALUES (
         $1::uuid, $2::uuid, $3, $4, $5, 1,
         $6::jsonb, $7::jsonb, $8::jsonb, $9::jsonb,
         $10, $11, $12
       )
       ON CONFLICT (tenant_id, idempotency_key)
         WHERE idempotency_key IS NOT NULL
       DO NOTHING
       RETURNING id::text, tenant_id::text, client_ref, service_key, schema_version,
         case_version, diagnosis, planned_snapshot, actual_work, observed_result, created_at`,
      [
        caseId, tenantId, input.clientRef, input.serviceKey, input.schemaVersion,
        JSON.stringify(input.diagnosis), JSON.stringify(input.plannedSnapshot),
        JSON.stringify(input.actualWork), JSON.stringify(input.observedResult),
        subject, idempotencyKey, requestFingerprint
      ]
    );

    if (inserted.rows.length === 0) {
      const existing = await client.query<CaseRow & { request_fingerprint: string }>(
        `SELECT id::text, tenant_id::text, client_ref, service_key, schema_version,
           case_version, diagnosis, planned_snapshot, actual_work, observed_result,
           created_at, request_fingerprint
         FROM app.service_cases
         WHERE tenant_id = $1::uuid AND idempotency_key = $2
         LIMIT 1`,
        [tenantId, idempotencyKey]
      );
      const row = existing.rows[0];
      if (!row) {
        await client.query("ROLLBACK");
        return { kind: "conflict", record: null };
      }
      if (row.request_fingerprint !== requestFingerprint) {
        await client.query("COMMIT");
        return { kind: "conflict", record: null };
      }
      const consents = await readConsents(client, tenantId, row.id);
      await client.query("COMMIT");
      return { kind: "replayed", record: mapStoredCase(row, consents) };
    }

    const row = inserted.rows[0];
    for (const consent of input.consents) {
      await client.query(
        `INSERT INTO app.case_consent_events (
           id, tenant_id, case_id, scope, decision, policy_version,
           actor_user_subject, decided_at, idempotency_key, request_fingerprint
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5, $6, $7, now(), $8, $9)`,
        [
          randomUUID(), tenantId, row.id, consent.scope, consent.decision,
          policyVersion, subject, `${idempotencyKey}:consent:${consent.scope}`,
          requestFingerprint
        ]
      );
    }
    await client.query(
      `INSERT INTO audit.events (
         id, tenant_id, actor_user_subject, action, object_type, object_ref, outcome
       ) VALUES ($1::uuid, $2::uuid, $3, 'service_case.created', 'service_case', $4, 'success')`,
      [randomUUID(), tenantId, subject, row.id]
    );
    const consents = await readConsents(client, tenantId, row.id);
    await client.query("COMMIT");
    return { kind: "created", record: mapStoredCase(row, consents) };
  } catch (error) {
    try { await client.query("ROLLBACK"); } catch { /* Preserve original error. */ }
    throw error;
  } finally {
    client.release();
  }
}

export async function getServiceCase(
  pool: Pool, subject: string, tenantId: string, caseId: string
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
    try { await client.query("ROLLBACK"); } catch { /* Preserve original error. */ }
    throw error;
  } finally {
    client.release();
  }
}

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
         WHERE tenant_id = $1::uuid AND idempotency_key = $2 LIMIT 1`,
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
    try { await client.query("ROLLBACK"); } catch { /* Preserve original error. */ }
    throw error;
  } finally {
    client.release();
  }
}
