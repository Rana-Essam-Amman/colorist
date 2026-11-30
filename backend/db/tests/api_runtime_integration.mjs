import assert from "node:assert/strict";
import { createServer } from "node:http";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { Pool } from "pg";

const ownerUrl = process.env.COLORIST_TEST_OWNER_DATABASE_URL;
const apiUrl = process.env.COLORIST_API_DATABASE_URL;
if (!ownerUrl || !apiUrl) {
  throw new Error("Disposable owner and restricted API database URLs are required");
}

const tenantA = "91919191-9191-4191-8191-919191919191";
const tenantB = "92929292-9292-4292-8292-929292929292";
const subjectA = "colorist-ci-api-integration-a";
const subjectB = "colorist-ci-api-integration-b";
const clientRef = "client-ci-000001";
const ownerPool = new Pool({ connectionString: ownerUrl, max: 1 });
let jwksServer;
let failure;

async function cleanupFixtures() {
  await ownerPool.query("DELETE FROM audit.events WHERE tenant_id = ANY($1::uuid[])", [[tenantA, tenantB]]);
  await ownerPool.query("DELETE FROM app.case_consent_events WHERE tenant_id = ANY($1::uuid[])", [[tenantA, tenantB]]);
  await ownerPool.query("DELETE FROM app.service_cases WHERE tenant_id = ANY($1::uuid[])", [[tenantA, tenantB]]);
  await ownerPool.query("DELETE FROM app.tenant_memberships WHERE tenant_id = ANY($1::uuid[])", [[tenantA, tenantB]]);
  await ownerPool.query("DELETE FROM app.tenants WHERE id = ANY($1::uuid[])", [[tenantA, tenantB]]);
}

async function startJwksServer() {
  const { privateKey, publicKey } = await generateKeyPair("EdDSA");
  const keyId = "colorist-ci-api-integration-key";
  const publicJwk = { ...(await exportJWK(publicKey)), kid: keyId, alg: "EdDSA", use: "sig" };

  jwksServer = createServer((request, response) => {
    if (request.url !== "/.well-known/jwks.json") {
      response.writeHead(404);
      response.end();
      return;
    }
    response.writeHead(200, {
      "content-type": "application/json",
      "cache-control": "public, max-age=60"
    });
    response.end(JSON.stringify({ keys: [publicJwk] }));
  });
  await new Promise((resolveListen, rejectListen) => {
    jwksServer.once("error", rejectListen);
    jwksServer.listen(0, "127.0.0.1", resolveListen);
  });
  const address = jwksServer.address();
  if (!address || typeof address === "string") {
    throw new Error("Local JWKS test server did not bind a TCP port");
  }
  const issuer = `http://127.0.0.1:${address.port}`;

  return {
    issuer,
    async token(subject) {
      return new SignJWT({})
        .setProtectedHeader({ alg: "EdDSA", kid: keyId })
        .setIssuer(issuer)
        .setSubject(subject)
        .setIssuedAt()
        .setExpirationTime("5m")
        .sign(privateKey);
    }
  };
}

