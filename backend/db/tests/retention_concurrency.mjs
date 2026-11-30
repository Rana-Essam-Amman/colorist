import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { Pool } from "pg";

const ownerUrl = process.env.COLORIST_TEST_OWNER_DATABASE_URL;
const runtimeUrl = process.env.COLORIST_API_DATABASE_URL;
if (!ownerUrl || !runtimeUrl) {
  throw new Error("retention_concurrency_requires_test_database_urls");
}

const owner = new Pool({ connectionString: ownerUrl, max: 2 });
const runtime = new Pool({ connectionString: runtimeUrl, max: 2 });
const tenantId = randomUUID();
const caseId = randomUUID();
const subject = `retention-concurrency-owner-${tenantId}`;
const caseCreateKey = `retention-case-create-${tenantId}`;
const caseKeyHash = createHash("sha256").update(caseCreateKey).digest("hex");
const lockName = `${tenantId}:case:${caseKeyHash}`;
const deletionKeys = [
  `retention-delete-a-${tenantId}`,
  `retention-delete-b-${tenantId}`
];
const fingerprint = createHash("sha256").update(`retention-fingerprint-${tenantId}`).digest("hex");

async function openRuntimeClient(applicationName) {
  const client = await runtime.connect();
  await client.query("BEGIN");
  await client.query("SELECT set_config('application_name', $1, true)", [applicationName]);
  await client.query("SELECT set_config('app.user_subject', $1, true)", [subject]);
  await client.query("SELECT set_config('app.tenant_id', $1, true)", [tenantId]);
  await client.query("SET LOCAL ROLE colorist_api_runtime");
  return client;
}

async function waitForBlockedDeletes(pids) {
  const deadline = Date.now() + 10_000;
  while (Date.now() < deadline) {
    const result = await owner.query(
      `SELECT count(*)::text AS blocked
       FROM pg_stat_activity
       WHERE pid = ANY($1::int[])
         AND wait_event_type = 'Lock'
         AND wait_event = 'advisory'`,
      [pids]
    );
    if (Number(result.rows[0]?.blocked ?? 0) === 2) return;
    await delay(25);
  }
  throw new Error("concurrent_delete_calls_did_not_reach_case_lock");
}

async function main() {
  const blocker = await owner.connect();
  const clients = [];
  try {
    await owner.query(
      "INSERT INTO app.tenants (id, name, status) VALUES ($1::uuid, $2, 'active')",
      [tenantId, `Retention concurrency ${tenantId}`]
    );
    await owner.query(
      "INSERT INTO app.tenant_memberships (tenant_id, user_subject, role, status) VALUES ($1::uuid, $2, 'owner', 'active')",
      [tenantId, subject]
    );
    await owner.query(
      `INSERT INTO app.service_cases (
         id, tenant_id, client_ref, service_key, schema_version, catalog_version,
         diagnosis, planned_snapshot, actual_work, observed_result, created_by_user_subject,
         idempotency_key, request_fingerprint
       ) VALUES ($1::uuid, $2::uuid, $3, 'fullColor', 1, 'concurrency-test-v1',
         '{}'::jsonb, '{}'::jsonb, '{}'::jsonb, '{}'::jsonb, $4, $5, $6)`,
      [caseId, tenantId, `pseudonymous-${tenantId}`, subject, caseCreateKey, fingerprint]
    );
    await owner.query(
      `INSERT INTO app.case_consent_events (
         id, tenant_id, case_id, scope, decision, policy_version,
         actor_user_subject, decided_at, idempotency_key, request_fingerprint
       ) VALUES ($1::uuid, $2::uuid, $3::uuid, 'salon_record', 'granted',
         'retention-test-v1', $4, clock_timestamp(), $5, $6)`,
      [randomUUID(), tenantId, caseId, subject, `consent-${tenantId}`, fingerprint]
    );

    await blocker.query("BEGIN");
    await blocker.query(
      "SELECT pg_advisory_xact_lock(hashtextextended($1, 0))",
      [lockName]
    );

    const first = await openRuntimeClient("colorist-retention-delete-concurrency-a");
    const second = await openRuntimeClient("colorist-retention-delete-concurrency-b");
    clients.push(first, second);
    const pids = await Promise.all(clients.map(async client => {
      const result = await client.query("SELECT pg_backend_pid() AS pid");
      return result.rows[0].pid;
    }));

    const calls = clients.map((client, index) => client.query(
      `SELECT app.delete_service_case_for_retention(
         $1::uuid, $2::uuid, $3, $4
       ) AS status`,
      [
        tenantId, caseId,
        createHash("sha256").update(deletionKeys[index]).digest("hex"),
        fingerprint
      ]
    ));

    await waitForBlockedDeletes(pids);
    await blocker.query("COMMIT");

    // The first completed function call still holds the case advisory lock
    // until its transaction commits. Commit that winner before awaiting the
    // second call, otherwise both sessions deadlock at the test harness level.
    const firstCompleted = await Promise.race(
      calls.map((call, index) => call.then(result => ({ index, result })))
    );
    await clients[firstCompleted.index].query("COMMIT");
    const secondIndex = firstCompleted.index === 0 ? 1 : 0;
    const secondResult = await calls[secondIndex];
    await clients[secondIndex].query("COMMIT");

    const statuses = [
      firstCompleted.result.rows[0]?.status,
      secondResult.rows[0]?.status
    ].sort();
    assert.deepEqual(statuses, ["already_deleted", "deleted"]);

    const state = await owner.query(
      `SELECT
         (SELECT count(*)::int FROM app.service_cases WHERE tenant_id = $1::uuid AND id = $2::uuid) AS cases,
         (SELECT count(*)::int FROM audit.retention_tombstones WHERE tenant_id = $1::uuid AND case_key_hash = $3) AS tombstones`,
      [tenantId, caseId, caseKeyHash]
    );
    assert.equal(state.rows[0]?.cases, 0);
    assert.equal(state.rows[0]?.tombstones, 1);
    process.stdout.write("PASS: concurrent different-key retention deletes serialize to one deletion and one already_deleted result\\n");
  } finally {
    try { await blocker.query("ROLLBACK"); } catch { /* transaction may already be committed */ }
    for (const client of clients) {
      try { await client.query("ROLLBACK"); } catch { /* transaction may already be committed */ }
      client.release();
    }
    await owner.query("DELETE FROM audit.retention_tombstones WHERE tenant_id = $1::uuid", [tenantId]);
    await owner.query("DELETE FROM app.tenant_memberships WHERE tenant_id = $1::uuid", [tenantId]);
    await owner.query("DELETE FROM app.tenants WHERE id = $1::uuid", [tenantId]);
    blocker.release();
    await runtime.end();
    await owner.end();
  }
}

main().catch(error => {
  process.stderr.write(`${error instanceof Error ? error.stack : String(error)}\\n`);
  process.exitCode = 1;
});
