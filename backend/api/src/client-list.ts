import type { Pool } from "pg";
import { beginTenantTransaction } from "./tenant-transaction.js";

export interface ClientSummaryCursor {
  lastSeenAt: string;
  clientRef: string;
}

export interface ClientSummary {
  clientRef: string;
  serviceCount: number;
  firstServiceAt: string;
  lastServiceAt: string;
}

export interface ClientDirectoryPage {
  clients: ClientSummary[];
  nextCursor: string | null;
}

interface ClientSummaryRow extends ClientSummary {
  lastSeenCursor: string;
}

const clientRefPattern = /^[A-Za-z0-9._:-]{8,120}$/;
const timestampPattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/;

export function parseClientSummaryCursor(value: string): ClientSummaryCursor | null {
  if (value.length < 32 || value.length > 400 || !/^[A-Za-z0-9_-]+$/.test(value)) return null;
  try {
    const decoded = Buffer.from(value, "base64url").toString("utf8");
    if (Buffer.from(decoded, "utf8").toString("base64url") !== value) return null;
    const separator = decoded.indexOf("|");
    if (separator < 1) return null;
    const lastSeenAt = decoded.slice(0, separator);
    const clientRef = decoded.slice(separator + 1);
    if (!timestampPattern.test(lastSeenAt) || !clientRefPattern.test(clientRef)) return null;
    const parsed = new Date(`${lastSeenAt.slice(0, 23)}Z`);
    if (!Number.isFinite(parsed.getTime()) || parsed.toISOString() !== `${lastSeenAt.slice(0, 23)}Z`) {
      return null;
    }
    return { lastSeenAt, clientRef };
  } catch {
    return null;
  }
}

function encodeCursor(row: ClientSummaryRow): string {
  return Buffer.from(`${row.lastSeenCursor}|${row.clientRef}`, "utf8").toString("base64url");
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
         to_char(min(created_at) AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS "firstServiceAt",
         to_char(max(created_at) AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS "lastServiceAt",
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
      clients: pageRows.map(({ clientRef, serviceCount, firstServiceAt, lastServiceAt }) => ({
        clientRef, serviceCount, firstServiceAt, lastServiceAt
      })),
      nextCursor: hasMore && lastRow ? encodeCursor(lastRow) : null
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
