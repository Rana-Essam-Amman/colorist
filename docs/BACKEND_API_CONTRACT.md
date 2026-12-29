# Backend API contract

## Runtime separation

The API is a separate deployable Neon Function. It is not imported into the Vite browser bundle or included in the PWA service-worker cache. The browser communicates only over HTTPS with the API.

## Identity and request context

The API verifies Managed Better Auth access tokens against the configured JWKS endpoint and exact issuer. EdDSA signature, issuer, expiration, not-before (when present), and required subject claims are validated before any database authorization query. The current Neon Managed Auth contract does not require an `aud` claim; audience validation should be added only if the configured token contract explicitly requires it.

The API derives principal subject, tenant ID, and tenant role from verified identity and server-side authorization. Request JSON may identify a resource, but it may never establish caller identity, tenant membership, role, consent validity, quality approval, or learning eligibility.

## Implemented endpoints

| Method | Path | Purpose | Gate |
|---|---|---|---|
| GET | `/health/live` | Process liveness | Public |
| GET | `/health/ready` | Database connectivity | Public; generic 503 |
| GET | `/v1/me` | Verified principal and active memberships | Valid Bearer token |
| GET | `/v1/tenants/{tenantId}/access` | Resolve one selected active tenant membership | Valid Bearer token; forced RLS |
| GET | `/v1/tenants/{tenantId}/catalog-context` | Read the operator-provisioned market, brand, product-line and catalog mapping for the selected tenant | Valid Bearer token; active tenant membership; forced RLS; operator-only writes; no-store; missing/expired context returns 409 |
| POST | `/v1/tenants/{tenantId}/consultations` | Create an immutable consultation and minimized diagnosis snapshot with consent and idempotent replay | Valid Bearer token; active tenant staff role; forced RLS; server-owned market/policy; separate default-off consultation gate |
| GET | `/v1/tenants/{tenantId}/consultations/{consultationId}` | Restore one consultation after navigation or re-authentication | Valid Bearer token; active tenant membership through forced RLS; separate default-off consultation gate; no-store |
| POST | `/v1/tenants/{tenantId}/cases` | Create immutable service case plus initial consent snapshot and server-owned catalog version | Valid Bearer token; selected tenant RLS; staff role; idempotency; server policy/catalog versions; release gate |
| GET | `/v1/tenants/{tenantId}/cases` | Read a paginated service-case history and latest consent state per scope | Valid Bearer token; selected tenant RLS; release gate; page size 1–50 |
| GET | `/v1/tenants/{tenantId}/clients` | Read a paginated pseudonymous client directory derived from retained cases | Valid Bearer token; selected tenant RLS; case-storage release gate; page size 1–50 |
| GET | `/v1/tenants/{tenantId}/clients/{clientRef}/cases` | Read one pseudonymous client's paginated minimized service history | Valid Bearer token; selected tenant RLS; case-storage release gate; page size 1–50; exact client reference filter |
| GET | `/v1/tenants/{tenantId}/clients/{clientRef}/cases/{caseId}` | Read one case only when tenant, client reference, and case ID all match | Valid Bearer token; selected tenant RLS; case-storage release gate |
| GET | `/v1/tenants/{tenantId}/cases/{caseId}` | Read one service case and latest consent state per scope | Valid Bearer token; selected tenant RLS; release gate |
| POST | `/v1/tenants/{tenantId}/cases/{caseId}/consents` | Append a non-retention consent decision/revocation event | Valid Bearer token; selected tenant RLS; staff role; idempotency; case-storage gate |
| POST | `/v1/tenants/{tenantId}/cases/{caseId}/retention-deletion` | Revoke `salon_record` retention and atomically delete the case and dependent evidence | Valid Bearer token; active staff membership; idempotency; separate `COLORIST_RETENTION_DELETION_ENABLED` gate; migration 0005 |
| GET | `/v1/tenants/{tenantId}/learning-governance` | Read current salon participation, tenant jurisdiction, and matching jurisdiction approval projection | Valid Bearer token; active tenant membership; `COLORIST_LEARNING_GOVERNANCE_ENABLED=true`; migration 0006 |
| POST | `/v1/tenants/{tenantId}/learning-participation` | Append a versioned salon participation decision | Valid Bearer token; owner/admin enforced by database function; idempotency; server-configured agreement version; learning governance gate; migration 0006 |
| POST | `/v1/tenants/{tenantId}/learning-jurisdiction` | Append a tenant jurisdiction declaration or clear event | Valid Bearer token; owner/admin enforced by database function; idempotency; learning governance gate; migration 0006; does not grant legal approval |
| POST | `/v1/tenants/{tenantId}/cases/{caseId}/learning-quality-review` | Append an idempotent professional quality decision | Valid Bearer token; active owner/admin/colorist enforced by migration 0007 function; case-storage gate plus separate default-off review gate; server-configured review version; idempotency |
| POST | `/v1/tenants/{tenantId}/diagnosis-decisions/preview` | Validate a diagnosis and return a non-persisted safety decision plus server-resolved product-line evidence readiness | Valid Bearer token; active tenant staff membership; exact diagnosis schema; tenant catalog context from forced RLS; server-only evidence registry and reviewer verifier; no-store; formula and chemical execution always false |
| POST | `/v1/tenants/{tenantId}/formula-requests` | Record a structured formula-request envelope and acquire one pending-outcome lock for the requesting stylist | Valid Bearer token; active staff membership through forced RLS; idempotency; server-stamped catalog/rule-set versions; separate default-off formula-request gate |
| GET | `/v1/tenants/{tenantId}/formula-requests/pending` | Read the current stylist's pending formula request after refresh/re-authentication | Valid Bearer token; selected tenant RLS; default-off formula-request gate; no-store |
| POST | `/v1/tenants/{tenantId}/formula-requests/{requestId}/outcome` | Append actual product use and observed result, or an explicit not-applied terminal exception, then release the stylist lock | Valid Bearer token; active requester or owner/admin exception; idempotency; atomic SECURITY DEFINER transition; default-off formula-request gate |

