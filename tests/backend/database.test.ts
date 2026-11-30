import { env } from "node:process";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { resolveMemberships } from "../../backend/api/src/database.js";
import { resolveTenantCatalogContext } from "../../backend/api/src/tenant-catalog-context-read.js";
import { createServiceCase } from "../../backend/api/src/case-write.js";
import { getServiceCase } from "../../backend/api/src/case-read.js";
import { appendConsentEvent } from "../../backend/api/src/consent-write.js";
import { deleteServiceCaseForRetention } from "../../backend/api/src/retention-deletion.js";
import { listServiceCases } from "../../backend/api/src/case-list.js";
import { listTenantClients } from "../../backend/api/src/client-list.js";
import { listClientServiceCases } from "../../backend/api/src/client-case-list.js";
import type { CreateServiceCaseInput } from "../../backend/api/src/case-contracts.js";

const ownerUrl = env.COLORIST_TEST_OWNER_DATABASE_URL;
const runtimeUrl = env.COLORIST_API_DATABASE_URL;
const integrationEnabled = Boolean(ownerUrl && runtimeUrl);

describe.skipIf(!integrationEnabled)("database tenant case and consent integration", () => {
  const ownerPool = new Pool({ connectionString: ownerUrl, max: 1 });
  const runtimePool = new Pool({ connectionString: runtimeUrl, max: 2 });
  const tenantA = randomUUID();
  const tenantB = randomUUID();
  const caseInput: CreateServiceCaseInput = {
    clientRef: "client-ref-test-0001",
    serviceKey: "hair-color",
    schemaVersion: 1,
    diagnosis: { currentLevel: 6, zones: ["roots"] },
    plannedSnapshot: { planId: "plan-test-1", planVersion: "1", sourceRuleIds: ["rule-test-1"] },
    actualWork: { zones: [{ zone: "roots", products: [{ code: "ELGON-TEST", grams: 30 }] }] },
    observedResult: { zones: [{ zone: "roots", level: 7, evenness: "even" }] },
    consents: [
      { scope: "salon_record", decision: "granted" },
      { scope: "secondary_learning", decision: "denied" },
      { scope: "photography", decision: "denied" }
    ]
  };
  const fingerprint = "a".repeat(64);
  const caseKey = "db-case-idempotency-0001";
  const secondCaseKey = "db-case-idempotency-0002";
  const deletionKey = "db-retention-delete-0001";
  const deletionFingerprint = "e".repeat(64);
  const contributionIds = [randomUUID(), randomUUID()];
  const catalogContextId = randomUUID();
  let createdCaseId = "";
  let secondCaseId = "";

  beforeAll(async () => {
    await ownerPool.query(
      "INSERT INTO app.tenants (id, name) VALUES ($1, $2), ($3, $4)",
      [tenantA, "Case Test Salon A", tenantB, "Case Test Salon B"]
    );
    await ownerPool.query(
      `INSERT INTO app.tenant_memberships (tenant_id, user_subject, role, status)
       VALUES ($1, 'case-owner-a', 'owner', 'active'),
              ($1, 'case-viewer-a', 'viewer', 'active'),
              ($2, 'case-owner-b', 'owner', 'active'),
              ($1, 'case-revoked-a', 'owner', 'revoked')`,
      [tenantA, tenantB]
    );
    await ownerPool.query(
      `INSERT INTO app.tenant_catalog_contexts (
         id, tenant_id, market_code, brand_id, product_line_id, source_market_code,
         applicability_id, catalog_dataset_id, catalog_version, mapping_basis,
         mapping_reference, status, effective_from, recorded_by
       ) VALUES (
         $1, $2, 'JO', 'elgon', 'moda-styling-125ml', 'IT',
         'jordan-moda-styling', 'elgon-moda-styling-italy-technical-chart',
         'elgon-moda-styling-italy-v1', 'project_owner_attestation',
         'data/elgon/market-applicability/jordan-moda-styling.json',
         'active', now() - interval '1 day', 'integration-test-operator'
       )`,
      [catalogContextId, tenantA]
    );
  });

  afterAll(async () => {
    await ownerPool.query("DELETE FROM app.tenant_catalog_contexts WHERE tenant_id = ANY($1::uuid[])", [[tenantA, tenantB]]);
    await ownerPool.query("DELETE FROM audit.ingestion_receipts WHERE tenant_id = ANY($1::uuid[])", [[tenantA, tenantB]]);
    await ownerPool.query("DELETE FROM learning.contributions WHERE id = ANY($1::uuid[])", [contributionIds]);
    await ownerPool.query("DELETE FROM audit.retention_tombstones WHERE tenant_id = ANY($1::uuid[])", [[tenantA, tenantB]]);
    await ownerPool.query("DELETE FROM audit.events WHERE tenant_id = ANY($1::uuid[])", [[tenantA, tenantB]]);
    await ownerPool.query("DELETE FROM app.case_consent_events WHERE tenant_id = ANY($1::uuid[])", [[tenantA, tenantB]]);
    await ownerPool.query("DELETE FROM app.service_cases WHERE tenant_id = ANY($1::uuid[])", [[tenantA, tenantB]]);
    await ownerPool.query("DELETE FROM app.tenant_memberships WHERE tenant_id = ANY($1::uuid[])", [[tenantA, tenantB]]);
    await ownerPool.query("DELETE FROM app.tenants WHERE id = ANY($1::uuid[])", [[tenantA, tenantB]]);
    await Promise.all([ownerPool.end(), runtimePool.end()]);
  });

  it("resolves only the verified principal's active memberships", async () => {
    await expect(resolveMemberships(runtimePool, "case-owner-a")).resolves.toEqual([
      { tenantId: tenantA, tenantName: "Case Test Salon A", role: "owner" }
    ]);
    await expect(resolveMemberships(runtimePool, "case-owner-b")).resolves.toEqual([
      { tenantId: tenantB, tenantName: "Case Test Salon B", role: "owner" }
    ]);
    await expect(resolveMemberships(runtimePool, "case-revoked-a")).resolves.toEqual([]);
  });

  it("resolves only the current tenant's operator-managed catalog context", async () => {
    await expect(resolveTenantCatalogContext(runtimePool, "case-owner-a", tenantA))
      .resolves.toMatchObject({
        tenantId: tenantA,
        marketCode: "JO",
        brandId: "elgon",
        productLineId: "moda-styling-125ml",
        sourceMarketCode: "IT",
        mappingBasis: "project_owner_attestation"
      });
    await expect(resolveTenantCatalogContext(runtimePool, "case-owner-a", tenantB))
      .resolves.toBeNull();
    await expect(resolveTenantCatalogContext(runtimePool, "case-revoked-a", tenantA))
      .resolves.toBeNull();
  });

  it("creates a case and all three initial consent events atomically", async () => {
    const result = await createServiceCase(
      runtimePool, "case-owner-a", tenantA, caseInput, "elgon-catalog-v1", caseKey, fingerprint, "test-policy-v1"
    );
    expect(result.kind).toBe("created");
    expect(result.record).not.toBeNull();
    expect(result.record?.consents).toHaveLength(3);
    expect(result.record?.consents.map((item) => [item.scope, item.decision])).toEqual([
      ["salon_record", "granted"],
      ["secondary_learning", "denied"],
      ["photography", "denied"]
    ]);
    createdCaseId = result.record?.id ?? "";
    expect(createdCaseId).toMatch(/^[0-9a-f-]{36}$/i);
  });

  it("lists only pseudonymous client summaries inside the active tenant RLS context", async () => {
    const ownDirectory = await listTenantClients(runtimePool, "case-owner-a", tenantA, 20, null);
    expect(ownDirectory.clients).toHaveLength(1);
    expect(ownDirectory.clients[0]).toMatchObject({
      clientRef: caseInput.clientRef,
      serviceCount: 1
    });
    expect(ownDirectory.clients[0]?.firstRecordedAt).toBe(ownDirectory.clients[0]?.lastRecordedAt);
    const ownHistory = await listClientServiceCases(
      runtimePool, "case-owner-a", tenantA, caseInput.clientRef, 20, null
    );
    expect(ownHistory.cases.map((item) => item.id)).toEqual([createdCaseId]);
    expect(ownHistory.cases[0]?.clientRef).toBe(caseInput.clientRef);
    await expect(listClientServiceCases(
      runtimePool, "case-owner-a", tenantA, "client-ref-unknown-0001", 20, null
    )).resolves.toMatchObject({ cases: [], nextCursor: null });
    await expect(listClientServiceCases(
      runtimePool, "case-owner-a", tenantB, caseInput.clientRef, 20, null
    )).resolves.toMatchObject({ cases: [], nextCursor: null });
    await expect(listClientServiceCases(
      runtimePool, "case-revoked-a", tenantA, caseInput.clientRef, 20, null
    )).resolves.toMatchObject({ cases: [], nextCursor: null });
    await expect(listClientServiceCases(
      runtimePool, "case-viewer-a", tenantA, caseInput.clientRef, 20, null
    )).resolves.toMatchObject({ cases: [{ id: createdCaseId }] });
    await expect(listTenantClients(runtimePool, "case-owner-a", tenantB, 20, null))
      .resolves.toMatchObject({ clients: [], nextCursor: null });
    await expect(listTenantClients(runtimePool, "case-revoked-a", tenantA, 20, null))
      .resolves.toMatchObject({ clients: [], nextCursor: null });
    await expect(listTenantClients(runtimePool, "case-viewer-a", tenantA, 20, null))
      .resolves.toMatchObject({ clients: [{ clientRef: caseInput.clientRef, serviceCount: 1 }] });
  });

  it("returns the same case for an identical retry and rejects conflicting key reuse", async () => {
    const replay = await createServiceCase(
      runtimePool, "case-owner-a", tenantA, caseInput, "elgon-catalog-v1", caseKey, fingerprint, "test-policy-v1"
    );
    expect(replay.kind).toBe("replayed");
    expect(replay.record?.id).toBe(createdCaseId);

    const conflict = await createServiceCase(
      runtimePool, "case-owner-a", tenantA, caseInput, "elgon-catalog-v1", caseKey, "b".repeat(64), "test-policy-v1"
    );
    expect(conflict).toEqual({ kind: "conflict", record: null });
  });

  it("reads a case only inside the selected tenant and active membership", async () => {
    const ownCase = await getServiceCase(runtimePool, "case-owner-a", tenantA, createdCaseId);
    expect(ownCase?.id).toBe(createdCaseId);
    await expect(getServiceCase(runtimePool, "case-owner-a", tenantB, createdCaseId)).resolves.toBeNull();
    await expect(getServiceCase(runtimePool, "case-revoked-a", tenantA, createdCaseId)).resolves.toBeNull();
  });

  it("allows active viewers to read but not create cases or consent events", async () => {
    const visible = await getServiceCase(runtimePool, "case-viewer-a", tenantA, createdCaseId);
    expect(visible?.id).toBe(createdCaseId);

    await expect(createServiceCase(
      runtimePool, "case-viewer-a", tenantA, caseInput, "elgon-catalog-v1",
      "db-viewer-idempotency-0001", "c".repeat(64), "test-policy-v1"
    )).rejects.toBeDefined();
  });

  it("prevents viewer memberships from appending consent events", async () => {
    await expect(appendConsentEvent(
      runtimePool,
      "case-viewer-a",
      tenantA,
      createdCaseId,
      { scope: "secondary_learning", decision: "revoked" },
      "db-viewer-consent-0001",
      "f".repeat(64),
      "test-policy-v1"
    )).rejects.toBeDefined();
  });

  it("appends consent revocation with idempotent retry semantics", async () => {
    const decision = { scope: "secondary_learning" as const, decision: "revoked" as const };
    const key = "db-consent-idempotency-0001";
    await expect(appendConsentEvent(
      runtimePool, "case-owner-a", tenantA, createdCaseId,
      decision, key, "d".repeat(64), "test-policy-v1"
    )).resolves.toBe("created");

    await expect(appendConsentEvent(
      runtimePool, "case-owner-a", tenantA, createdCaseId,
      decision, key, "d".repeat(64), "test-policy-v1"
    )).resolves.toBe("replayed");

    await expect(appendConsentEvent(
      runtimePool, "case-owner-a", tenantA, createdCaseId,
      decision, key, "e".repeat(64), "test-policy-v1"
    )).resolves.toBe("conflict");

    const current = await getServiceCase(runtimePool, "case-owner-a", tenantA, createdCaseId);
    expect(current?.consents.find((item) => item.scope === "secondary_learning")?.decision).toBe("revoked");
  });

  it("atomically revokes retention, retracts unshared learning, and prevents case replay", async () => {
    const second = await createServiceCase(
      runtimePool,
      "case-owner-a",
      tenantA,
      { ...caseInput, clientRef: "client-ref-test-0002" },
      "elgon-catalog-v1",
      secondCaseKey,
      "b".repeat(64),
      "test-policy-v1"
    );
    expect(second.kind).toBe("created");
    secondCaseId = second.record?.id ?? "";
    expect(secondCaseId).toMatch(/^[0-9a-f-]{36}$/i);

    await ownerPool.query(
      `INSERT INTO learning.contributions (
         id, jurisdiction_code, service_key, catalog_version,
         starting_level_band, target_level_band, evenness, quality_band, contribution_version
       ) VALUES
         ($1, 'JO', 'hair-color', 'test-v1', 6, 7, 'even', 'accepted', 1),
         ($2, 'JO', 'hair-color', 'test-v1', 6, 7, 'even', 'accepted', 1)`,
      contributionIds
    );
    await ownerPool.query(
      `INSERT INTO audit.ingestion_receipts (
         id, tenant_id, case_id, contribution_id, idempotency_key, policy_version, result
       ) VALUES
         ($1, $2, $3, $4, 'db-ingestion-case-a-0001', 'test-policy-v1', 'accepted'),
         ($5, $2, $6, $7, 'db-ingestion-case-b-0001', 'test-policy-v1', 'accepted')`,
      [randomUUID(), tenantA, createdCaseId, contributionIds[0],
       randomUUID(), secondCaseId, contributionIds[1]]
    );

    await expect(ownerPool.query(
      `INSERT INTO audit.ingestion_receipts (
         id, tenant_id, case_id, contribution_id, idempotency_key, policy_version, result
       ) VALUES ($1, $2, $3, $4, 'db-ingestion-duplicate-0001', 'test-policy-v1', 'accepted')`,
      [randomUUID(), tenantA, secondCaseId, contributionIds[0]]
    )).rejects.toBeDefined();


    await ownerPool.query(`
      CREATE OR REPLACE FUNCTION public.fail_colorist_case_delete()
      RETURNS trigger LANGUAGE plpgsql AS $test_trigger$
      BEGIN
        RAISE EXCEPTION 'injected retention deletion failure';
      END;
      $test_trigger$`);
    await ownerPool.query(`
      CREATE TRIGGER fail_colorist_case_delete
      BEFORE DELETE ON app.service_cases
      FOR EACH ROW EXECUTE FUNCTION public.fail_colorist_case_delete()`);
    await expect(deleteServiceCaseForRetention(
      runtimePool, "case-owner-a", tenantA, createdCaseId,
      "db-retention-rollback-0001", "c".repeat(64)
    )).rejects.toBeDefined();
    await ownerPool.query("DROP TRIGGER fail_colorist_case_delete ON app.service_cases");
    await ownerPool.query("DROP FUNCTION public.fail_colorist_case_delete()");
    const rolledBack = await ownerPool.query(
      `SELECT
         (SELECT count(*)::int FROM app.service_cases WHERE tenant_id = $1 AND id = $2) AS cases,
         (SELECT count(*)::int FROM app.case_consent_events WHERE tenant_id = $1 AND case_id = $2) AS consents,
         (SELECT count(*)::int FROM audit.ingestion_receipts WHERE tenant_id = $1 AND case_id = $2) AS receipts,
         (SELECT count(*)::int FROM audit.events WHERE tenant_id = $1 AND object_type = 'service_case' AND lower(object_ref) = $2::text) AS audit_events,
         (SELECT count(*)::int FROM learning.contributions WHERE id = ANY($3::uuid[])) AS contributions,
         (SELECT count(*)::int FROM audit.retention_tombstones WHERE tenant_id = $1) AS tombstones`,
      [tenantA, createdCaseId, contributionIds]
    );
    expect(rolledBack.rows[0]).toEqual({
      cases: 1, consents: 4, receipts: 1, audit_events: 2, contributions: 2, tombstones: 0
    });

    await expect(deleteServiceCaseForRetention(
      runtimePool, "case-owner-a", tenantB, createdCaseId,
      "db-retention-cross-tenant-01", "c".repeat(64)
    )).resolves.toBe("not_found");
    await expect(deleteServiceCaseForRetention(
      runtimePool, "case-viewer-a", tenantA, createdCaseId,
      "db-retention-viewer-0001", "c".repeat(64)
    )).resolves.toBe("not_found");
    await expect(deleteServiceCaseForRetention(
      runtimePool, "case-revoked-a", tenantA, createdCaseId,
      "db-retention-revoked-001", "c".repeat(64)
    )).resolves.toBe("not_found");

    const [firstDelete, secondDelete, concurrentCreate] = await Promise.all([
      deleteServiceCaseForRetention(
        runtimePool, "case-owner-a", tenantA, createdCaseId, deletionKey, deletionFingerprint
      ),
      deleteServiceCaseForRetention(
        runtimePool, "case-owner-a", tenantA, createdCaseId, deletionKey, deletionFingerprint
      ),
      createServiceCase(
        runtimePool, "case-owner-a", tenantA, caseInput, "elgon-catalog-v1", caseKey, fingerprint, "test-policy-v1"
      )
    ]);
    expect([firstDelete, secondDelete].sort()).toEqual(["deleted", "replayed"]);
    expect(["replayed", "retired"]).toContain(concurrentCreate.kind);

    await expect(getServiceCase(runtimePool, "case-owner-a", tenantA, createdCaseId))
      .resolves.toBeNull();
    const history = await listServiceCases(runtimePool, "case-owner-a", tenantA, 50, null);
    expect(history.cases.some((item) => item.id === createdCaseId)).toBe(false);
    const directoryAfterDeletion = await listTenantClients(runtimePool, "case-owner-a", tenantA, 20, null);
    expect(directoryAfterDeletion.clients.some((item) => item.clientRef === caseInput.clientRef)).toBe(false);

    const counts = await ownerPool.query(
      `SELECT
         (SELECT count(*)::int FROM app.service_cases WHERE tenant_id = $1 AND id = $2) AS cases,
         (SELECT count(*)::int FROM app.case_consent_events WHERE tenant_id = $1 AND case_id = $2) AS consents,
         (SELECT count(*)::int FROM audit.ingestion_receipts WHERE tenant_id = $1 AND case_id = $2) AS receipts,
         (SELECT count(*)::int FROM audit.events WHERE tenant_id = $1 AND object_type = 'service_case' AND object_ref = $2::text) AS audit_events,
         (SELECT count(*)::int FROM learning.contributions WHERE id = $3) AS unshared_contributions,
         (SELECT count(*)::int FROM learning.contributions WHERE id = $4) AS other_case_contributions`,
      [tenantA, createdCaseId, contributionIds[0], contributionIds[1]]
    );
    expect(counts.rows[0]).toEqual({
      cases: 0, consents: 0, receipts: 0, audit_events: 0,
      unshared_contributions: 0, other_case_contributions: 1
    });

    const tombstone = await ownerPool.query(
      `SELECT revoked_scope, deleted_at, deletion_key_hash, case_key_hash
       FROM audit.retention_tombstones
       WHERE tenant_id = $1 AND deletion_key_hash = encode(sha256(convert_to($2, 'UTF8')), 'hex')`,
      [tenantA, deletionKey]
    );
    expect(tombstone.rows).toHaveLength(1);
    expect(tombstone.rows[0]?.revoked_scope).toBe("salon_record");
    expect(tombstone.rows[0]?.deleted_at).toBeTruthy();
    const expectedCaseKeyHash = await ownerPool.query(
      "SELECT encode(sha256(convert_to($1, 'UTF8')), 'hex') AS value",
      [caseKey]
    );
    expect(tombstone.rows[0]?.case_key_hash).toBe(expectedCaseKeyHash.rows[0]?.value);

    await expect(deleteServiceCaseForRetention(
      runtimePool, "case-owner-a", tenantA, createdCaseId, deletionKey, deletionFingerprint
    )).resolves.toBe("replayed");
    await expect(deleteServiceCaseForRetention(
      runtimePool, "case-owner-a", tenantA, createdCaseId, deletionKey, "d".repeat(64)
    )).resolves.toBe("conflict");
    const retiredReplay = await createServiceCase(
      runtimePool, "case-owner-a", tenantA, caseInput, "elgon-catalog-v1", caseKey, fingerprint, "test-policy-v1"
    );
    expect(retiredReplay).toEqual({ kind: "retired", record: null });

    const secondDeletion = await deleteServiceCaseForRetention(
      runtimePool, "case-owner-a", tenantA, secondCaseId,
      "db-retention-delete-0002", "f".repeat(64)
    );
    expect(secondDeletion).toBe("deleted");
    const remaining = await ownerPool.query(
      "SELECT count(*)::int AS count FROM learning.contributions WHERE id = $1",
      [contributionIds[1]]
    );
    expect(remaining.rows[0]?.count).toBe(0);
    const secondReplay = await createServiceCase(
      runtimePool, "case-owner-a", tenantA,
      { ...caseInput, clientRef: "client-ref-test-0002" },
      "elgon-catalog-v1", secondCaseKey, "b".repeat(64), "test-policy-v1"
    );
    expect(secondReplay).toEqual({ kind: "retired", record: null });
  });

  it("clears role and identity context before a pooled connection is reused", async () => {
    await resolveMemberships(runtimePool, "case-owner-a");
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
