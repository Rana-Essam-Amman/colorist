import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { Pool } from "pg";

const ownerUrl = process.env.COLORIST_TEST_OWNER_DATABASE_URL;
const runtimeUrl = process.env.COLORIST_API_DATABASE_URL;
if (!ownerUrl || !runtimeUrl) {
  throw new Error("retention_ingestion_concurrency_requires_test_database_urls");
}

const owner = new Pool({ connectionString: ownerUrl, max: 4 });
const runtime = new Pool({ connectionString: runtimeUrl, max: 4 });
const tenantId = randomUUID();
const ownerSubject = "retention-ingestion-owner-" + tenantId;
const coloristSubject = "retention-ingestion-colorist-" + tenantId;
const catalogVersion = "retention-ingestion-" + tenantId;
const approvalReference = "retention-ingestion:" + tenantId;
const fingerprint = createHash("sha256").update("retention-ingestion:" + tenantId).digest("hex");
const cases = [
  { id: randomUUID(), order: "ingestion-first" },
  { id: randomUUID(), order: "deletion-first" }
];

function hash(value) {
  return createHash("sha256").update(value).digest("hex");
}

async function openRuntimeClient(applicationName, subject) {
  const client = await runtime.connect();
  await client.query("BEGIN");
  await client.query("SELECT set_config('application_name', $1, true)", [applicationName]);
  await client.query("SELECT set_config('app.user_subject', $1, true)", [subject]);
  await client.query("SELECT set_config('app.tenant_id', $1, true)", [tenantId]);
  await client.query("SET LOCAL ROLE colorist_api_runtime");
  return client;
}

async function backendPid(client) {
  const result = await client.query("SELECT pg_backend_pid() AS pid");
  return result.rows[0].pid;
}

async function waitForLock(pid, expectedDescription) {
  const deadline = Date.now() + 10_000;
  while (Date.now() < deadline) {
    const result = await owner.query(
      "SELECT wait_event_type, wait_event FROM pg_stat_activity WHERE pid = $1",
      [pid]
    );
    if (result.rows[0]?.wait_event_type === "Lock") return;
    await delay(25);
  }
  throw new Error(expectedDescription + "_did_not_block_on_case_row");
}