## Diagnosis preview and evidence readiness

`POST /v1/tenants/{tenantId}/diagnosis-decisions/preview` accepts exactly `{ "diagnosis": ... }`. The API authenticates the caller, checks active tenant membership, validates the complete diagnosis schema, then reads the tenant catalog context through forced RLS. Market and product-line scope, the assessment timestamp, evidence registry, and reviewer verification are server-owned. Client-supplied scope, claim IDs, evidence statuses, and dates are rejected.

The response contains a non-persisted decision and an `evidenceResolution` product-line readiness summary. Readiness is evaluated only for an explicitly supported product-line ID and exact market/product-line claim scope. A project-owner attestation is reported as `mapping_confirmation_required`. When no exact-market claims exist but one or more Elgon claims for the same product line have `scope.market: null`, readiness is reported as `market_scope_unestablished` and the response exposes their count as `unestablishedMarketClaimCount`. These claims are not evaluated or treated as applicable to the requested market. `no_applicable_claims` is reserved for a product line with neither exact-market claims nor unestablished-market claims. `evaluatedClaimCount` and `blockedClaimCount` count only exact-market claims actually evaluated; the separate unestablished count avoids implying those claims were evaluated. If exact-market claims and unestablished claims coexist, the exact-market claims are evaluated and the unestablished count remains visible. Claim conflicts and blocked evidence remain explicit. Reviewer credentials are checked only through the restricted server-side database function.

**Product-line readiness is not diagnosis-specific evidence.** The diagnosis-to-claim mapping is not configured, so the API always evaluates the diagnosis with `evidenceStatus: "not_resolved"`, even when `evidenceResolution.status` is `scope_verified`. This intentionally prevents unrelated product-line claims from being treated as proof for a particular diagnosis. The preview is never persisted, and both formula generation and chemical execution remain literal `false`.


