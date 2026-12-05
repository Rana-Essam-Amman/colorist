# Colorist backend security model

## Status

The last direct read-only live-schema inspection on 2026-11-30 (before PRs #71 and #72 merged) found only migrations 0001–0003 in `audit.schema_migrations`; migrations 0004–0009 were not recorded as applied at that time. PR #71 subsequently merged forward migration 0010, and PR #72 corrected the Neon Managed Auth JWT audience contract. The client-history implementation adds source migration 0011 for its tenant/client/time index; it is not applied to the live database. These source merges do not apply migrations or deploy the Function; the live ledger and deployment must be rechecked before any operational use. PRs #55, #57, #58, #69, #71, and #72 are merged. Learning governance, quality review, and ingestion remain default-off; required agreement/review/policy versions and catalog mappings require separate operator approvals. Neon Managed Better Auth is provisioned in the separate `neon_auth` schema. No customer data or salon tenants are approved for production use.

## Trust boundaries

- Browser/PWA is an untrusted client. It never receives a database URL, owner credential, server secret, or authority to approve learning.
- Managed Better Auth issues identity tokens. The API verifies EdDSA signatures and the exact issuer against JWKS, and requires `sub` and `exp`. The current Neon Managed Auth token contract does not require an `aud` claim; enforce an audience only if the configured token contract explicitly requires one.
- The API resolves active tenant memberships server-side and sets transaction-local PostgreSQL context.
- Operational case data remains tenant-scoped in `app`.
- Learning contributions live in a separate schema and deliberately omit tenant, client, and employee identifiers.
- Ingestion receipts and audit events record minimal policy and outcome metadata, not copies of consultation notes or payloads.
- Manufacturer rules remain a separate immutable knowledge domain. Observed outcomes cannot modify shade mappings, ratios, corrector doses, developer, timing, compatibility, or safety rules.

## Database rules

- Tenant tables use PostgreSQL RLS and `FORCE ROW LEVEL SECURITY`.
- The API sets `app.tenant_id` and `app.user_subject` with transaction-local `set_config(..., true)` only after verifying identity and active membership.
- Never trust tenant IDs, staff IDs, roles, consent approvals, jurisdiction, or quality approval supplied by the browser.
- Neon `colorist_owner` is privileged and has `BYPASSRLS`. It is restricted to operator-controlled migrations and manual bootstrap. It must never be used by the API or exposed to the browser.
- Runtime roles are separate from the owner, non-superuser, and `NOBYPASSRLS`.
- API operations use one database transaction per request. Session-level tenant context is prohibited.
- Consent and audit records are append-only at the privilege layer. Runtime grants do not include UPDATE or DELETE. Migration 0006 adds append-only salon learning participation and tenant jurisdiction event histories; direct runtime table access is denied and writes are available only through narrowly scoped SECURITY DEFINER functions that re-check active owner/admin membership.
- Learning contributions have RLS enabled, no policies, and no application runtime grants.

- Migration 0014 adds `app.tenant_catalog_contexts`: an operator-provisioned market/product-line/catalog mapping. The API runtime has SELECT only, and forced RLS requires the verified subject's active membership in the selected active tenant. No tenant mapping is seeded by the migration. Project-owner attestation is not manufacturer or regulatory confirmation; the API exposes the basis explicitly and keeps formula generation and chemical execution disabled.
- Migration 0015 adds an operator-managed reviewer identity/credential registry with immutable records and append-only verification/revocation events. Forced RLS has no runtime policies; the API runtime receives EXECUTE on one pinned-search-path SECURITY DEFINER boolean verifier only, with no direct table access or write capability. Verification checks identity and credential status at review time and current assessment time, exact reviewer role, market/product-line scope, and credential validity. The database records operator provenance but does not contact issuers; a verification event is trustworthy only when an authorized operator has actually checked the referenced issuer/public registry/credential evidence. No reviewer records are seeded, and the migration is not applied to live Neon.


## Trusted learning ingestion boundary (merged source; not activated)

Migration 0008 introduces one SECURITY DEFINER ingestion function. Forward migrations 0009 and 0010 replace that function without rewriting earlier migrations. Migration 0009 adds a case-row `FOR KEY SHARE` lock to serialize ingestion with retention deletion; migration 0010 moves that row lock ahead of both the global governance and per-case ingestion advisory locks, preventing a deletion-first wait from holding the global lock. PR #71 adds a real multi-session regression proving the global lock remains available while ingestion waits on the case row. The API runtime receives EXECUTE on that function only; it receives no direct learning contribution or ingestion receipt table privileges. The membership resolver receives no execute grant. The function pins its search path, checks active tenant membership and transaction-local identity/tenant context, and rechecks all current evidence before writing.

The endpoint accepts only tenant/case path parameters and an idempotency key. It rejects a request body. The server builds a seven-field minimized candidate from persisted case data; no client-supplied consent, jurisdiction, approval, quality review, or contribution fields are accepted. Database-side checks remain authoritative and serialize ingestion against consent/governance changes.

At most one contribution is stored per case. A missing quality review is retryable without consuming a receipt only when all other evidence and source data are valid. Missing/denied/revoked/late non-quality evidence is withheld and cannot be historically backfilled. Accepted contributions are deleted transactionally when consent or governance changes invalidate them, while the restricted receipt retains minimal withdrawal metadata.

Contribution IDs are independent random UUIDs; contribution timestamps are reduced to a UTC month bucket. Raw notes, photos, photo references, product codes, grams, developer labels, case/client/staff identifiers, and exact event timestamps do not enter the learning contribution. PR #58 merged the route and migration 0008; PR #69 added migration 0009; PR #71 added migration 0010 to correct lock ordering. The last live-schema snapshot predates PR #71 and found only migrations 0001–0003 recorded; migrations 0010 and the proposed 0011 index have not been verified against the live ledger. The deployed Function must also be re-verified. All gates remain disabled by default. No live migration, deployment, or gate activation is included. See [Trusted Learning Ingestion](TRUSTED_LEARNING_INGESTION.md).

## Identity provider

Neon Managed Better Auth is enabled with the Better Auth provider. Email/password authentication requires OTP email verification; sessions are revoked on password reset. User registration is currently enabled for controlled testing, but registration alone grants no tenant access. Active `app.tenant_memberships` rows remain the only source of salon membership and role authorization.

Production trusted origins are not yet configured. Do not enable a production frontend until its exact origin is added. Do not rely on social sign-in until its provider credentials and redirect origins are reviewed.

## Membership discovery before tenant context

Migration `0002_membership_resolution.sql` introduces `colorist_membership_resolver`:

- `NOLOGIN`, `NOINHERIT`, and `NOBYPASSRLS`.
- SELECT only on `app.tenants` and `app.tenant_memberships`.
- RLS scopes memberships to transaction-local `app.user_subject`; tenant rows appear only for active memberships.
- The API sets `app.user_subject` from the subject claim of a cryptographically verified token, then executes `SET LOCAL ROLE colorist_api_runtime` followed by `SET LOCAL ROLE colorist_membership_resolver` in a short resolver transaction.
- PostgreSQL custom settings are not cryptographic. The trust anchor is the server-only API login and verified-token handling. Never accept subject from request JSON, query parameters, or caller-selected headers.

## API runtime role

Migration `0003_runtime_roles_and_tenant_rls.sql` introduces `colorist_api_runtime`:

- `NOLOGIN`, `NOINHERIT`, and `NOBYPASSRLS`; it is a capability role, not a connection credential.
- It may assume `colorist_membership_resolver` only for membership discovery.
- It has narrowly scoped SELECT/INSERT grants for operational cases and consent events, and INSERT for audit events.
- It has no direct UPDATE/DELETE, tenant bootstrap, ingestion-receipt, or `learning.contributions` privileges. Migration 0005 adds only tenant-scoped SELECT on minimal retention tombstones and EXECUTE on one constrained SECURITY DEFINER deletion function.
- No login role or password is committed to source control. The deployment login must be provisioned separately as `LOGIN NOINHERIT NOBYPASSRLS`, then granted membership in `colorist_api_runtime`. It must receive no direct table grants.
- The API must use `COLORIST_API_DATABASE_URL`, never Neon's automatically injected owner `DATABASE_URL`.

## Formula request lifecycle boundary (migration 0013)

Formula requests and pending locks are private tenant operational records. The API runtime may SELECT/INSERT only the requesting stylist's immutable request and lock rows under forced RLS; it has no UPDATE/DELETE capability on either table and no direct access to outcome rows. A unique database key enforces one pending request per tenant/stylist.

The NOLOGIN `colorist_formula_lifecycle_writer` role has BYPASSRLS only to own one pinned-search-path SECURITY DEFINER outcome function. It receives narrowly scoped SELECT on the lifecycle/membership records, INSERT on immutable outcomes and audit events, and DELETE on pending locks. No login or API role can assume this writer role. The function independently validates transaction-local verified tenant/subject context, active membership, requester identity (or owner/admin administrative closure), idempotency, and the matching pending lock. It atomically inserts the outcome, appends the audit event, and releases exactly one lock.

The API runtime cannot read or write outcome rows directly. Formula request creation and outcome recording are behind `COLORIST_FORMULA_REQUESTS_ENABLED`, `COLORIST_FORMULA_CATALOG_VERSION`, and `COLORIST_FORMULA_RULE_SET_VERSION`, all absent from the deployment workflow. The lifecycle currently stores only a minimized request envelope and structured actual/outcome evidence; it does not generate or authorize formulas. Retention/deletion integration and UI integration remain release blockers. Do not use real customer data or enable the gate until those are separately reviewed.

## Tenant bootstrap

- Initial tenant creation remains an operator-controlled database-owner operation, not a public signup or browser API.
- The operator verifies the owner's identity subject against Managed Better Auth and inserts the tenant plus initial active owner membership in one controlled transaction.
- No API or resolver role receives INSERT on tenants or memberships.
- Self-service tenant creation is out of scope until a separately reviewed provisioning workflow exists.

## Data minimization and global learning

- No client name, phone, email, photo, photo reference, raw consultation notes, or cross-salon subject identifier belongs in `learning.contributions`.
- Private salon operational data is not automatically eligible for learning. Migration 0006 adds versioned salon participation events and tenant jurisdiction declarations, but does not approve any jurisdiction. The tenant governance API exposes these records without granting legal approval.
- Migration 0007 adds operator-only staff-policy and exact service/catalog approval histories plus tenant-scoped professional quality-review events. The runtime can read a minimized per-case evidence projection and append a quality review only through a constrained SECURITY DEFINER function; direct table access remains denied. PR #57 adds a separately gated HTTP route and stamps new case catalog versions from server-only configuration.
- Trusted ingestion must recheck salon-record consent, secondary-learning consent, jurisdiction, catalog/schema applicability, idempotency, and professional quality gates on the server. Approval time is the later of legal/policy effective time and database-recorded time; later approvals must never backfill earlier cases.
- Migration 0005 implements a gated, atomic withdrawal path: it removes case receipts and retracts the linked learning contribution. Migration 0005 enforces a one-to-one contribution-to-receipt relationship, and the deletion function checks for any other reference before removal. A minimal tombstone stores tenant scope, SHA-256 request-key hashes, request fingerprint, fixed revoked scope, and deletion time; it does not retain case/client/staff identifiers or case payloads. The tombstone retention period remains a policy decision and must be approved before real data.
- Aggregate output remains descriptive, minimum cohort 20, with rare subgroup suppression and anti-differencing. This threshold is not an anonymity guarantee.
- No salon/employee rankings, individual case retrieval, small-cohort inference, prediction, or technical formula recommendations.

## Deliberately not enabled

- Production frontend trusted origin and production CORS allow-list.
- Real-account verification of valid-token membership discovery, membership revocation, and cross-tenant denial.
- Case persistence, consent mutation, paginated history, tenant learning governance routes, server-owned catalog stamping, and the quality-review API are implemented in source behind disabled-by-default gates. The updated API is not deployed and storage is not enabled. The last verified live ledger snapshot (before PRs #71/#72 merged) recorded only migrations 0001–0003. Trusted learning ingestion remains unavailable operationally until migrations 0008–0010, API deployment, policy configuration, and all gates are separately approved and verified. Client-specific service history additionally requires migration 0011 to be reviewed and applied before relying on its optimized access path. Aggregate-reader access is implemented in source by migration 0012 and a fixed-shape SECURITY DEFINER function owned by a dedicated NOLOGIN BYPASSRLS reader role; the API runtime receives EXECUTE only. The route is default-off and returns aggregates only. Migration 0012 is not applied to live Neon and the API deployment/gate remain unverified.
- Tenant catalog context migration 0014 and its API endpoint are source-only; migration 0014 is not applied to live Neon, no tenant context rows are seeded, and no production deployment is asserted. The Jordan mapping remains classified as project-owner attestation, not manufacturer confirmation.
- Reviewer credential migration 0015 and its server-side verifier adapter are source-only; migration 0015 is not applied to live Neon, no reviewer identities or credentials are provisioned, and the verifier is not wired to diagnosis preview. Do not treat operator-recorded verification references as independent issuer validation.
- Formula generation, chemical execution, AI prediction, or manufacturer-rule mutation.
- Real customer data.

## Release gates

1. Keep the merged API boundary and PostgreSQL role/RLS integration tests green.
2. Re-verify the deployed function after API changes, including valid JWT membership lookup, revoked membership denial, and transaction-context reset.
3. Complete the selected-tenant RLS authorization boundary and its regression tests.
4. Configure the exact production frontend trusted origin only after the domain is selected.
5. Review and explicitly authorize applying migrations 0004–0019 to the live database only after the API changes are merged and the migrations are verified on disposable PostgreSQL. Do not treat PR merge as migration approval.
6. Keep case persistence and retention deletion disabled until the consent policy, tombstone-retention policy, and deletion workflow are approved and the required live migration/deployment checks are completed.
7. For trusted learning ingestion, separately review and approve migrations 0008–0010, deploy and smoke-test the API route, and configure its gates only after legal/privacy and professional approvals. Review and approve migration 0012, deploy the API, and separately authorize the aggregate-insights gate only after the legal/privacy and professional requirements are satisfied. Review migration 0013 and the formula-request retention/UI integration separately; never enable its gate until those release blockers are closed.
8. Complete backup/restore, deletion, privacy, and production-readiness review before real customer data.


## Artifact reviewer role/scope authorization foundation (migration 0018)

Migration 0018 adds operator-managed, append-only role/scope grants for the two artifact-review roles: `transcriber` and `independent_reviewer`. A grant is exact to one reviewer identity, market, and product line, with an explicit validity interval and separate grant/revocation events.

The API runtime receives only EXECUTE on `app.verify_evidence_artifact_reviewer`; it receives no direct SELECT/INSERT/UPDATE/DELETE/TRUNCATE access to the new grant/event tables or the existing reviewer identity tables. The boolean verifier matches the supplied reviewer reference to the exact issuer and opaque subject reference, checks identity verification at review time and current time, and checks the role/scope grant at both times. The function pins `search_path` and returns no identity or grant rows.

These assignments are **artifact-review authorization only**. They do not establish professional qualification, manufacturer representation, regulatory authority, or correctness of a transcription. The database migration does not provision any reviewers or grants. No review-event ingestion API is added here, and the static artifact resolver remains `REVIEW_REQUIRED` until authenticated event capture and event-to-identity binding are implemented and tested. Source bytes and original-artifact inspection are separate requirements.

Migration 0018 is source-only until separately reviewed and applied. It has not been applied to live Neon, and no production API deployment or reviewer provisioning is asserted.


## Authenticated artifact transcription events (migration 0019)

Migration 0019 adds `app.evidence_artifact_transcription_events`, an append-only event table for transcriber-submitted text against the fixed Oxi-Cream selector manifest. The API runtime has no direct table privileges; it receives EXECUTE only on a pinned-search-path SECURITY DEFINER append function. The function checks the server-supplied verified issuer/subject against the reviewer identity registry and active transcriber scope grant before inserting. It stamps review/recording times in PostgreSQL and enforces reviewer-scoped idempotency.

The route accepts only reviewer reference, manifest cell ID, and printed text. Source identity/digest, market/product line, locator, issuer, subject, reviewer role, and time are server-derived. The stored review method is explicitly self-attested; this does not prove that the original PDF bytes were opened, re-hashed, or visually inspected. It is not an independent review, professional qualification, manufacturer authority, or technical interpretation.

Every new event remains `TRANSCRIBED` / `NOT_REVIEWED` / `not_executable`; no event is copied into the static manifest or consumed by the evidence resolver. The migration and route are source-only until separately applied/deployed and verified. No live Neon migration, reviewer provisioning, deployment, or feature activation is included.

## Independent artifact transcription review events (migration 0020)

Migration 0020 adds an append-only event table for a second reviewer to independently transcribe one exact Oxi-Cream cell from the original artifact and compare it with a specific transcriber event. The database binds the second reviewer reference to the verified issuer/subject, requires an active `independent_reviewer` scope for Italy / Moda&Styling, and rejects the original transcriber reviewing their own event. The result is `MATCHED` only for exact text equality; otherwise it records `DISCREPANCY`.

The API runtime has no direct table privileges and receives EXECUTE only on the pinned-search-path SECURITY DEFINER append function. Review events are immutable and idempotent. A match does not assert professional qualification, manufacturer authority, publisher revision, market applicability, or source-byte verification. Neither match nor discrepancy mutates the original transcription event or static manifest, and neither is consumed by the evidence resolver. The result remains non-executable. Migration 0020 and its route are source-only until separately applied/deployed and verified; no reviewer identities/scopes are seeded and no live operation is implied.