async function main() {
  await ownerPool.query("BEGIN");
  try {
    await ownerPool.query(
      "INSERT INTO app.tenants (id, name, status) VALUES ($1::uuid, $2, 'active'), ($3::uuid, $4, 'active')",
      [tenantA, "Colorist API Integration A", tenantB, "Colorist API Integration B"]
    );
    await ownerPool.query(
      "INSERT INTO app.tenant_memberships (tenant_id, user_subject, role, status) VALUES ($1::uuid, $2, 'owner', 'active'), ($3::uuid, $4, 'owner', 'active')",
      [tenantA, subjectA, tenantB, subjectB]
    );
    await ownerPool.query("COMMIT");
  } catch (error) {
    await ownerPool.query("ROLLBACK");
    throw error;
  }

  const identity = await startJwksServer();
  process.env.NEON_AUTH_BASE_URL = identity.issuer;
  process.env.NEON_AUTH_JWKS_URL = `${identity.issuer}/.well-known/jwks.json`;
  process.env.COLORIST_ALLOWED_ORIGINS = "http://localhost:5173";
  process.env.COLORIST_CASES_ENABLED = "true";
  process.env.COLORIST_CONSENT_POLICY_VERSION = "ci-integration-v1";
  process.env.COLORIST_SERVICE_CATALOG_VERSIONS = JSON.stringify({
    "hair-color": "elgon-ci-integration-v1"
  });

  const bundleUrl = pathToFileURL(resolve("dist/neon/coloristapi/index.mjs")).href;
  const { default: api } = await import(bundleUrl);
  const tokenA = await identity.token(subjectA);
  const tokenB = await identity.token(subjectB);

  async function request(path, token, init = {}) {
    const headers = new Headers(init.headers);
    if (token) headers.set("Authorization", `Bearer ${token}`);
    return api.request(`http://localhost${path}`, { ...init, headers });
  }

  const health = await request("/health/ready", null);
  assert.equal(health.status, 200, "real API composition must reach the disposable PostgreSQL database");

  const missingToken = await request("/v1/me", null);
  assert.equal(missingToken.status, 401, "identity routes must reject missing credentials");

  const memberships = await request("/v1/me", tokenA);
  assert.equal(memberships.status, 200);
  assert.equal(memberships.headers.get("cache-control"), "no-store");
  assert.deepEqual((await memberships.json()).memberships, [{
    tenantId: tenantA,
    tenantName: "Colorist API Integration A",
    role: "owner"
  }]);

  const selectedTenant = await request(`/v1/tenants/${tenantA}/access`, tokenA);
  assert.equal(selectedTenant.status, 200);
  assert.equal((await selectedTenant.json()).membership.role, "owner");

  const foreignTenant = await request(`/v1/tenants/${tenantA}/access`, tokenB);
  assert.equal(foreignTenant.status, 404, "a different verified subject must not select another tenant");

  const caseInput = {
    clientRef,
    serviceKey: "hair-color",
    schemaVersion: 1,
    diagnosis: { currentLevel: 6, zones: ["roots"] },
    plannedSnapshot: { planId: "ci-plan-1", planVersion: "1", sourceRuleIds: ["ci-rule-1"] },
    actualWork: { zones: [{ zone: "roots", products: [{ code: "ELGON-CI-TEST", grams: 30 }] }] },
    observedResult: { zones: [{ zone: "roots", level: 7, evenness: "even" }] },
    consents: [
      { scope: "salon_record", decision: "granted" },
      { scope: "secondary_learning", decision: "denied" },
      { scope: "photography", decision: "denied" }
    ]
  };
  const idempotencyKey = "colorist-ci-api-create-0001";
  const create = () => request(`/v1/tenants/${tenantA}/cases`, tokenA, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Idempotency-Key": idempotencyKey
    },
    body: JSON.stringify(caseInput)
  });

  const created = await create();
  assert.equal(created.status, 201, "valid signed identity and active membership must persist a case");
  const createdRecord = (await created.json()).case;
  assert.equal(createdRecord.tenantId, tenantA);
  assert.equal(createdRecord.clientRef, clientRef);
  assert.equal(createdRecord.consents.length, 3);

  const replay = await create();
  assert.equal(replay.status, 200, "same idempotency key and payload must replay safely");
  assert.equal((await replay.json()).case.id, createdRecord.id);

  const conflict = await request(`/v1/tenants/${tenantA}/cases`, tokenA, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Idempotency-Key": idempotencyKey
    },
    body: JSON.stringify({
      ...caseInput,
      observedResult: { zones: [{ zone: "roots", level: 8, evenness: "even" }] }
    })
  });
  assert.equal(conflict.status, 409, "reusing a key with a different payload must conflict");

  const directory = await request(`/v1/tenants/${tenantA}/clients`, tokenA);
  assert.equal(directory.status, 200);
  const directoryPage = await directory.json();
  assert.equal(directoryPage.clients.length, 1);
  assert.deepEqual(Object.keys(directoryPage.clients[0]).sort(), [
    "clientRef", "firstRecordedAt", "lastRecordedAt", "serviceCount"
  ]);
  assert.equal(directoryPage.clients[0].clientRef, clientRef);

  const history = await request(`/v1/tenants/${tenantA}/clients/${clientRef}/cases`, tokenA);
  assert.equal(history.status, 200);
  const historyPage = await history.json();
  assert.equal(historyPage.cases.length, 1);
  assert.deepEqual(Object.keys(historyPage.cases[0]).sort(), [
    "caseVersion", "clientRef", "consents", "createdAt", "id", "serviceKey", "tenantId"
  ]);

  const detail = await request(
    `/v1/tenants/${tenantA}/clients/${clientRef}/cases/${createdRecord.id}`,
    tokenA
  );
  assert.equal(detail.status, 200);
  assert.equal((await detail.json()).case.id, createdRecord.id);

  const crossTenantDetail = await request(
    `/v1/tenants/${tenantA}/clients/${clientRef}/cases/${createdRecord.id}`,
    tokenB
  );
  assert.equal(crossTenantDetail.status, 404, "case details must remain hidden from a different tenant principal");

  const deniedOrigin = await request("/health/live", null, {
    headers: { Origin: "https://untrusted.example" }
  });
  assert.equal(deniedOrigin.status, 403, "the API must reject unconfigured browser origins");

  await ownerPool.query(
    "UPDATE app.tenant_memberships SET status = 'revoked' WHERE tenant_id = $1::uuid AND user_subject = $2",
    [tenantA, subjectA]
  );
  const revokedMemberships = await request("/v1/me", tokenA);
  assert.equal(revokedMemberships.status, 200);
  assert.deepEqual((await revokedMemberships.json()).memberships, []);
  const revokedTenant = await request(`/v1/tenants/${tenantA}/access`, tokenA);
  assert.equal(revokedTenant.status, 404, "revoked membership must stop selected-tenant access immediately");

  process.stdout.write("PASS: real Neon Function bundle, EdDSA/JWKS auth, membership/RLS, case persistence, idempotency, client history, CORS, and revocation against disposable PostgreSQL\n");
}

try {
  await main();
} catch (error) {
  failure = error;
} finally {
  try {
    await cleanupFixtures();
  } catch (cleanupError) {
    failure ??= cleanupError;
  }
  if (jwksServer) {
    await new Promise((resolveClose) => jwksServer.close(resolveClose));
  }
  await ownerPool.end();
}

if (failure) {
  console.error(failure);
  process.exitCode = 1;
}