The response's `diagnosisClaimMapping` object is a separate diagnosis-specific resolution result:

- `status`: one of `scope_unavailable`, `invalid_registry`, `not_configured`, `no_service_match`, `ambiguous_proposals`, `diagnosis_fields_incomplete`, or `proposal_pending_review`.
- `reasonCodes`: machine-readable reasons for the returned status.
- `matchingProposalCount`: number of proposals matching the validated service in the server-resolved scope.
- `unresolvedDiagnosisFields`: entries containing an allowlisted diagnosis field path and state `missing` or `unknown`.
- `formulaGenerationAllowed` and `chemicalExecutionAllowed`: literal `false` for every status.

A `not_configured` status means an eligible server-resolved market/product-line scope was available but the canonical mapping registry contained no mappings. `scope_unavailable` means the request did not qualify for mapping evaluation (for example, the catalog applicability basis was only a project-owner attestation). A complete diagnosis or matching proposal never changes a proposal into an approved mapping. The API does not return claim IDs from client input and does not infer a mapping from a service name.

The endpoint returns `Cache-Control: no-store`. Missing or expired catalog context is treated as unavailable evidence; resolver/database failures return a generic 503. It does not activate formula requests, chemical calculations, learning, or any production gate.

## Formula request lifecycle

The formula-request API is a backend lifecycle foundation, not a formula generator. It records a structured request envelope containing the pseudonymous client reference, diagnosis snapshot, diagnosis schema version, service, market, and server-stamped Elgon catalog/rule-set versions. It does not return a chemical formula, calculate quantities, or authorize execution. Both `formulaGenerationAllowed` and `chemicalExecutionAllowed` remain literal false.

- One pending request is allowed per `(tenant, verified stylist subject)`. A PostgreSQL unique key is authoritative; advisory locks serialize retries and concurrent creates. A second request returns `409 formula_request_outcome_required`.
- Request and lock rows are append-only for the API runtime. The runtime cannot update/delete a request or directly insert/read outcomes.
- The lock is released only by `app.record_formula_request_outcome`, which atomically inserts an immutable outcome, appends an audit event, and deletes exactly one lock.
- An `applied` outcome requires structured actual work and an observed result for every worked zone. The actual-work snapshot is distinct from the original request snapshot.
- `not_applied` is a distinct terminal exception with a fixed reason code. It is never represented as a successful service result. Owner/admin may close another staff member's request only with `administrative_closure`.
- Request creation and outcome recording are idempotent. Same-key/same-payload retries replay; changed payloads conflict.
- Diagnosis and outcome payloads reject common direct-identifier fields and free-text notes. This is a minimization control, not a guarantee against identifying content in every structured value.
- Formula request data is private operational data. Retention/deletion integration, UI workflow integration, and production policy review remain release gates. Do not enable the server gate or use real customer data until those controls are approved and tested.

The formula-request gate requires `COLORIST_FORMULA_REQUESTS_ENABLED=true`, `COLORIST_FORMULA_CATALOG_VERSION`, and `COLORIST_FORMULA_RULE_SET_VERSION`. None is set by the deployment workflow. The endpoint remains unavailable by default.

## Case persistence contract

Case creation accepts only the following top-level fields:

- `clientRef`: opaque pseudonymous reference (8–120 characters; no name/contact details).
- `serviceKey` and positive integer `schemaVersion`.
- JSON objects `diagnosis`, `plannedSnapshot`, `actualWork`, and `observedResult`.
- Exactly three consent decisions: `salon_record`, `secondary_learning`, and `photography`.

