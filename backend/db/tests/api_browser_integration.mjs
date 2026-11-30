import assert from "node:assert/strict";
import { spawn } from "node:child_process";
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

const tenantId = "93939393-9393-4393-8393-939393939393";
const subject = "colorist-ci-browser-integration";
const ownerPool = new Pool({ connectionString: ownerUrl, max: 1 });
let jwksServer;
let apiServer;
let failure;

async function cleanupFixtures() {
  await ownerPool.query("DELETE FROM audit.events WHERE tenant_id = $1::uuid", [tenantId]);
  await ownerPool.query("DELETE FROM app.case_consent_events WHERE tenant_id = $1::uuid", [tenantId]);
  await ownerPool.query("DELETE FROM app.service_cases WHERE tenant_id = $1::uuid", [tenantId]);
  await ownerPool.query("DELETE FROM app.tenant_memberships WHERE tenant_id = $1::uuid", [tenantId]);
  await ownerPool.query("DELETE FROM app.tenants WHERE id = $1::uuid", [tenantId]);
}

async function startIdentityProvider() {
  const { privateKey, publicKey } = await generateKeyPair("EdDSA");
  const keyId = "colorist-ci-browser-integration-key";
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
  const token = await new SignJWT({})
    .setProtectedHeader({ alg: "EdDSA", kid: keyId })
    .setIssuer(issuer)
    .setSubject(subject)
    .setIssuedAt()
    .setExpirationTime("5m")
    .sign(privateKey);
  return { issuer, token };
}

async function readRequestBody(request) {
  const chunks = [];
  for await (const chunk of request) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks).toString("utf8");
}

async function main() {
  await ownerPool.query(
    "INSERT INTO app.tenants (id, name, status) VALUES ($1::uuid, $2, 'active')",
    [tenantId, "Colorist Browser Integration"]
  );
  await ownerPool.query(
    "INSERT INTO app.tenant_memberships (tenant_id, user_subject, role, status) VALUES ($1::uuid, $2, 'owner', 'active')",
    [tenantId, subject]
  );

  const identity = await startIdentityProvider();
  const frontendOrigin = "http://127.0.0.1:4173";
  process.env.NEON_AUTH_BASE_URL = identity.issuer;
  process.env.NEON_AUTH_JWKS_URL = `${identity.issuer}/.well-known/jwks.json`;
  process.env.COLORIST_ALLOWED_ORIGINS = frontendOrigin;
  process.env.COLORIST_CASES_ENABLED = "true";
  process.env.COLORIST_CONSENT_POLICY_VERSION = "ci-browser-v1";
  process.env.COLORIST_SERVICE_CATALOG_VERSIONS = JSON.stringify({
    "hair-color": "elgon-ci-browser-v1"
  });

  const bundleUrl = pathToFileURL(resolve("dist/neon/coloristapi/index.mjs")).href;
  const { default: api } = await import(bundleUrl);

  apiServer = createServer((incoming, outgoing) => {
    void (async () => {
      try {
        const headers = new Headers();
        for (const [name, value] of Object.entries(incoming.headers)) {
          if (value !== undefined) headers.set(name, Array.isArray(value) ? value.join(", ") : value);
        }
        const method = incoming.method ?? "GET";
        const body = method === "GET" || method === "HEAD"
          ? undefined : await readRequestBody(incoming);
        const host = incoming.headers.host ?? "127.0.0.1";
        const request = new Request(`http://${host}${incoming.url ?? "/"}`, {
          method,
          headers,
          ...(body === undefined ? {} : { body })
        });
        const response = await api.fetch(request);
        outgoing.statusCode = response.status;
        response.headers.forEach((value, name) => outgoing.setHeader(name, value));
        outgoing.end(Buffer.from(await response.arrayBuffer()));
      } catch {
        outgoing.statusCode = 500;
        outgoing.end();
      }
    })();
  });

  await new Promise((resolveListen, rejectListen) => {
    apiServer.once("error", rejectListen);
    apiServer.listen(0, "127.0.0.1", resolveListen);
  });
  const apiAddress = apiServer.address();
  if (!apiAddress || typeof apiAddress === "string") {
    throw new Error("Local API test server did not bind a TCP port");
  }
  const apiBaseUrl = `http://127.0.0.1:${apiAddress.port}`;

  const playwright = spawn(
    "npx",
    ["playwright", "test", "tests/e2e/real-api-workflow.spec.ts", "--workers=1"],
    {
      stdio: "inherit",
      env: {
        ...process.env,
        COLORIST_E2E_API_URL: apiBaseUrl,
        COLORIST_E2E_ACCESS_TOKEN: identity.token
      }
    }
  );
  const exitCode = await new Promise((resolveExit, rejectExit) => {
    playwright.once("error", rejectExit);
    playwright.once("exit", (code, signal) => {
      if (signal) rejectExit(new Error(`Playwright exited from signal ${signal}`));
      else resolveExit(code ?? 1);
    });
  });
  assert.equal(exitCode, 0, "real browser workflow must pass against the built API and disposable PostgreSQL");
  process.stdout.write("PASS: real Chromium browser -> built API runtime -> disposable PostgreSQL salon workflow\n");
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
  if (apiServer) await new Promise((resolveClose) => apiServer.close(resolveClose));
  if (jwksServer) await new Promise((resolveClose) => jwksServer.close(resolveClose));
  await ownerPool.end();
}

if (failure) {
  console.error(failure);
  process.exitCode = 1;
}
