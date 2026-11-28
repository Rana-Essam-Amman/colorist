import { env } from "node:process";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { resolveMemberships } from "../../backend/api/src/database.js";

const ownerUrl = env.COLORIST_TEST_OWNER_DATABASE_URL;
const runtimeUrl = env.COLORIST_API_DATABASE_URL;
const integrationEnabled = Boolean(ownerUrl && runtimeUrl);

describe.skipIf(!integrationEnabled)("database membership resolver integration", () => {
  const ownerPool = new Pool({ connectionString: ownerUrl, max: 1 });
  const runtimePool = new Pool({ connectionString: runtimeUrl, max: 1 });
  const tenantA = randomUUID();
  const tenantB = randomUUID();

  beforeAll(async () => {
    await ownerPool.query(
      "INSERT INTO app.tenants (id, name) VALUES ($1, $2), ($3, $4)",
      [tenantA, "Resolver Test A", tenantB, "Resolver Test B"]
    );
    await ownerPool.query(
      `INSERT INTO app.tenant_memberships (tenant_id, user_subject, role, status)
       VALUES ($1, 'resolver-principal-a', 'owner', 'active'),
              ($2, 'resolver-principal-b', 'owner', 'active'),
              ($1, 'resolver-principal-revoked', 'owner', 'revoked')`,
      [tenantA, tenantB]
    );
  });

  afterAll(async () => {
    await ownerPool.query("DELETE FROM app.tenant_memberships WHERE tenant_id = ANY($1::uuid[])", [[tenantA, tenantB]]);
    await ownerPool.query("DELETE FROM app.tenants WHERE id = ANY($1::uuid[])", [[tenantA, tenantB]]);
    await Promise.all([ownerPool.end(), runtimePool.end()]);
  });

  it("resolves only the verified principal's active memberships", async () => {
    await expect(resolveMemberships(runtimePool, "resolver-principal-a")).resolves.toEqual([
      { tenantId: tenantA, tenantName: "Resolver Test A", role: "owner" }
    ]);
    await expect(resolveMemberships(runtimePool, "resolver-principal-b")).resolves.toEqual([
      { tenantId: tenantB, tenantName: "Resolver Test B", role: "owner" }
    ]);
    await expect(resolveMemberships(runtimePool, "resolver-principal-revoked")).resolves.toEqual([]);
  });

  it("clears role and identity context before a pooled connection is reused", async () => {
    await resolveMemberships(runtimePool, "resolver-principal-a");
    const result = await runtimePool.query(
      "SELECT current_user, session_user, coalesce(current_setting('app.user_subject', true), '') AS subject, coalesce(nullif(current_setting('app.tenant_id', true), ''), '') AS tenant_id"
    );

    expect(result.rows[0]).toEqual({
      current_user: "colorist_api_login",
      session_user: "colorist_api_login",
      subject: "",
      tenant_id: ""
    });
  });
});