The initial `salon_record` decision must be `granted`. The other scopes must still have explicit `granted`, `denied`, or `revoked` decisions. The policy version and decision timestamp are assigned server-side; the browser cannot backdate or select a policy version. The API resolves `serviceKey` through the server-only `COLORIST_SERVICE_CATALOG_VERSIONS` map and stores the mapped `catalog_version` in the case row. The browser cannot submit or override this value. A missing or invalid map entry returns 503 before persistence.

The server rejects common direct-identifier field names recursively, unknown top-level fields, unsafe object shapes, oversized payloads, and malformed pseudonymous references. This is a minimization guard, not a guarantee that free text cannot contain identifying information. Staff instructions must prohibit names, contact details, addresses, identifying notes, and photo bytes/URLs. Photo storage is not implemented.

Every create request requires an `Idempotency-Key`. A tenant-scoped unique key plus SHA-256 canonical request fingerprint makes identical retries safe and conflicting key reuse return 409. The case and all three initial consent events plus the audit event are committed in one database transaction.

## Pseudonymous client directory

The client directory is a read-only projection over `app.service_cases`; it does not create a second client identity store or add personally identifying fields. It returns only the opaque `clientRef`, retained service count, first and last retained case-record timestamps. It uses tenant-scoped transaction context and forced RLS, is disabled with the case-storage gate, and responds with `Cache-Control: no-store`. Pagination is keyset-based on last service time plus client reference. The cursor is an ordering aid, never an authorization credential. The directory does not return names, contact details, photographs, notes, diagnosis, formula, product use, or outcome payloads. A client reference remains pseudonymous/linkable data and must not encode a person's name or contact details.

The client history route filters by the exact `clientRef` inside the same tenant-scoped transaction and returns the case-history summary allow-list only. Its detail route checks the requested case against that same client reference and returns the same 404 for a missing case or a client-reference mismatch. Both routes use `Cache-Control: no-store`, the existing case-storage gate, and forced tenant RLS. No new identity table is introduced; migration 0011 adds only the supporting tenant/client/time index.

## Case history pagination

The tenant case-history endpoint defaults to 20 records and accepts a maximum page size of 50. Results are ordered by `created_at DESC, id DESC`. The list response is an explicit summary allow-list: case ID, tenant ID, pseudonymous client reference, service key, case version, creation timestamp, and current consent state. It does not select or return diagnosis, planned snapshot, actual work, or observed-result JSON. Full case details are fetched only through the separate on-demand `GET /v1/tenants/{tenantId}/cases/{caseId}` endpoint after a user opens a row. The opaque URL-safe cursor contains only the last row's timestamp and UUID; it is validated before use and is not an authorization credential. Each page is read in one tenant-scoped transaction, and current consent state is fetched in a single bounded query for the page. Responses are marked `Cache-Control: no-store`. The API never accepts a tenant identity from the cursor; tenant scope comes exclusively from the path plus verified subject and forced RLS.

## Consent behavior

Consent decisions are append-only events. Current state is projected from the latest event for each scope; historical decisions are not overwritten.

- `secondary_learning` and `photography` can be explicitly denied or later revoked.
- A `salon_record` revocation is handled only by the retention-deletion endpoint below. It is never appended as a standalone event while the underlying case remains retained.
- Consent writes require their own idempotency key and canonical request fingerprint.
- The API stamps the event time and policy version server-side.
- No learning contribution is created by a consent grant or by case creation.

## Salon-record retention revocation and deletion

The dedicated retention endpoint does not accept a request body. It requires a tenant-scoped `Idempotency-Key` and is independently controlled by `COLORIST_RETENTION_DELETION_ENABLED=true`. It remains disabled when the variable is absent or false, even if ordinary case storage is enabled.

A successful operation runs in one PostgreSQL transaction and:

