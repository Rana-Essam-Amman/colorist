import type { Pool } from "pg";

export type MembershipRole = "owner" | "admin" | "colorist" | "assistant" | "viewer";

export interface TenantMembership {
  tenantId: string;
  tenantName: string;
  role: MembershipRole;
}

interface MembershipRow {
  tenant_id: string;
  tenant_name: string;
  role: MembershipRole;
}

export async function resolveMemberships(
  pool: Pool,
  subject: string
): Promise<TenantMembership[]> {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    await client.query("SELECT set_config('app.user_subject', $1, true)", [subject]);
    await client.query("SET LOCAL ROLE colorist_api_runtime");
    await client.query("SET LOCAL ROLE colorist_membership_resolver");

    const result = await client.query<MembershipRow>(
      `SELECT membership.tenant_id::text,
              tenant.name AS tenant_name,
              membership.role
       FROM app.tenant_memberships AS membership
       INNER JOIN app.tenants AS tenant
         ON tenant.id = membership.tenant_id
       WHERE membership.user_subject = $1
         AND membership.status = 'active'
         AND tenant.status = 'active'
       ORDER BY tenant.name ASC`,
      [subject]
    );

    await client.query("COMMIT");

    return result.rows.map((row) => ({
      tenantId: row.tenant_id,
      tenantName: row.tenant_name,
      role: row.role
    }));
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch {
      // Preserve the original failure; the pool discards broken clients as needed.
    }
    throw error;
  } finally {
    client.release();
  }
}
