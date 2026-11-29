import { env } from "node:process";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { resolveMemberships } from "../../backend/api/src/database.js";
import { createServiceCase } from "../../backend/api/src/case-write.js";
import { getServiceCase } from "../../backend/api/src/case-read.js";
import { appendConsentEvent } from "../../backend/api/src/consent-write.js";
import { deleteServiceCaseForRetention } from "../../backend/api/src/retention-deletion.js";
import { listServiceCases } from "../../backend/api/src/case-list.js";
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
  });

  afterAll(async () => {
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

  it("creates a case and all three initial consent events atomically", async () => {
    const result = await createServiceCase(
      runtimePool, "case-owner-a", tenantA, caseInput, caseKey, fingerprint, "test-policy-v1"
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

  it("returns the same case for an identical retry and rejects conflicting key reuse", async () => {
    const replay = await createServiceCase(
      runtimePool, "case-owner-a", tenantA, caseInput, caseKey, fingerprint, "test-policy-v1"
    );
    expect(replay.kind).toBe("replayed");
    expect(replay.record?.id).toBe(createdCaseId);

    const conflict = await createServiceCase(
      runtimePool, "case-owner-a", tenantA, caseInput, caseKey, "b".repeat(64), "test-policy-v1"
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
      runtimePool, "case-viewer-a", tenantA, caseInput,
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