1. Verifies the transaction-local tenant and subject against an active owner/admin/colorist/assistant membership.
2. Serializes deletion retries and case creation/replay using transaction-scoped advisory locks.
3. Writes a minimal replay tombstone containing the tenant ID, SHA-256 request-key hashes, a request fingerprint, the fixed `salon_record` scope, and deletion time. It does not retain the case ID, client reference, staff subject, notes, or service payload.
4. Deletes ingestion receipts for the case and removes its learning contribution. Migration 0005 enforces a one-to-one contribution-to-receipt relationship and the delete function also checks for any other reference before removal.
5. Deletes all consent events, case-referencing audit events, and the operational service case in the same transaction.

The runtime role receives no direct INSERT/UPDATE/DELETE grants on the tombstone or any operational/learning table. It can read its tenant-scoped tombstones and execute one fixed SECURITY DEFINER function. The function uses a pinned `pg_catalog` search path and rechecks membership explicitly because its owner bypasses RLS.

Identical deletion retries return `already_deleted`; reuse of a deletion key with a different request returns 409. A new case-create request using the original deleted case key returns 410 and cannot recreate the case. Inaccessible cases return the same 404. Any failed delete rolls back the tombstone and all dependent deletes.

The tombstone is deliberately retained to prevent a delayed/replayed create request from resurrecting deleted data. Its retention period and the broader legal retention policy still require owner/privacy approval. This endpoint is a backend contract and typed API-client method only; no delete button or production workflow is exposed in this change.

## Release gate

Case endpoints return `503 case_storage_disabled` unless both server-side conditions are met:

- `COLORIST_CASES_ENABLED=true`
- `COLORIST_CONSENT_POLICY_VERSION` is set to the reviewed policy version.

The deployment workflow does not set the case-storage or retention-deletion gates. This PR cannot activate either path. Migration 0005 is not applied to the live Neon database and the deployed Function is not updated. A legal/privacy-reviewed consent and tombstone-retention policy plus explicit migration/deployment approval are required before real salon data.

## Tenant authorization and database transactions

For every tenant-scoped read/write:

1. Verify the Bearer token and derive the subject from signed claims.
2. Validate tenant and case path identifiers.
3. Start a PostgreSQL transaction using the restricted API login.
4. Set `app.user_subject` and `app.tenant_id` transaction-locally with parameterized `set_config(..., true)`.
5. Assume `colorist_api_runtime` using `SET LOCAL ROLE`.
6. Rely on forced RLS to enforce active membership and selected-tenant isolation.
7. Commit or roll back before releasing the pooled connection.

The migration separates read policies from insert policies. Only active `owner`, `admin`, `colorist`, and `assistant` memberships may create cases, append consent events, or write audit events. `viewer` remains read-only. Database grants remain append-only for ordinary operations: no direct UPDATE or DELETE is granted to the API runtime. Retention deletion is limited to the single reviewed SECURITY DEFINER function; the runtime cannot issue table DELETE statements.

## Aggregate insight endpoint (implemented in source; disabled by default)

| Method | Path | Purpose | Gate |
|---|---|---|---|
| GET | `/v1/learning/insights` | Fixed-shape aggregate-only descriptive insights; requires verified identity and active salon membership | `COLORIST_LEARNING_INSIGHTS_ENABLED=true`; source minimum cohort 20 and per-category suppression; no query filters or contribution-level reads |

Trusted learning ingestion is implemented in source at `POST /v1/tenants/{tenantId}/cases/{caseId}/learning-ingestion`; see the status and contract below. It is not a planned endpoint.

## Tenant learning governance API

All three routes require a verified Bearer token and return `Cache-Control: no-store`. They return `503 learning_governance_disabled` unless `COLORIST_LEARNING_GOVERNANCE_ENABLED=true`; the setting is false by default.