async function seed() {
  await owner.query(
    "INSERT INTO app.tenants (id, name, status) VALUES ($1::uuid, $2, 'active')",
    [tenantId, "Retention ingestion " + tenantId]
  );
  await owner.query(
    "INSERT INTO app.tenant_memberships (tenant_id, user_subject, role, status) " +
    "VALUES ($1::uuid, $2, 'owner', 'active'), ($1::uuid, $3, 'colorist', 'active')",
    [tenantId, ownerSubject, coloristSubject]
  );
  await owner.query(
    "INSERT INTO app.learning_jurisdiction_approval_events " +
    "(jurisdiction_code, decision, approval_version, approval_reference, effective_at) " +
    "VALUES ('QX', 'approved', $1, $2, '2026-11-01T00:00:00Z')",
    ["jurisdiction-" + tenantId, approvalReference + ":jurisdiction"]
  );
  await owner.query(
    "INSERT INTO app.learning_staff_governance_approval_events " +
    "(decision, policy_version, approval_reference, effective_at) " +
    "VALUES ('approved', $1, $2, '2026-11-01T00:00:00Z')",
    ["staff-" + tenantId, approvalReference + ":staff"]
  );
  await owner.query(
    "INSERT INTO app.learning_catalog_approval_events " +
    "(service_key, catalog_version, decision, approval_version, approval_reference, effective_at) " +
    "VALUES ('fullColor', $1, 'approved', $2, $3, '2026-11-01T00:00:00Z')",
    [catalogVersion, "catalog-" + tenantId, approvalReference + ":catalog"]
  );

  const governance = await openRuntimeClient(
    "colorist-retention-ingestion-governance", ownerSubject
  );
  try {
    const participation = await governance.query(
      "SELECT app.record_tenant_learning_participation($1::uuid, 'granted', $2, $3, $4) AS status",
      [tenantId, "agreement-" + tenantId, "participation-" + tenantId, fingerprint]
    );
    assert.equal(participation.rows[0]?.status, "created");
    const jurisdiction = await governance.query(
      "SELECT app.record_tenant_learning_jurisdiction($1::uuid, 'QX', $2, $3) AS status",
      [tenantId, "jurisdiction-" + tenantId, fingerprint]
    );
    assert.equal(jurisdiction.rows[0]?.status, "created");
    await governance.query("COMMIT");
  } catch (error) {
    await governance.query("ROLLBACK");
    throw error;
  } finally {
    governance.release();
  }

  for (const item of cases) {
    await owner.query(
      "INSERT INTO app.service_cases (" +
      "id, tenant_id, client_ref, service_key, schema_version, catalog_version, " +
      "diagnosis, planned_snapshot, actual_work, observed_result, created_by_user_subject, " +
      "idempotency_key, request_fingerprint" +
      ") VALUES (" +
      "$1::uuid, $2::uuid, $3, 'fullColor', 1, $4, " +
      "'{\"zones\":{\"roots\":{\"naturalLevel\":5,\"artificialLevel\":null}}}'::jsonb, " +
      "'{\"planId\":\"plan-1\",\"planVersion\":\"1\",\"diagnosisId\":\"diagnosis-1\",\"sourceRuleIds\":[\"rule-1\"],\"zones\":[\"roots\"]}'::jsonb, " +
      "'{\"recordedAt\":\"2026-11-29T09:00:00Z\",\"zones\":[{\"zone\":\"roots\",\"products\":[{\"productCode\":\"ELGON-1\",\"amountGrams\":30,\"purpose\":\"actual use\"}],\"developerLabel\":\"recorded-label\",\"processingMinutes\":30,\"applicationOrder\":1}]}'::jsonb, " +
      "'{\"observedAt\":\"2026-11-29T10:00:00Z\",\"zones\":[{\"zone\":\"roots\",\"observedLevel\":6,\"evenness\":\"even\"}],\"professionalAssessment\":\"metTarget\"}'::jsonb, " +
      "$5, $6, $7)",
      [item.id, tenantId, "pseudonymous-" + item.id, catalogVersion,
       coloristSubject, "case-create-" + item.id, fingerprint]
    );
    await owner.query(
      "INSERT INTO app.case_consent_events (" +
      "id, tenant_id, case_id, scope, decision, policy_version, actor_user_subject, " +
      "decided_at, idempotency_key, request_fingerprint" +
      ") SELECT gen_random_uuid(), $1::uuid, $2::uuid, consent.scope, consent.decision, " +
      "'consent-v1', $3, service_case.created_at, consent.key, $4 " +
      "FROM app.service_cases AS service_case CROSS JOIN (VALUES " +
      "('salon_record', 'granted', $5), ('secondary_learning', 'granted', $6), " +
      "('photography', 'denied', $7)) AS consent(scope, decision, key) " +
      "WHERE service_case.tenant_id = $1::uuid AND service_case.id = $2::uuid",
      [tenantId, item.id, coloristSubject, fingerprint,
       "salon-" + item.id, "learning-" + item.id, "photo-" + item.id]
    );
    const reviewer = await openRuntimeClient(
      "colorist-retention-ingestion-review", coloristSubject
    );
    try {
      const review = await reviewer.query(
        "SELECT app.record_case_learning_quality_review(" +
        "$1::uuid, $2::uuid, 'approved', $3, $4, $5) AS status",
        [tenantId, item.id, "review-" + tenantId,
         "quality-review-" + item.id, fingerprint]
      );
      assert.equal(review.rows[0]?.status, "created");
      await reviewer.query("COMMIT");
    } catch (error) {
      await reviewer.query("ROLLBACK");
      throw error;
    } finally {
      reviewer.release();
    }
  }
}

function ingestionCall(client, caseId) {
  return client.query(
    "SELECT app.ingest_case_learning_contribution(" +
    "$1::uuid, $2::uuid, $3::jsonb, $4, $5, $6) AS status",
    [tenantId, caseId, JSON.stringify({
      jurisdictionCode: "QX",
      serviceKey: "fullColor",
      catalogVersion,
      startingLevelBand: "4-6",
      observedMonth: "2026-11",
      targetResult: "metTarget",
      evenness: "even"
    }), hash("ingest-" + caseId), fingerprint, "ingestion-policy-v1"]
  );
}

function deletionCall(client, caseId) {
  return client.query(
    "SELECT app.delete_service_case_for_retention(" +
    "$1::uuid, $2::uuid, $3, $4) AS status",
    [tenantId, caseId, hash("delete-" + caseId), fingerprint]
  );
}

