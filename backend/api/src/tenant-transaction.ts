import type { Pool, PoolClient } from "pg";

/** Establish a short-lived, verified tenant context on one pooled connection. */
export async function beginTenantTransaction(
  pool: Pool,
  subject: string,
  tenantId: string
): Promise<PoolClient> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT set_config('app.user_subject', $1, true)", [subject]);
    await client.query("SELECT set_config('app.tenant_id', $1, true)", [tenantId]);
    await client.query("SET LOCAL ROLE colorist_api_runtime");
    return client;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch {
      // Preserve the original failure.
    }
    client.release();
    throw error;
  }
}