- `GET /v1/tenants/{tenantId}/learning-governance` returns the minimal participation decision/version/time and tenant jurisdiction declaration plus the matching operator approval decision/version/effective/recorded times. It does not expose the internal approval reference. Inaccessible tenants return the same 404.
- `POST /v1/tenants/{tenantId}/learning-participation` accepts exactly `{ "decision": "granted" | "denied" | "revoked" }`. The agreement version is read only from `COLORIST_LEARNING_PARTICIPATION_AGREEMENT_VERSION`; a missing/invalid version disables this write and client-supplied version fields are rejected.
- `POST /v1/tenants/{tenantId}/learning-jurisdiction` accepts exactly `{ "jurisdictionCode": "JO" }` or `{ "jurisdictionCode": null }` to append a clear event. Only the uppercase two-letter shape is validated; this is not full ISO registry validation and does not imply legal approval.

Both writes require an `Idempotency-Key`. The API computes a SHA-256 request fingerprint from the validated operation and server-controlled agreement version where applicable. It passes the verified subject and tenant into a transaction-local context and calls only the migration 0006 SECURITY DEFINER functions. Those functions independently enforce active membership, owner/admin write authority, and idempotent append-only persistence. The browser cannot supply actor identity, role, agreement version, or legal approval.

The agreement version and governance feature gate must remain unset/disabled until the agreement text and operational jurisdiction process are reviewed and migration 0006 has been applied to the intended database. PR merge alone does not authorize either live migration or gate activation.

## Tenant bootstrap

Initial tenant creation is not exposed as a public endpoint. A database operator uses `colorist_owner` in a controlled administrative session to create the tenant plus initial owner membership in one transaction. This role has `BYPASSRLS` and must never be used by the API or browser.

## Error and logging behavior

- Generic 401 responses; use 404 for inaccessible tenant-scoped resources to prevent enumeration.
- 409 for conflicting idempotency reuse; 410 when a create key has already been retired by deletion.
- 503 responses do not disclose SQL errors, database details, or private records.
- Never log request bodies, raw notes, tokens, cookies, connection strings, or client identifiers.

No production data endpoint is enabled by default. Source implementation and PR merge do not imply live database migration, deployment, or gate activation.


## Trusted learning ingestion status

The domain-level eligibility contract and trusted ingestion route are implemented in source. The route is `POST /v1/tenants/{tenantId}/cases/{caseId}/learning-ingestion` (not `/v1/learning/contributions:ingest`). It remains unavailable unless case storage, learning governance, professional quality review, and learning ingestion gates are all enabled with valid server-only policy versions. PRs #58, #69, and #71 and migrations 0008–0010 are merged to `main`; live migration state and deployed API provenance require separate read-only verification. Migration 0010 ensures the case-row `FOR KEY SHARE` wait occurs before the global governance and per-case ingestion advisory locks. The browser cannot submit contribution payloads. The API runtime has no direct access to `learning.contributions` or `audit.ingestion_receipts`; it receives only EXECUTE on the constrained ingestion function. Do not broaden these grants. No learning contribution is produced until every server-side consent, jurisdiction, catalog, quality, and source-data check passes.


## Trusted learning ingestion (merged source; disabled by default)

`POST /v1/tenants/{tenantId}/cases/{caseId}/learning-ingestion`

- Authentication: verified Bearer token.
- Request: no body; the API rejects any request body. Caller supplies only tenant/case path identifiers and a required `Idempotency-Key`.
- Gates: case storage, tenant learning governance, professional quality review, and learning ingestion must all be enabled. `COLORIST_LEARNING_INGESTION_ENABLED` defaults false; `COLORIST_LEARNING_INGESTION_POLICY_VERSION` must be server-configured.
- Processing: server loads the tenant-scoped immutable case and minimal current-evidence projection, builds a seven-field minimized candidate, and calls the database's single SECURITY DEFINER ingestion function. The database independently rechecks all eligibility evidence and serializes against governance changes.
- Responses: `201 accepted`; `200 awaiting_review`, `withheld`, or replay statuses; `404 case_not_found`; `409 idempotency_conflict` or `case_already_processed`; `503 learning_ingestion_disabled` or temporary failure.
- Pending review: only when every non-quality gate and source-data check passes, the database returns `awaiting_review` without consuming an ingestion receipt. The same key may be retried after review.
- Withdrawal: later consent/governance/quality changes withdraw the contribution transactionally. A withdrawn receipt cannot be replayed into a new contribution.
- Privacy: no case/client/staff IDs, product codes, measured grams, developer labels, free text, photos, or exact timestamps enter `learning.contributions`. Contribution IDs are random and observation/creation time is month-bucketed.

