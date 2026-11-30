import type { Pool } from "pg";
import type { CaseConsentDecision, ServiceCaseSummary } from "./case-contracts.js";
import type { ServiceCaseCursor } from "./case-list.js";
import { beginTenantTransaction } from "./tenant-transaction.js";

interface CaseSummaryRow {
  id: string;
  tenant_id: string;
  client_ref: string;
  service_key: string;
  case_version: number;
  created_at: Date | string;
  created_at_cursor: string;
}

interface ConsentRow {
  case_id: string;
  scope: CaseConsentDecision["scope"];
  decision: CaseConsentDecision["decision"];
  policy_version: string;
  decided_at: Date | string;
}

function encodeCursor(row: CaseSummaryRow): string {
  return Buffer.from(`${row.created_at_cursor}|${row.id}`, "utf8").toString("base64url");
}

/** Return one client's minimized history within the verified tenant context. */
export async function listClientServiceCases(
  pool: Pool,
  subject: string,
  tenantId: string,
  clientRef: string,
  limit: number,
  cursor: ServiceCaseCursor | null
): Promise<{ cases: ServiceCaseSummary[]; nextCursor: string | null }> {
  const client = await beginTenantTransaction(pool, subject, tenantId);
  try {
    const result = await client.query<CaseSummaryRow>(
      `SELECT id::text, tenant_id::text, client_ref, service_key, case_version, created_at,
         to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS created_at_cursor
       FROM app.service_cases
       WHERE tenant_id = $1::uuid AND client_ref = $2
         AND ($3::timestamptz IS NULL OR (created_at, id) < ($3::timestamptz, $4::uuid))
       ORDER BY created_at DESC, id DESC
       LIMIT $5`,
      [tenantId, clientRef, cursor?.createdAt ?? null, cursor?.id ?? null, limit + 1]
    );
    const hasMore = result.rows.length > limit;
    const pageRows = result.rows.slice(0, limit);
    if (pageRows.length === 0) {
      await client.query("COMMIT");
      return { cases: [], nextCursor: null };
    }

    const caseIds = pageRows.map((row) => row.id);
    const consentResult = await client.query<ConsentRow>(
      `SELECT DISTINCT ON (case_id, scope)
         case_id::text, scope, decision, policy_version, decided_at
       FROM app.case_consent_events
       WHERE tenant_id = $1::uuid AND case_id = ANY($2::uuid[])
       ORDER BY case_id, scope, recorded_at DESC, id DESC`,
      [tenantId, caseIds]
    );
    const byCase = new Map<string, ConsentRow[]>();
    for (const consent of consentResult.rows) {
      const current = byCase.get(consent.case_id) ?? [];
      current.push(consent);
      byCase.set(consent.case_id, current);
    }
    const cases = pageRows.map((row): ServiceCaseSummary => ({
      id: row.id,
      tenantId: row.tenant_id,
      clientRef: row.client_ref,
      serviceKey: row.service_key,
      caseVersion: row.case_version,
      createdAt: new Date(row.created_at).toISOString(),
      consents: (byCase.get(row.id) ?? []).map((consent) => ({
        scope: consent.scope,
        decision: consent.decision,
        policyVersion: consent.policy_version,
        decidedAt: new Date(consent.decided_at).toISOString()
      }))
    }));
    const lastRow = pageRows[pageRows.length - 1];
    await client.query("COMMIT");
    return { cases, nextCursor: hasMore && lastRow ? encodeCursor(lastRow) : null };
  } catch (error) {
    try { await client.query("ROLLBACK"); } catch { /* Preserve the original failure. */ }
    throw error;
  } finally {
    client.release();
  }
}
