# Colorist backend security model

## Status

The independent Neon project `colorist-global-hub` is in Frankfurt. A read-only live-schema recheck after PR #69 merged confirmed only migrations 0001–0003 in `audit.schema_migrations`; migrations 0004–0009 are present in `main` but are not recorded as applied in the live ledger and require separate operator approval. PR #55 (tenant learning governance), PR #57 (server-owned catalog stamping and professional quality review), PR #58 (trusted learning ingestion and withdrawal), and PR #69 (retention/ingestion row-lock serialization) are merged. Migrations 0008 and 0009 and their API behavior exist in source; merge does not mean live migration or deployment. The deployed Neon Function was last documented as predating these routes; its current deployment state must be re-verified before use. Learning governance, quality review, and ingestion remain default-off; required agreement/review/policy versions and catalog mappings must be configured by an operator only after separate approvals. Neon Managed Better Auth is provisioned in the separate `neon_auth` schema. No customer data or salon tenants are approved for production use.

## Trust boundaries

- Browser/PWA is an untrusted client. It never receives a database URL, owner credential, server secret, or authority to approve learning.
- Managed Better Auth issues identity tokens. The API verifies signatures and claims against JWKS before database access.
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

## Trusted learning ingestion boundary (merged source; not activated)

Migration 0008 introduces one SECURITY DEFINER ingestion function. Forward migration 0009 replaces that function without rewriting immutable migration 0008, adding a case-row `FOR KEY SHARE` lock after the global governance and per-case ingestion advisory locks. This serializes ingestion with retention deletion, but a deletion-first wait can hold the global governance lock and block unrelated learning operations; a follow-up forward migration is required to move the row lock ahead of the global lock. The API runtime receives EXECUTE on that function only; it receives no direct learning contribution or ingestion receipt table privileges. The membership resolver receives no execute grant. The function pins its search path, checks active tenant membership and transaction-local identity/tenant context, and rechecks all current evidence before writing.

The endpoint accepts only tenant/case path parameters and an idempotency key. It rejects a request body. The server builds a seven-field minimized candidate from persisted case data; no client-supplied consent, jurisdiction, approval, quality review, or contribution fields are accepted. Database-side checks remain authoritative and serialize ingestion against consent/governance changes.

At most one contribution is stored per case. A missing quality review is retryable without consuming a receipt only when all other evidence and source data are valid. Missing/denied/revoked/late non-quality evidence is withheld and cannot be historically backfilled. Accepted contributions are deleted transactionally when consent or governance changes invalidate them, while the restricted receipt retains minimal withdrawal metadata.

Contribution IDs are independent random UUIDs; contribution timestamps are reduced to a UTC month bucket. Raw notes, photos, photo references, product codes, grams, developer labels, case/client/staff identifiers, and exact event timestamps do not enter the learning contribution. PR #58 merged the route and migration 0008 into source control; PR #69 added forward migration 0009 for the retention/ingestion concurrency boundary. Migrations 0008–0009 have not been applied live, and the API deployment has not been verified as updated. All gates remain disabled by default. No live migration, deployment, or gate activation is included. See [Trusted Learning Ingestion](TRUSTED_LEARNING_INGESTION.md).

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
- Case persistence, consent mutation, paginated history, tenant learning governance routes, server-owned catalog stamping, and the quality-review API are implemented in source behind disabled-by-default gates. The updated API is not deployed and storage is not enabled. Migrations 0004–0009 are not recorded as applied in the last verified live ledger. Trusted learning ingestion is implemented in source but remains unavailable operationally until migrations 0008–0009, API deployment, policy configuration, and all gates are separately approved and verified. Aggregate-reader access remains unimplemented.
- Formula generation, chemical execution, AI prediction, or manufacturer-rule mutation.
- Real customer data.

## Release gates

1. Keep the merged API boundary and PostgreSQL role/RLS integration tests green.
2. Re-verify the deployed function after API changes, including valid JWT membership lookup, revoked membership denial, and transaction-context reset.
3. Complete the selected-tenant RLS authorization boundary and its regression tests.
4. Configure the exact production frontend trusted origin only after the domain is selected.
5. Review and explicitly authorize applying migrations 0004–0009 to the live database only after the API changes are merged and the complete ordered migration set is verified on disposable PostgreSQL. Do not treat PR merge as migration approval.
6. Keep case persistence and retention deletion disabled until the consent policy, tombstone-retention policy, and deletion workflow are approved and the required live migration/deployment checks are completed.
7. For trusted learning ingestion, separately review and approve migrations 0008–0009, deploy and smoke-test the API route, and configure its gates only after legal/privacy and professional approvals. Build aggregate-only retrieval in a separately reviewed phase.
8. Complete backup/restore, deletion, privacy, and production-readiness review before real customer data.