This route was merged by PR #58 and hardened by PRs #69 and #71. It does not enable learning, expose raw contribution reads, or add aggregate insights. Migrations 0008–0010 remain subject to separate live approval and verification; the deployed Neon Function must be separately verified. See [Trusted Learning Ingestion](TRUSTED_LEARNING_INGESTION.md).


## Consultation create/read lifecycle (default-off API)

`POST /v1/tenants/{tenantId}/consultations` creates a tenant-scoped consultation aggregate from a validated schema-v2 diagnosis. `GET /v1/tenants/{tenantId}/consultations/{consultationId}` restores one consultation after navigation or re-authentication.

- Both endpoints require a verified bearer identity, an active tenant membership, tenant-scoped forced RLS, and `Cache-Control: no-store`.
- Creation is limited to owner/admin/colorist/assistant roles. The database INSERT policy is authoritative; viewers cannot create consultations. Active tenant members may read within their tenant.
- The request must explicitly grant salon-record consent and separately state whether secondary learning is granted or denied. The server stamps the configured consent policy version and consenting subject; the browser cannot select market, service key, or policy version.
- Market is resolved from the server-owned tenant catalog context. Only the currently supported database markets IT and JO are accepted; unsupported or missing mappings fail closed.
- The persisted diagnosis is an allowlisted snapshot. Free-text notes, chemical-history details/dates, and product/instruction references are excluded. Structured safety observations remain available to authorized salon staff; no raw request body is persisted.
- The caller must supply an `Idempotency-Key`. Only its SHA-256 digest and a canonical request fingerprint are persisted. Same key/same fingerprint replays the original consultation; same key/different fingerprint returns 409.
- The API gate requires both `COLORIST_CONSULTATIONS_ENABLED=true` and a valid `COLORIST_CONSULTATION_CONSENT_POLICY_VERSION`. Both remain default-off unless explicitly configured.

The API does not update or delete consultation rows. Versioned diagnosis updates, formula-request linkage, service-case linkage, and the complete retention transaction remain separate future slices. Formula generation and chemical execution remain literal false; this endpoint is consultation persistence, not a formula engine.


## Authenticated Oxi-Cream artifact transcription event

### `POST /v1/evidence/artifacts/oxi-cream/transcription-events`

- Authentication: required Neon Managed Better Auth bearer token. The server derives the issuer from configured auth settings and the subject from the cryptographically verified token.
- Tenant: not applicable; this is a global manufacturer-artifact review record, not salon/client data.
- Required header: `Idempotency-Key` (16–160 ASCII characters from `[A-Za-z0-9._:-]`).
- Content type: `application/json`.
- Exact request keys:
  - `reviewerRef`: operator-provisioned opaque reviewer reference. It is not authority by itself.
  - `cellId`: one of the 81 cells present in the committed Oxi-Cream review manifest.
  - `printedContent`: one exact allowlisted selector value: `R`, `S`, `D`, `3% / 10 Vol`, `3-6% / 10-20 Vol`, `6% / 20 Vol`, or `9% / 30 Vol`. Arbitrary free text is rejected to prevent unrelated data from entering the global evidence store.