async function assertDeletedState(caseId, expectedReceiptCount) {
  const state = await owner.query(
    "SELECT " +
    "(SELECT count(*)::int FROM app.service_cases WHERE tenant_id = $1::uuid AND id = $2::uuid) AS cases, " +
    "(SELECT count(*)::int FROM audit.ingestion_receipts WHERE tenant_id = $1::uuid AND case_id = $2::uuid) AS receipts, " +
    "(SELECT count(*)::int FROM learning.contributions WHERE catalog_version = $4) AS contributions, " +
    "(SELECT count(*)::int FROM audit.retention_tombstones " +
    " WHERE tenant_id = $1::uuid AND case_key_hash = $3) AS tombstones",
    [tenantId, caseId, hash("case-create-" + caseId), catalogVersion]
  );
  assert.equal(state.rows[0]?.cases, 0);
  assert.equal(state.rows[0]?.receipts, expectedReceiptCount);
  assert.equal(state.rows[0]?.contributions, 0);
  assert.equal(state.rows[0]?.tombstones, 1);
}

async function assertGovernanceLockAvailableWhileIngestionWaits() {
  const client = await owner.connect();
  try {
    await client.query("BEGIN");
    const result = await client.query(
      "SELECT pg_try_advisory_xact_lock(" +
      "hashtextextended('colorist:learning-ingestion-governance', 0)) AS acquired"
    );
    assert.equal(
      result.rows[0]?.acquired,
      true,
      "ingestion waiting for a deleted case must not hold the global governance lock"
    );
    await client.query("ROLLBACK");
  } catch (error) {
    try { await client.query("ROLLBACK"); } catch { /* preserve the original failure */ }
    throw error;
  } finally {
    client.release();
  }
}

async function runRace(item) {
  const ingestion = await openRuntimeClient(
    "colorist-" + item.order + "-ingestion", coloristSubject
  );
  const deletion = await openRuntimeClient(
    "colorist-" + item.order + "-deletion", ownerSubject
  );
  try {
    if (item.order === "ingestion-first") {
      const ingest = await ingestionCall(ingestion, item.id);
      assert.equal(ingest.rows[0]?.status, "accepted");

      const deletionPid = await backendPid(deletion);
      const deletePromise = deletionCall(deletion, item.id);
      await waitForLock(deletionPid, "retention_delete");
      await ingestion.query("COMMIT");
      const deleted = await deletePromise;
      assert.equal(deleted.rows[0]?.status, "deleted");
      await deletion.query("COMMIT");
      await assertDeletedState(item.id, 0);
    } else {
      const deleted = await deletionCall(deletion, item.id);
      assert.equal(deleted.rows[0]?.status, "deleted");

      const ingestionPid = await backendPid(ingestion);
      const ingestPromise = ingestionCall(ingestion, item.id);
      await waitForLock(ingestionPid, "learning_ingestion");
      await assertGovernanceLockAvailableWhileIngestionWaits();
      await deletion.query("COMMIT");
      const ingest = await ingestPromise;
      assert.equal(ingest.rows[0]?.status, "not_found");
      await ingestion.query("COMMIT");
      await assertDeletedState(item.id, 0);
    }
    process.stdout.write("PASS: " + item.order + " retention/ingestion ordering\n");
  } finally {
    for (const client of [ingestion, deletion]) {
      try { await client.query("ROLLBACK"); } catch { /* transaction may already be committed */ }
      client.release();
    }
  }
}

async function main() {
  try {
    await seed();
    for (const item of cases) await runRace(item);
    process.stdout.write("PASS: retention deletion and learning ingestion serialize in both orders\n");
  } finally {
    await owner.query(
      "DELETE FROM learning.contributions WHERE catalog_version = $1",
      [catalogVersion]
    );
    await owner.query("DELETE FROM audit.ingestion_receipts WHERE tenant_id = $1::uuid", [tenantId]);
    await owner.query("DELETE FROM audit.events WHERE tenant_id = $1::uuid", [tenantId]);
    await owner.query("DELETE FROM audit.retention_tombstones WHERE tenant_id = $1::uuid", [tenantId]);
    await owner.query("DELETE FROM app.case_consent_events WHERE tenant_id = $1::uuid", [tenantId]);
    await owner.query("DELETE FROM app.case_learning_quality_review_events WHERE tenant_id = $1::uuid", [tenantId]);
    await owner.query("DELETE FROM app.service_cases WHERE tenant_id = $1::uuid", [tenantId]);
    await owner.query(
      "DELETE FROM app.tenant_memberships WHERE tenant_id = $1::uuid",
      [tenantId]
    );
    // Governance event history is append-only; disposable CI owns its lifecycle.
    // Keep the tenant anchor row because immutable events may reference it.
    await runtime.end();
    await owner.end();
  }
}

main().catch(error => {
  process.stderr.write((error instanceof Error ? error.stack : String(error)) + "\n");
  process.exitCode = 1;
});
