import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { Pool } from "pg";

const ownerUrl = process.env.COLORIST_TEST_OWNER_DATABASE_URL;
const runtimeUrl = process.env.COLORIST_API_DATABASE_URL;
if (!ownerUrl || !runtimeUrl) {
  throw new Error("learning_concurrency_requires_test_database_urls");
}

const owner = new Pool({ connectionString: ownerUrl, max: 4 });
const runtime = new Pool({ connectionString: runtimeUrl, max: 4 });
const tenantId = randomUUID();
const ownerSubject = "learning-concurrency-owner-" + tenantId;
const coloristSubject = "learning-concurrency-colorist-" + tenantId;
const catalogVersion = "concurrency-" + tenantId;
const approvalReference = "learning-concurrency:" + tenantId;
const fingerprint = "a".repeat(64);
const cases = [
  { id: randomUUID(), order: "ingestion-first" },
  { id: randomUUID(), order: "revocation-first" }
];

function hash(value) {
  return createHash("sha256").update(value).digest("hex");
}

async function openRuntimeClient(applicationName, subject = ownerSubject) {
  const client = await runtime.connect();
  await client.query("BEGIN");
  await client.query("SELECT set_config('application_name', $1, true)", [applicationName]);
  await client.query("SELECT set_config('app.user_subject', $1, true)", [subject]);
  await client.query("SELECT set_config('app.tenant_id', $1, true)", [tenantId]);
  await client.query("SET LOCAL ROLE colorist_api_runtime");
  return client;
}

async function waitForAdvisoryWaiter(pid) {
  const deadline = Date.now() + 10_000;
  while (Date.now() < deadline) {
    const result = await owner.query(
      "SELECT wait_event_type, wait_event FROM pg_stat_activity WHERE pid = $1",
      [pid]
    );
    if (result.rows[0]?.wait_event_type === "Lock" &&
        result.rows[0]?.wait_event === "advisory") return;
    await delay(25);
  }
  throw new Error("session_did_not_reach_governance_lock: " + pid);
}

async function backendPid(client) {
  const result = await client.query("SELECT pg_backend_pid() AS pid");
  return result.rows[0].pid;
}