- The API derives source ID, SHA-256 reference, product line, source market, page, section, row, and column from the validated static review manifest. The client cannot choose these values or submit reviewer role, issuer, subject, review time, technical interpretation, or execution state.
- The database function binds the reviewer reference to the exact server-derived issuer and verified token subject, then checks current identity verification and the active `transcriber` grant for Italy / Moda&Styling before appending the event.
- Same reviewer + idempotency key + same fingerprint returns the original event; same key with changed content returns 409.
- Success returns an opaque `AREV-<uuid>` event ID, `TRANSCRIBED`, `NOT_REVIEWED`, `REVIEWER_IDENTITY_AND_SCOPE_CHECK_PASSED`, null technical interpretation, and `not_executable`.
- Errors: 400 invalid request/key, 401 missing/invalid token, 403 reviewer identity/scope not authorized, 404 manifest cell unavailable, 409 idempotency conflict, 503 unavailable source/dependency.
- Responses are `Cache-Control: no-store`. The route has no application-level rate limiter in this slice; gateway/provider abuse limits are **UNKNOWN / NOT VERIFIED** and must be established before broad operational access.

The method is recorded as `SELF_ATTESTED_ORIGINAL_ARTIFACT_VISUAL_INSPECTION`: this is the reviewer's assertion, not machine proof that the original PDF bytes were opened or inspected. The committed SHA is a reference binding, not a byte re-hash by this endpoint. At the time this transcription route was introduced, independent review was not yet available; it is now implemented by the separate route documented below. The event is not merged into the static manifest or evidence resolver, does not update technical interpretation, and cannot promote Manufacturer Knowledge or enable formulas. The database runtime receives no direct table access; it can execute only the constrained append function. Migration 0019 and the API route remain source-only until separately applied/deployed and verified. Independent second-person comparison is implemented by the separate route documented below; a transcription event alone remains NOT_REVIEWED.

## Independent Oxi-Cream transcription review event

### `POST /v1/evidence/artifacts/oxi-cream/independent-review-events`

- Authentication: required Neon Managed Better Auth bearer token. Issuer and opaque subject are derived from server configuration and the verified token.
- Required header: `Idempotency-Key`; request body is bounded JSON with exactly `reviewerRef`, `transcriptionEventId`, `cellId`, and `independentlyObservedContent`. The observed text must be one of the same seven exact printed selector values; arbitrary free text is rejected.
- The client must reference one existing `AREV-<uuid>` transcriber event and the same cell ID. The server derives source scope and locator from the static manifest; the database loads the immutable transcription event and independently verifies the reviewer identity and active `independent_reviewer` scope.
- The database rejects the original transcriber as reviewer, binds the reviewer reference to the exact authenticated issuer/subject, and records either `MATCHED` (exact text equality) or `DISCREPANCY`. Each reviewer can submit one review per transcription event; retries are idempotent and changed-payload reuse conflicts.
- Success returns an opaque `ARVW-<uuid>` event ID, `reviewOutcome`, and `reviewEventStatus` (`MATCHED` or `DISCREPANCY`). The self-attested method is exposed as `reviewMethodClaim`; it is not proof of actual inspection. A match means text agreement only. A discrepancy remains an explicit conflict signal; neither outcome changes the transcription event's own `independentReviewStatus=NOT_REVIEWED`, manifest, evidence resolver, or manufacturer knowledge.
- Errors: 400 invalid request/key, 401 missing/invalid token, 403 reviewer identity/scope not authorized or same reviewer as transcriber, 404 source transcription event/cell not found, 409 idempotency or duplicate-review conflict, 503 unavailable writer/dependency.
- The review event is append-only, forced-RLS, and inaccessible directly to runtime roles. Runtime receives EXECUTE only on the narrowly scoped database function. Responses are `Cache-Control: no-store`.

Artifact-review role/scope authorization is not professional qualification, manufacturer authority, or proof that the original PDF bytes were verified. The review method is a second person's self-attested visual comparison. Even `MATCHED` does not promote the field to `INDEPENDENTLY_VERIFIED`, `VERIFIED_FOR_SCOPE`, or executable knowledge. Migration 0020 and the route are source-only until separately applied/deployed and verified. No live migration, reviewer provisioning, or deployment is included.
