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
const subjectC = "colorist-ci-api-integration-c";
const clientRef = "client-ci-000001";
const ownerPool = new Pool({ connectionString: ownerUrl, max: 1 });
const apiPool = new Pool({ connectionString: apiUrl, max: 1 });
let jwksServer;
let failure;

async function cleanupFixtures() {
  await ownerPool.query("DELETE FROM app.tenant_catalog_contexts WHERE tenant_id = ANY($1::uuid[])", [[tenantA, tenantB]]);
  await ownerPool.query("DELETE FROM app.consultation_cases WHERE tenant_id = ANY($1::uuid[])", [[tenantA, tenantB]]);
  await ownerPool.query("DELETE FROM app.formula_request_outcomes WHERE tenant_id = ANY($1::uuid[])", [[tenantA, tenantB]]);
  await ownerPool.query("DELETE FROM app.formula_request_locks WHERE tenant_id = ANY($1::uuid[])", [[tenantA, tenantB]]);
  await ownerPool.query("DELETE FROM app.formula_requests WHERE tenant_id = ANY($1::uuid[])", [[tenantA, tenantB]]);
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
      "INSERT INTO app.tenant_memberships (tenant_id, user_subject, role, status) VALUES ($1::uuid, $2, 'owner', 'active'), ($3::uuid, $4, 'owner', 'active'), ($1::uuid, $5, 'colorist', 'active')",
      [tenantA, subjectA, tenantB, subjectB, subjectC]
    );
    await ownerPool.query(
      `INSERT INTO app.tenant_catalog_contexts (
         id, tenant_id, market_code, brand_id, product_line_id, source_market_code,
         applicability_id, catalog_dataset_id, catalog_version, mapping_basis,
         mapping_reference, status, effective_from, recorded_by
       ) VALUES (
         gen_random_uuid(), $1::uuid, 'JO', 'elgon', 'moda-styling-125ml', 'IT',
         'jordan-moda-styling', 'elgon-moda-styling-italy-technical-chart',
         'elgon-moda-styling-italy-v1', 'project_owner_attestation',
         'data/elgon/market-applicability/jordan-moda-styling.json',
         'active', now() - interval '1 day', 'api-runtime-integration-fixture'
       )`,
      [tenantA]
    );
    await ownerPool.query("COMMIT");
  } catch (error) {
    await ownerPool.query("ROLLBACK");
    throw error;
  }

  const identity = await startJwksServer();
  await ownerPool.query(
    `INSERT INTO app.evidence_reviewer_identities (
       reviewer_ref, identity_issuer, identity_subject_ref
     ) VALUES ($1, $2, $3), ($4, $2, $5)`,
    [
      "reviewer:artifact-api-transcriber-a", identity.issuer, `subject:${subjectA}`,
      "reviewer:artifact-api-independent-c", `subject:${subjectC}`
    ]
  );
  await ownerPool.query(
    `INSERT INTO app.evidence_reviewer_identity_events (
       reviewer_ref, decision, verification_method, verification_reference, effective_at
     ) VALUES
       ($1, 'verified', 'issuer_public_registry', $2, statement_timestamp() - interval '30 days'),
       ($3, 'verified', 'issuer_public_registry', $4, statement_timestamp() - interval '30 days')`,
    [
      "reviewer:artifact-api-transcriber-a", "identity-check:artifact-api-transcriber-a",
      "reviewer:artifact-api-independent-c", "identity-check:artifact-api-independent-c"
    ]
  );
  await ownerPool.query(
    `INSERT INTO app.evidence_artifact_reviewer_scope_grants (
       scope_grant_id, reviewer_ref, reviewer_role, market_code, product_line_id, valid_from
     ) VALUES
       ($1::uuid, $2, 'transcriber', 'IT', 'Moda&Styling', statement_timestamp() - interval '30 days'),
       ($3::uuid, $4, 'independent_reviewer', 'IT', 'Moda&Styling', statement_timestamp() - interval '30 days')`,
    [
      "84000000-0000-4000-8000-000000000001", "reviewer:artifact-api-transcriber-a",
      "84000000-0000-4000-8000-000000000002", "reviewer:artifact-api-independent-c"
    ]
  );
  await ownerPool.query(
    `INSERT INTO app.evidence_artifact_reviewer_scope_events (
       scope_grant_id, decision, effective_at
     ) VALUES
       ($1::uuid, 'granted', statement_timestamp() - interval '30 days'),
       ($2::uuid, 'granted', statement_timestamp() - interval '30 days')`,
    ["84000000-0000-4000-8000-000000000001", "84000000-0000-4000-8000-000000000002"]
  );
  process.env.NEON_AUTH_BASE_URL = identity.issuer;
  process.env.NEON_AUTH_JWKS_URL = `${identity.issuer}/.well-known/jwks.json`;
  process.env.COLORIST_ALLOWED_ORIGINS = "http://localhost:5173";
  process.env.COLORIST_CASES_ENABLED = "true";
  process.env.COLORIST_CONSENT_POLICY_VERSION = "ci-integration-v1";
  process.env.COLORIST_CONSULTATIONS_ENABLED = "true";
  process.env.COLORIST_CONSULTATION_CONSENT_POLICY_VERSION = "consultation-ci-v1";
  process.env.COLORIST_FORMULA_REQUESTS_ENABLED = "true";
  process.env.COLORIST_FORMULA_CATALOG_VERSION = "elgon-moda-styling-review-fixture-v1";
  process.env.COLORIST_FORMULA_RULE_SET_VERSION = "rules-disabled-fixture-v1";
  process.env.COLORIST_SERVICE_CATALOG_VERSIONS = JSON.stringify({
    "hair-color": "elgon-ci-integration-v1"
  });

  const bundleUrl = pathToFileURL(resolve("dist/neon/coloristapi/index.mjs")).href;
  const { default: api } = await import(bundleUrl);
  const tokenA = await identity.token(subjectA);
  const tokenB = await identity.token(subjectB);
  const tokenC = await identity.token(subjectC);

  async function request(path, token, init = {}) {
    const headers = new Headers(init.headers);
    if (token) headers.set("Authorization", `Bearer ${token}`);
    return api.request(`http://localhost${path}`, { ...init, headers });
  }

  const health = await request("/health/ready", null);
  assert.equal(health.status, 200, "real API composition must reach the disposable PostgreSQL database");

  const missingToken = await request("/v1/me", null);
  assert.equal(missingToken.status, 401, "identity routes must reject missing credentials");

  const missingArtifactReviewerToken = await request(
    "/v1/evidence/artifacts/oxi-cream/transcription-events", null, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Idempotency-Key": "artifact-api-no-token-001" },
      body: JSON.stringify({
        reviewerRef: "reviewer:artifact-api-transcriber-a",
        cellId: "NL-1-DL-1",
        printedContent: "3% / 10 Vol"
      })
    }
  );
  assert.equal(missingArtifactReviewerToken.status, 401, "artifact transcription must reject missing credentials");

  const submitArtifactTranscription = (
    token, key, printedContent,
    reviewerRef = "reviewer:artifact-api-transcriber-a",
    cellId = "NL-1-DL-1"
  ) => request("/v1/evidence/artifacts/oxi-cream/transcription-events", token, {
    method: "POST",
    headers: { "Content-Type": "application/json", "Idempotency-Key": key },
    body: JSON.stringify({ reviewerRef, cellId, printedContent })
  });

  const submitArtifactReview = (
    token, key, transcriptionEventId, cellId, independentlyObservedContent,
    reviewerRef = "reviewer:artifact-api-independent-c"
  ) => request("/v1/evidence/artifacts/oxi-cream/independent-review-events", token, {
    method: "POST",
    headers: { "Content-Type": "application/json", "Idempotency-Key": key },
    body: JSON.stringify({ reviewerRef, transcriptionEventId, cellId, independentlyObservedContent })
  });

  const artifactTranscription = await submitArtifactTranscription(
    tokenA, "artifact-api-transcription-001", "3% / 10 Vol"
  );
  assert.equal(artifactTranscription.status, 201, "verified transcriber with exact scope may submit a transcription claim");
  assert.equal(artifactTranscription.headers.get("cache-control"), "no-store");
  const artifactTranscriptionBody = await artifactTranscription.json();
  assert.match(artifactTranscriptionBody.eventId, /^AREV-[0-9A-F-]{36}$/);
  assert.equal(artifactTranscriptionBody.transcriptionStatus, "TRANSCRIBED");
  assert.equal(artifactTranscriptionBody.independentReviewStatus, "NOT_REVIEWED");
  assert.equal(artifactTranscriptionBody.reviewerIdentityStatus, "REVIEWER_IDENTITY_AND_SCOPE_CHECK_PASSED");
  assert.equal(artifactTranscriptionBody.technicalInterpretation, null);
  assert.equal(artifactTranscriptionBody.executionStatus, "not_executable");
  assert.equal(artifactTranscriptionBody.formulaGenerationAllowed, false);
  assert.equal(artifactTranscriptionBody.chemicalExecutionAllowed, false);

  const artifactTranscriptionReplay = await submitArtifactTranscription(
    tokenA, "artifact-api-transcription-001", "3% / 10 Vol"
  );
  assert.equal(artifactTranscriptionReplay.status, 200, "identical transcription retry must be idempotent");
  assert.equal((await artifactTranscriptionReplay.json()).eventId, artifactTranscriptionBody.eventId);

  const artifactReview = await submitArtifactReview(
    tokenC, "artifact-api-review-001", artifactTranscriptionBody.eventId, "NL-1-DL-1", "3% / 10 Vol"
  );
  assert.equal(artifactReview.status, 201, "a distinct authenticated independent reviewer with exact scope may record a visual comparison");
  assert.equal(artifactReview.headers.get("cache-control"), "no-store");
  const artifactReviewBody = await artifactReview.json();
  assert.match(artifactReviewBody.eventId, /^ARVW-[0-9A-F-]{36}$/);
  assert.equal(artifactReviewBody.reviewOutcome, "MATCHED");
  assert.equal(artifactReviewBody.reviewEventStatus, "MATCHED");
  assert.equal(artifactReviewBody.reviewMethodClaim, "INDEPENDENT_ORIGINAL_ARTIFACT_VISUAL_INSPECTION");
  assert.equal(artifactReviewBody.technicalInterpretation, null);
  assert.equal(artifactReviewBody.executionStatus, "not_executable");
  assert.equal(artifactReviewBody.formulaGenerationAllowed, false);
  assert.equal(artifactReviewBody.chemicalExecutionAllowed, false);

  const artifactReviewReplay = await submitArtifactReview(
    tokenC, "artifact-api-review-001", artifactTranscriptionBody.eventId, "NL-1-DL-1", "3% / 10 Vol"
  );
  assert.equal(artifactReviewReplay.status, 200, "identical independent review retry must replay");
  assert.equal((await artifactReviewReplay.json()).eventId, artifactReviewBody.eventId);

  const selfReview = await submitArtifactReview(
    tokenA, "artifact-api-self-review-001", artifactTranscriptionBody.eventId,
    "NL-1-DL-1", "3% / 10 Vol", "reviewer:artifact-api-transcriber-a"
  );
  assert.equal(selfReview.status, 403, "the original transcriber cannot independently review their own event");

  const secondTranscription = await submitArtifactTranscription(
    tokenA, "artifact-api-transcription-002", "6% / 20 Vol",
    "reviewer:artifact-api-transcriber-a", "NL-1-DL-2"
  );
  assert.equal(secondTranscription.status, 201);
  const secondTranscriptionBody = await secondTranscription.json();
  const artifactDiscrepancy = await submitArtifactReview(
    tokenC, "artifact-api-review-discrepancy-001", secondTranscriptionBody.eventId,
    "NL-1-DL-2", "3% / 10 Vol"
  );
  assert.equal(artifactDiscrepancy.status, 201);
  assert.equal((await artifactDiscrepancy.json()).reviewOutcome, "DISCREPANCY",
    "different independent observation must be preserved as a discrepancy");

  await assert.rejects(
    () => apiPool.query("SELECT event_id FROM app.evidence_artifact_transcription_review_events"),
    (error) => error?.code === "42501"
  );

  const artifactTranscriptionConflict = await submitArtifactTranscription(
    tokenA, "artifact-api-transcription-001", "6% / 20 Vol"
  );
  assert.equal(artifactTranscriptionConflict.status, 409, "same idempotency key with changed text must conflict");

  const artifactTranscriptionRace = await Promise.all([
    request("/v1/evidence/artifacts/oxi-cream/transcription-events", tokenA, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Idempotency-Key": "artifact-api-transcription-race-001" },
      body: JSON.stringify({
        reviewerRef: "reviewer:artifact-api-transcriber-a",
        cellId: "NL-1-DL-2",
        printedContent: "3% / 10 Vol"
      })
    }),
    request("/v1/evidence/artifacts/oxi-cream/transcription-events", tokenA, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Idempotency-Key": "artifact-api-transcription-race-001" },
      body: JSON.stringify({
        reviewerRef: "reviewer:artifact-api-transcriber-a",
        cellId: "NL-1-DL-2",
        printedContent: "3% / 10 Vol"
      })
    })
  ]);
  assert.deepEqual(artifactTranscriptionRace.map((response) => response.status).sort(), [200, 201],
    "concurrent identical submissions must create one event and replay the same event");
  const artifactTranscriptionRaceBodies = await Promise.all(artifactTranscriptionRace.map((response) => response.json()));
  assert.equal(artifactTranscriptionRaceBodies[0].eventId, artifactTranscriptionRaceBodies[1].eventId);

  const forgedArtifactReviewer = await submitArtifactTranscription(
    tokenB, "artifact-api-forged-reviewer-001", "6% / 20 Vol"
  );
  assert.equal(forgedArtifactReviewer.status, 403, "a different verified subject cannot submit under another reviewer reference");

  const invalidArtifactCell = await request(
    "/v1/evidence/artifacts/oxi-cream/transcription-events", tokenA, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Idempotency-Key": "artifact-api-invalid-cell-001" },
      body: JSON.stringify({
        reviewerRef: "reviewer:artifact-api-transcriber-a",
        cellId: "NL-10-DL-1",
        printedContent: "3% / 10 Vol"
      })
    }
  );
  assert.equal(invalidArtifactCell.status, 400, "unknown selector coordinates must be rejected");

  const storedArtifactTranscription = await ownerPool.query(
    `SELECT reviewer_ref, identity_issuer, identity_subject_ref, cell_id,
            printed_content, transcription_status, independent_review_status,
            technical_interpretation, execution_status
     FROM app.evidence_artifact_transcription_events
     WHERE idempotency_key = $1`,
    ["artifact-api-transcription-001"]
  );
  assert.equal(storedArtifactTranscription.rows.length, 1, "one immutable event must be persisted for an idempotent request");
  assert.equal(storedArtifactTranscription.rows[0].reviewer_ref, "reviewer:artifact-api-transcriber-a");
  assert.equal(storedArtifactTranscription.rows[0].identity_issuer, identity.issuer);
  assert.equal(storedArtifactTranscription.rows[0].identity_subject_ref, `subject:${subjectA}`);
  assert.equal(storedArtifactTranscription.rows[0].cell_id, "NL-1-DL-1");
  assert.equal(storedArtifactTranscription.rows[0].printed_content, "3% / 10 Vol");
  assert.equal(storedArtifactTranscription.rows[0].transcription_status, "TRANSCRIBED");
  assert.equal(storedArtifactTranscription.rows[0].independent_review_status, "NOT_REVIEWED");
  assert.equal(storedArtifactTranscription.rows[0].technical_interpretation, null);
  assert.equal(storedArtifactTranscription.rows[0].execution_status, "not_executable");

  const storedArtifactReviews = await ownerPool.query(
    `SELECT reviewer_ref, transcription_event_id, independently_observed_content, review_outcome
     FROM app.evidence_artifact_transcription_review_events
     ORDER BY recorded_at`
  );
  assert.equal(storedArtifactReviews.rows.length, 2);
  assert.deepEqual(storedArtifactReviews.rows.map((row) => row.review_outcome), ["MATCHED", "DISCREPANCY"]);
  assert.ok(storedArtifactReviews.rows.every((row) => row.reviewer_ref === "reviewer:artifact-api-independent-c"));
  assert.equal(storedArtifactReviews.rows[0].independently_observed_content, "3% / 10 Vol");

  const originalTranscriptionState = await ownerPool.query(
    `SELECT independent_review_status, technical_interpretation, execution_status
     FROM app.evidence_artifact_transcription_events
     WHERE event_id = $1::uuid`,
    [artifactTranscriptionBody.eventId.slice(5)]
  );
  assert.deepEqual(originalTranscriptionState.rows[0], {
    independent_review_status: "NOT_REVIEWED",
    technical_interpretation: null,
    execution_status: "not_executable"
  });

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

  const catalogContext = await request(`/v1/tenants/${tenantA}/catalog-context`, tokenA);
  assert.equal(catalogContext.status, 200);
  assert.equal(catalogContext.headers.get("cache-control"), "no-store");
  const catalogContextBody = await catalogContext.json();
  assert.equal(catalogContextBody.context.marketCode, "JO");
  assert.equal(catalogContextBody.context.productLineId, "moda-styling-125ml");
  assert.equal(catalogContextBody.context.mappingBasis, "project_owner_attestation");
  assert.equal(catalogContextBody.applicability.mappingBasis, "project_owner_attestation");
  assert.equal(catalogContextBody.formulaGenerationAllowed, false);
  assert.equal(catalogContextBody.chemicalExecutionAllowed, false);

  const missingCatalogContext = await request(`/v1/tenants/${tenantB}/catalog-context`, tokenB);
  assert.equal(missingCatalogContext.status, 409, "missing tenant catalog mapping must fail closed");
  assert.equal((await missingCatalogContext.json()).error, "tenant_catalog_context_unavailable");

  const foreignCatalogContext = await request(`/v1/tenants/${tenantA}/catalog-context`, tokenB);
  assert.equal(foreignCatalogContext.status, 404, "catalog context must not cross tenant boundaries");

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


  const consultationDiagnosis = {
    schemaVersion: 2,
    service: "fullColor",
    currentSwatchId: "elgon-5",
    targetSwatchId: "elgon-7.1",
    length: "medium",
    density: "medium",
    zones: {
      roots: { naturalLevel: 5, artificialLevel: null, shadeCode: "5", greyPercent: 20, porosity: "medium", condition: "healthy", resistantOrCoarse: false },
      midLengths: { naturalLevel: null, artificialLevel: 5, shadeCode: "5", greyPercent: 10, porosity: "medium", condition: "healthy", resistantOrCoarse: false },
      ends: { naturalLevel: null, artificialLevel: 6, shadeCode: "6", greyPercent: 0, porosity: "low", condition: "healthy", resistantOrCoarse: false }
    },
    chemicalHistory: {
      entries: [{ treatment: "permanentColor", occurredAt: "2026-06-01", details: "Private notes excluded from persisted snapshot" }],
      completeness: "complete"
    },
    strandTest: "passed",
    allergyAlertTest: {
      status: "noReaction", performedAt: "2026-06-02", observationCompletedAt: "2026-06-04",
      testedProductRef: "private-product-ref", instructionSourceRef: "private-instruction-ref",
      instructionsFollowed: true
    },
    scalpAssessment: "normal",
    assessmentLighting: "standardized",
    notes: "Private consultation note excluded from persisted snapshot"
  };
  const consultationInput = {
    clientRef: "client-consult-ci-0001",
    diagnosis: consultationDiagnosis,
    consents: { salonRecord: "granted", secondaryLearning: "denied" }
  };
  const consultationKey = "colorist-ci-consultation-create-001";
  const createConsultation = (token, key, input = consultationInput) => request(
    `/v1/tenants/${tenantA}/consultations`, token, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Idempotency-Key": key },
      body: JSON.stringify(input)
    }
  );

  const consultationCreated = await createConsultation(tokenA, consultationKey);
  assert.equal(consultationCreated.status, 201, "first consultation request must persist one tenant consultation");
  assert.equal(consultationCreated.headers.get("cache-control"), "no-store");
  const consultationCreatedBody = await consultationCreated.json();
  const consultation = consultationCreatedBody.consultation;
  assert.equal(consultation.market, "JO", "market must be derived from the server tenant catalog context");
  assert.equal(consultation.serviceKey, "fullColor");
  assert.equal(consultation.consultationVersion, 1);
  assert.equal(consultationCreatedBody.formulaGenerationAllowed, false);
  assert.equal(consultationCreatedBody.chemicalExecutionAllowed, false);
  assert.equal("notes" in consultation.diagnosisSnapshot, false);
  assert.equal(JSON.stringify(consultation.diagnosisSnapshot).includes("Private notes"), false);
  assert.equal(JSON.stringify(consultation.diagnosisSnapshot).includes("private-product-ref"), false);

  const consultationReplay = await createConsultation(tokenA, consultationKey);
  assert.equal(consultationReplay.status, 200, "same consultation key and payload must replay");
  assert.equal((await consultationReplay.json()).consultation.id, consultation.id);

  const consultationConflict = await createConsultation(tokenA, consultationKey, {
    ...consultationInput,
    diagnosis: { ...consultationDiagnosis, targetSwatchId: "elgon-8.1" }
  });
  assert.equal(consultationConflict.status, 409, "changed consultation payload with same key must conflict");

  const restoredConsultation = await request(
    `/v1/tenants/${tenantA}/consultations/${consultation.id}`, tokenA
  );
  assert.equal(restoredConsultation.status, 200);
  assert.equal(restoredConsultation.headers.get("cache-control"), "no-store");
  assert.equal((await restoredConsultation.json()).consultation.id, consultation.id);

  const foreignConsultation = await request(
    `/v1/tenants/${tenantA}/consultations/${consultation.id}`, tokenB
  );
  assert.equal(foreignConsultation.status, 404, "consultation reads must not cross tenant boundaries");

  const storedConsultation = await ownerPool.query(
    `SELECT market, diagnosis_snapshot, idempotency_key_hash, request_fingerprint
     FROM app.consultation_cases WHERE tenant_id = $1::uuid AND id = $2::uuid`,
    [tenantA, consultation.id]
  );
  assert.equal(storedConsultation.rows.length, 1);
  assert.equal(storedConsultation.rows[0].market, "JO");
  assert.equal(storedConsultation.rows[0].idempotency_key_hash.length, 64);
  assert.equal(storedConsultation.rows[0].request_fingerprint.length, 64);
  assert.equal(JSON.stringify(storedConsultation.rows[0].diagnosis_snapshot).includes("Private notes"), false);
  assert.equal(JSON.stringify(storedConsultation.rows[0].diagnosis_snapshot).includes("private-product-ref"), false);

  const formulaRequestInput = {
    clientRef: "client-formula-ci-0001",
    diagnosisId: "diagnosis-formula-ci-0001",
    serviceKey: "fullColor",
    schemaVersion: 2,
    market: "JO",
    diagnosisSnapshot: {
      schemaVersion: 2,
      service: "fullColor",
      currentSwatchId: "fixture-6",
      targetSwatchId: "fixture-7",
      zones: {
        roots: { naturalLevel: 6, artificialLevel: null, greyPercent: 0, porosity: "medium", condition: "healthy" }
      }
    }
  };
  const formulaRequestKey = "colorist-ci-formula-request-a-001";
  const createFormulaRequest = (token, key, input = formulaRequestInput) => request(
    "/v1/tenants/" + tenantA + "/formula-requests", token, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Idempotency-Key": key },
      body: JSON.stringify(input)
    }
  );

  const formulaCreated = await createFormulaRequest(tokenA, formulaRequestKey);
  assert.equal(formulaCreated.status, 201, "first formula request must acquire the stylist lock");
  const formulaCreatedBody = await formulaCreated.json();
  const formulaRequest = formulaCreatedBody.request;
  assert.equal(formulaCreatedBody.formulaGenerationAllowed, false);
  assert.equal(formulaCreatedBody.chemicalExecutionAllowed, false);
  assert.equal("formula" in formulaCreatedBody, false, "request lifecycle must not emit a formula");
  assert.equal(formulaRequest.productLineId, "moda-styling-125ml");
  assert.equal(formulaRequest.catalogVersion, "elgon-moda-styling-review-fixture-v1");
  assert.equal(formulaRequest.ruleSetVersion, "rules-disabled-fixture-v1");

  const formulaReplay = await createFormulaRequest(tokenA, formulaRequestKey);
  assert.equal(formulaReplay.status, 200, "same formula request retry must replay idempotently");
  assert.equal((await formulaReplay.json()).request.id, formulaRequest.id);

  const formulaConflict = await createFormulaRequest(tokenA, formulaRequestKey, {
    ...formulaRequestInput,
    diagnosisId: "diagnosis-formula-ci-different"
  });
  assert.equal(formulaConflict.status, 409, "formula request idempotency key reuse with a changed payload must conflict");

  const pendingFormula = await request(
    "/v1/tenants/" + tenantA + "/formula-requests/pending", tokenA
  );
  assert.equal(pendingFormula.status, 200);
  assert.equal((await pendingFormula.json()).request.id, formulaRequest.id);

  const secondRequestBlocked = await createFormulaRequest(
    tokenA, "colorist-ci-formula-request-a-002"
  );
  assert.equal(secondRequestBlocked.status, 409, "a second request from the same stylist must wait for an outcome");

  const independentStylistRequest = await createFormulaRequest(
    tokenC, "colorist-ci-formula-request-c-001", {
      ...formulaRequestInput,
      clientRef: "client-formula-ci-0002",
      diagnosisId: "diagnosis-formula-ci-0002"
    }
  );
  assert.equal(independentStylistRequest.status, 201, "one stylist's lock must not block another stylist in the same salon");
  const independentRequest = (await independentStylistRequest.json()).request;

  const appliedOutcome = {
    disposition: "applied",
    actualWork: {
      zones: [{
        zone: "roots",
        products: [
          { productCode: "ELGON-CI-SHADE", amountGrams: 30, purpose: "shade" },
          { productCode: "ELGON-CI-OXIDANT", amountGrams: 30, purpose: "oxidant" }
        ],
        developerLabel: "fixture-only",
        processingMinutes: 30,
        applicationOrder: 1
      }]
    },
    observedResult: {
      zones: [{
        zone: "roots",
        observedShade: "fixture-7",
        observedLevel: 7,
        evenness: "even",
        coverage: "full",
        conditionAfterService: "unchanged",
        targetAttainment: "met"
      }],
      professionalAssessment: "metTarget",
      clientSatisfaction: "satisfied"
    }
  };
  const outcomeKey = "colorist-ci-formula-outcome-a-001";
  const recordOutcome = (token, requestId, key, outcome) => request(
    "/v1/tenants/" + tenantA + "/formula-requests/" + requestId + "/outcome", token, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Idempotency-Key": key },
      body: JSON.stringify(outcome)
    }
  );

  const invalidOutcome = await recordOutcome(tokenA, formulaRequest.id, "colorist-ci-formula-outcome-invalid", {
    disposition: "applied",
    actualWork: { zones: [] },
    observedResult: appliedOutcome.observedResult
  });
  assert.equal(invalidOutcome.status, 400, "incomplete actual work must not release the formula lock");

  const recordedOutcome = await recordOutcome(tokenA, formulaRequest.id, outcomeKey, appliedOutcome);
  assert.equal(recordedOutcome.status, 201, "a valid actual-work and observed-result record must release the lock");
  const pendingAfterOutcome = await request(
    "/v1/tenants/" + tenantA + "/formula-requests/pending", tokenA
  );
  assert.equal((await pendingAfterOutcome.json()).request, null);

  const outcomeReplay = await recordOutcome(tokenA, formulaRequest.id, outcomeKey, appliedOutcome);
  assert.equal(outcomeReplay.status, 200, "identical outcome retries must be idempotent");
  const outcomeConflict = await recordOutcome(tokenA, formulaRequest.id, outcomeKey, {
    disposition: "not_applied",
    reason: "service_deferred"
  });
  assert.equal(outcomeConflict.status, 409, "outcome idempotency key reuse with a different payload must conflict");

  const outcomeRaceBaseResponse = await createFormulaRequest(
    tokenA, "colorist-ci-formula-outcome-race-base"
  );
  assert.equal(outcomeRaceBaseResponse.status, 201);
  const outcomeRaceBase = (await outcomeRaceBaseResponse.json()).request;
  const [raceCreate, raceOutcome] = await Promise.all([
    createFormulaRequest(tokenA, "colorist-ci-formula-outcome-race-next"),
    recordOutcome(tokenA, outcomeRaceBase.id, "colorist-ci-formula-outcome-race-close", {
      disposition: "not_applied",
      reason: "service_deferred"
    })
  ]);
  assert.equal(raceOutcome.status, 201, "outcome must serialize safely against a concurrent next request");
  assert.ok([201, 409].includes(raceCreate.status), "concurrent next request must either observe the pending lock or acquire it after outcome");
  if (raceCreate.status === 201) {
    const racedRequest = (await raceCreate.json()).request;
    const racedClosure = await recordOutcome(tokenA, racedRequest.id, "colorist-ci-formula-outcome-race-next-close", {
      disposition: "not_applied",
      reason: "service_deferred"
    });
    assert.equal(racedClosure.status, 201, "a request created after the concurrent outcome must be independently closable");
  }

  const notAppliedOutcome = await recordOutcome(
    tokenC, independentRequest.id, "colorist-ci-formula-outcome-c-001", {
      disposition: "not_applied",
      reason: "service_deferred"
    }
  );
  assert.equal(notAppliedOutcome.status, 201, "not-applied must be an explicit terminal exception");
  const pendingForIndependentStylist = await request(
    "/v1/tenants/" + tenantA + "/formula-requests/pending", tokenC
  );
  assert.equal((await pendingForIndependentStylist.json()).request, null);

  const concurrentCreates = await Promise.all([
    createFormulaRequest(tokenA, "colorist-ci-formula-concurrent-a-001"),
    createFormulaRequest(tokenA, "colorist-ci-formula-concurrent-a-002")
  ]);
  const concurrentStatuses = concurrentCreates.map((response) => response.status).sort();
  assert.deepEqual(concurrentStatuses, [201, 409], "concurrent formula requests must create exactly one pending lock");
  const concurrentCreatedIndex = concurrentCreates.findIndex((response) => response.status === 201);
  const concurrentRequest = (await concurrentCreates[concurrentCreatedIndex].json()).request;
  const concurrentClosure = await recordOutcome(tokenA, concurrentRequest.id, "colorist-ci-formula-concurrent-close", {
    disposition: "not_applied",
    reason: "service_deferred"
  });
  assert.equal(concurrentClosure.status, 201);

  const foreignPendingFormula = await request(
    "/v1/tenants/" + tenantA + "/formula-requests/pending", tokenB
  );
  assert.equal(foreignPendingFormula.status, 200);
  assert.equal((await foreignPendingFormula.json()).request, null);
  const storedOutcome = await ownerPool.query(
    "SELECT actual_work, observed_result, disposition FROM app.formula_request_outcomes WHERE tenant_id = $1::uuid AND formula_request_id = $2::uuid",
    [tenantA, formulaRequest.id]
  );
  assert.equal(storedOutcome.rows.length, 1, "actual work and observed result must be persisted independently of the request snapshot");
  assert.equal(storedOutcome.rows[0].disposition, "applied");
  assert.equal(storedOutcome.rows[0].actual_work.zones[0].products.length, 2);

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
  const revokedCatalogContext = await request(`/v1/tenants/${tenantA}/catalog-context`, tokenA);
  assert.equal(revokedCatalogContext.status, 404, "revoked membership must stop catalog context access immediately");

  process.stdout.write("PASS: built API runtime bundle, EdDSA/JWKS auth, membership/RLS, tenant catalog context, authenticated artifact transcription and independent review, matched/discrepancy outcomes, self-review denial, runtime table isolation, consultation create/read/replay/conflict, case persistence, idempotency, client history, CORS, and revocation against disposable PostgreSQL\n");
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
  await apiPool.end();
  await ownerPool.end();
}

if (failure) {
  console.error(failure);
  process.exitCode = 1;
}
