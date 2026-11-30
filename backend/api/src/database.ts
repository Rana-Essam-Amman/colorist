import type { Pool } from "pg";
import { beginTenantTransaction } from "./tenant-transaction.js";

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

/** Resolve active salon memberships before a tenant context has been selected. */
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
      tenantId: row.tenant_id,
      tenantName: row.tenant_name,
      role: row.role
    }));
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

/** Resolve a selected tenant using the verified subject and forced RLS. */
export async function resolveTenantMembership(
  pool: Pool,
  subject: string,
  tenantId: string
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
    return row ? {
      tenantId: row.tenant_id,
      tenantName: row.tenant_name,
      role: row.role
    } : null;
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


export type TenantCatalogMappingBasis =
  | "manufacturer_confirmation"
  | "regulatory_confirmation"
  | "project_owner_attestation";

export interface TenantCatalogContext {
  tenantId: string;
  marketCode: string;
  brandId: string;
  productLineId: string;
  sourceMarketCode: string;
  applicabilityId: string;
  catalogDatasetId: string;
  catalogVersion: string;
  mappingBasis: TenantCatalogMappingBasis;
  mappingReference: string;
  effectiveFrom: string;
  effectiveUntil: string | null;
}

interface TenantCatalogContextRow {
  tenant_id: string;
  market_code: string;
  brand_id: string;
  product_line_id: string;
  source_market_code: string;
  applicability_id: string;
  catalog_dataset_id: string;
  catalog_version: string;
  mapping_basis: TenantCatalogMappingBasis;
  mapping_reference: string;
  effective_from: Date;
  effective_until: Date | null;
}

/** Read the operator-provisioned catalog context through tenant RLS. */
export async function resolveTenantCatalogContext(
  pool: Pool,
  subject: string,
  tenantId: string
): Promise<TenantCatalogContext | null> {
  const client = await beginTenantTransaction(pool, subject, tenantId);
  try {
    const result = await client.query<TenantCatalogContextRow>(
      `SELECT tenant_id::text, market_code, brand_id, product_line_id,
              source_market_code, applicability_id, catalog_dataset_id,
              catalog_version, mapping_basis, mapping_reference,
              effective_from, effective_until
       FROM app.tenant_catalog_contexts
       WHERE tenant_id = $1::uuid
         AND status = 'active'
         AND effective_from <= now()
         AND (effective_until IS NULL OR effective_until > now())
       LIMIT 1`,
      [tenantId]
    );
    await client.query("COMMIT");
    const row = result.rows[0];
    if (!row) return null;
    return {
      tenantId: row.tenant_id,
      marketCode: row.market_code,
      brandId: row.brand_id,
      productLineId: row.product_line_id,
      sourceMarketCode: row.source_market_code,
      applicabilityId: row.applicability_id,
      catalogDatasetId: row.catalog_dataset_id,
      catalogVersion: row.catalog_version,
      mappingBasis: row.mapping_basis,
      mappingReference: row.mapping_reference,
      effectiveFrom: row.effective_from.toISOString(),
      effectiveUntil: row.effective_until?.toISOString() ?? null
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
