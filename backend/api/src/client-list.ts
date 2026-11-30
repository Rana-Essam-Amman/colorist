import type { Pool } from "pg";
import { beginTenantTransaction } from "./tenant-transaction.js";
import { encodeClientSummaryCursor, type ClientSummaryCursor } from "./client-cursor.js";

export interface ClientSummary {
  clientRef: string;
  serviceCount: number;
  firstRecordedAt: string;
  lastRecordedAt: string;
}

export interface ClientDirectoryPage {
  clients: ClientSummary[];
  nextCursor: string | null;
}

interface ClientSummaryRow extends ClientSummary {
  lastSeenCursor: string;
}

/** Return a tenant-scoped, pseudonymous directory derived only from retained service cases. */
export async function listTenantClients(
  pool: Pool,
  subject: string,
  tenantId: string,
  limit: number,
  cursor: ClientSummaryCursor | null
): Promise<ClientDirectoryPage> {
  const client = await beginTenantTransaction(pool, subject, tenantId);
  try {
    const result = await client.query<ClientSummaryRow>(
      `SELECT client_ref AS "clientRef",
         count(*)::int AS "serviceCount",
         to_char(min(created_at) AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS "firstRecordedAt",
         to_char(max(created_at) AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS "lastRecordedAt",
         to_char(max(created_at) AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS "lastSeenCursor"
       FROM app.service_cases
       WHERE tenant_id = $1::uuid
       GROUP BY client_ref
       HAVING $2::timestamptz IS NULL
         OR max(created_at) < $2::timestamptz
         OR (max(created_at) = $2::timestamptz AND client_ref > $3)
       ORDER BY max(created_at) DESC, client_ref ASC
       LIMIT $4`,
      [tenantId, cursor?.lastSeenAt ?? null, cursor?.clientRef ?? null, limit + 1]
    );
    const hasMore = result.rows.length > limit;
    const pageRows = result.rows.slice(0, limit);
    const lastRow = pageRows[pageRows.length - 1];
    await client.query("COMMIT");
    return {
      clients: pageRows.map(({ clientRef, serviceCount, firstRecordedAt, lastRecordedAt }) => ({
        clientRef, serviceCount, firstRecordedAt, lastRecordedAt
      })),
      nextCursor: hasMore && lastRow ? encodeClientSummaryCursor(lastRow.lastSeenCursor, lastRow.clientRef) : null
    };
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