async function seed() {
  await owner.query(
    "INSERT INTO app.tenants (id, name, status) VALUES ($1::uuid, $2, 'active')",
    [tenantId, "Learning concurrency " + tenantId]
  );
  await owner.query(
    "INSERT INTO app.tenant_memberships (tenant_id, user_subject, role, status) " +
    "VALUES ($1::uuid, $2, 'owner', 'active'), ($1::uuid, $3, 'colorist', 'active')",
    [tenantId, ownerSubject, coloristSubject]
  );
  await owner.query(
    "INSERT INTO app.learning_jurisdiction_approval_events " +
    "(jurisdiction_code, decision, approval_version, approval_reference, effective_at) " +
    "VALUES ('JO', 'approved', $1, $2, '2026-11-01T00:00:00Z')",
    ["jo-" + tenantId, approvalReference + ":jo"]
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

  const governance = await openRuntimeClient("colorist-learning-concurrency-governance");
  try {
    const participation = await governance.query(
      "SELECT app.record_tenant_learning_participation($1::uuid, 'granted', $2, $3, $4) AS status",
      [tenantId, "agreement-" + tenantId, "participation-" + tenantId + "-0001", fingerprint]
    );
    assert.equal(participation.rows[0]?.status, "created");
    const jurisdiction = await governance.query(
      "SELECT app.record_tenant_learning_jurisdiction($1::uuid, 'JO', $2, $3) AS status",
      [tenantId, "jurisdiction-" + tenantId + "-0001", fingerprint]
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
    const caseInsert = [
      "INSERT INTO app.service_cases (",
      " id, tenant_id, client_ref, service_key, schema_version, catalog_version,",
      " diagnosis, planned_snapshot, actual_work, observed_result, created_by_user_subject,",
      " idempotency_key, request_fingerprint",
      ") VALUES (",
      " $1::uuid, $2::uuid, $3, 'fullColor', 1, $4,",
      " '{\"zones\":{\"roots\":{\"naturalLevel\":5,\"artificialLevel\":null}}}'::jsonb,",
      " '{\"planId\":\"plan-1\",\"planVersion\":\"1\",\"diagnosisId\":\"diagnosis-1\",\"sourceRuleIds\":[\"rule-1\"],\"zones\":[\"roots\"]}'::jsonb,",
      " '{\"recordedAt\":\"2026-11-29T09:00:00Z\",\"zones\":[{\"zone\":\"roots\",\"products\":[{\"productCode\":\"ELGON-1\",\"amountGrams\":30,\"purpose\":\"actual use\"}],\"developerLabel\":\"recorded-label\",\"processingMinutes\":30,\"applicationOrder\":1}]}'::jsonb,",
      " '{\"observedAt\":\"2026-11-29T10:00:00Z\",\"zones\":[{\"zone\":\"roots\",\"observedLevel\":6,\"evenness\":\"even\"}],\"professionalAssessment\":\"metTarget\"}'::jsonb,",
      " $5, $6, $7",
      ")"
    ].join("\n");
    await owner.query(caseInsert, [
      item.id, tenantId, "pseudonymous-" + item.id, catalogVersion,
      coloristSubject, "case-create-" + item.id, fingerprint
    ]);

    const consentInsert = [
      "INSERT INTO app.case_consent_events (",
      " id, tenant_id, case_id, scope, decision, policy_version,",
      " actor_user_subject, decided_at, idempotency_key, request_fingerprint",
      ")",
      "SELECT gen_random_uuid(), $1::uuid, $2::uuid, consent.scope, consent.decision,",
      " 'consent-v1', $3, service_case.created_at, consent.idempotency_key, $4",
      "FROM app.service_cases AS service_case",
      "CROSS JOIN (VALUES",
      " ('salon_record', 'granted', $5),",
      " ('secondary_learning', 'granted', $6),",
      " ('photography', 'denied', $7)",
      ") AS consent(scope, decision, idempotency_key)",
      "WHERE service_case.tenant_id = $1::uuid AND service_case.id = $2::uuid"
    ].join("\n");
    await owner.query(consentInsert, [
      tenantId, item.id, coloristSubject, fingerprint,
      "salon-" + item.id, "learning-" + item.id, "photo-" + item.id
    ]);

    const reviewer = await openRuntimeClient(
      "colorist-learning-concurrency-review", coloristSubject
    );
    try {
      const review = await reviewer.query(
        "SELECT app.record_case_learning_quality_review(" +
        "$1::uuid, $2::uuid, 'approved', $3, $4, $5) AS status",
        [tenantId, item.id, "review-" + tenantId,
         "quality-review-" + item.id + "-0001", fingerprint]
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

async function runRace(item) {
  const blocker = await owner.connect();
  const ingestion = await openRuntimeClient(
    "colorist-" + item.order + "-ingestion", coloristSubject
  );
  const revocation = await openRuntimeClient(
    "colorist-" + item.order + "-revocation", coloristSubject
  );
  let blockerOpen = false;
  try {
    await blocker.query("BEGIN");
    blockerOpen = true;
    await blocker.query(
      "SELECT pg_advisory_xact_lock(hashtextextended('colorist:learning-ingestion-governance', 0))"
    );

    const ingestionPid = await backendPid(ingestion);
    const revocationPid = await backendPid(revocation);
    const ingestCall = () => ingestion.query(
      "SELECT app.ingest_case_learning_contribution(" +
      "$1::uuid, $2::uuid, $3::jsonb, $4, $5, $6) AS status",
      [tenantId, item.id, JSON.stringify({
        jurisdictionCode: "JO",
        serviceKey: "fullColor",
        catalogVersion,
        startingLevelBand: "4-6",
        observedMonth: "2026-11",
        targetResult: "metTarget",
        evenness: "even"
      }), hash("ingest-" + item.id), fingerprint, "ingestion-policy-v1"]
    );
    const revokeCall = () => revocation.query(
      "INSERT INTO app.case_consent_events (" +
      "id, tenant_id, case_id, scope, decision, policy_version, " +
      "actor_user_subject, decided_at, idempotency_key, request_fingerprint" +
      ") VALUES (gen_random_uuid(), $1::uuid, $2::uuid, " +
      "'secondary_learning', 'revoked', 'consent-v2', $3, " +
      "clock_timestamp(), $4, $5)",
      [tenantId, item.id, coloristSubject, "revoke-" + item.id, fingerprint]
    );

    let ingestPromise;
    let revokePromise;
    if (item.order === "ingestion-first") {
      ingestPromise = ingestCall();
      await waitForAdvisoryWaiter(ingestionPid);
      revokePromise = revokeCall();
      await waitForAdvisoryWaiter(revocationPid);
      await blocker.query("COMMIT");
      blockerOpen = false;

      const result = await ingestPromise;
      assert.equal(result.rows[0]?.status, "accepted");
      await ingestion.query("COMMIT");
      await revokePromise;
      await revocation.query("COMMIT");
    } else {
      revokePromise = revokeCall();
      await waitForAdvisoryWaiter(revocationPid);
      ingestPromise = ingestCall();
      await waitForAdvisoryWaiter(ingestionPid);
      await blocker.query("COMMIT");
      blockerOpen = false;

      await revokePromise;
      await revocation.query("COMMIT");
      const result = await ingestPromise;
      assert.equal(result.rows[0]?.status, "withheld");
      await ingestion.query("COMMIT");
    }

    const receipt = await owner.query(
      "SELECT result, withdrawn_at, withdrawal_reason " +
      "FROM audit.ingestion_receipts WHERE tenant_id = $1::uuid AND case_id = $2::uuid",
      [tenantId, item.id]
    );
    const contributions = await owner.query(
      "SELECT count(*)::int AS count " +
      "FROM learning.contributions AS contribution " +
      "JOIN audit.ingestion_receipts AS receipt ON receipt.contribution_id = contribution.id " +
      "WHERE receipt.tenant_id = $1::uuid AND receipt.case_id = $2::uuid",
      [tenantId, item.id]
    );
    assert.equal(receipt.rows.length, 1);
    assert.equal(contributions.rows[0]?.count, 0);
    if (item.order === "ingestion-first") {
      assert.equal(receipt.rows[0]?.result, "accepted");
      assert.ok(receipt.rows[0]?.withdrawn_at);
      assert.equal(receipt.rows[0]?.withdrawal_reason, "client_consent_changed");
    } else {
      assert.equal(receipt.rows[0]?.result, "withheld");
      assert.equal(receipt.rows[0]?.withdrawn_at, null);
    }
  } finally {
    if (blockerOpen) {
      try { await blocker.query("ROLLBACK"); } catch { /* blocker may already be closed */ }
    }
    for (const client of [ingestion, revocation]) {
      try { await client.query("ROLLBACK"); } catch { /* transaction may already be committed */ }
      client.release();
    }
    blocker.release();
  }
}

async function cleanup() {
  await owner.query(
    "DELETE FROM learning.contributions WHERE id IN (" +
    "SELECT contribution_id FROM audit.ingestion_receipts " +
    "WHERE tenant_id = $1::uuid AND contribution_id IS NOT NULL)",
    [tenantId]
  );
  await owner.query("DELETE FROM audit.ingestion_receipts WHERE tenant_id = $1::uuid", [tenantId]);
  await owner.query("DELETE FROM audit.events WHERE tenant_id = $1::uuid", [tenantId]);
  await owner.query("DELETE FROM app.case_consent_events WHERE tenant_id = $1::uuid", [tenantId]);
  await owner.query("DELETE FROM app.case_learning_quality_review_events WHERE tenant_id = $1::uuid", [tenantId]);
  await owner.query("DELETE FROM app.service_cases WHERE tenant_id = $1::uuid", [tenantId]);
  await owner.query("DELETE FROM app.tenant_learning_participation_events WHERE tenant_id = $1::uuid", [tenantId]);
  await owner.query("DELETE FROM app.tenant_jurisdiction_events WHERE tenant_id = $1::uuid", [tenantId]);
  await owner.query("DELETE FROM app.tenant_memberships WHERE tenant_id = $1::uuid", [tenantId]);
  await owner.query("DELETE FROM app.tenants WHERE id = $1::uuid", [tenantId]);
  await owner.query(
    "DELETE FROM app.learning_jurisdiction_approval_events WHERE approval_reference = $1",
    [approvalReference + ":jo"]
  );
  await owner.query(
    "DELETE FROM app.learning_staff_governance_approval_events WHERE approval_reference = $1",
    [approvalReference + ":staff"]
  );
  await owner.query(
    "DELETE FROM app.learning_catalog_approval_events WHERE approval_reference = $1",
    [approvalReference + ":catalog"]
  );
}

async function main() {
  try {
    await seed();
    for (const item of cases) await runRace(item);
    process.stdout.write("PASS: ingestion and consent revocation serialize in both transaction orders\n");
  } finally {
    await cleanup();
    await runtime.end();
    await owner.end();
  }
}

main().catch(error => {
  process.stderr.write((error instanceof Error ? error.stack : String(error)) + "\n");
  process.exitCode = 1;
});
