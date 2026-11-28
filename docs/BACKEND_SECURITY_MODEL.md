# Colorist backend security model

## Status

This is a staged backend foundation, not a production-ready API. The dedicated Neon project `colorist-global-hub` is separate from FOX/Catch and located in Frankfurt. Migrations are reviewed and applied independently; the default branch contains no customer records until an authenticated API is released.

## Trust boundaries

- Browser/PWA is an untrusted client. It never receives a database URL, owner credential, service token, or authority to approve learning.
- The future API authenticates the principal, resolves active tenant memberships server-side, authorizes the operation, and sets transaction-local PostgreSQL context.
- Operational case data remains tenant-scoped in `app`.
- Learning contributions live in a separate schema and deliberately omit tenant, client, and employee identifiers.
- Ingestion receipts and audit events record minimal policy and outcome metadata, not copies of consultation notes or payloads.
- Manufacturer rules remain a separate immutable knowledge domain. Observed outcomes cannot modify shade mappings, ratios, corrector doses, developer, timing, compatibility, or safety rules.

## Database rules

- Tenant tables use PostgreSQL RLS and `FORCE ROW LEVEL SECURITY`.
- The API sets `app.tenant_id` and `app.user_subject` with transaction-local `set_config(..., true)` only after verifying identity and active membership.
- Never trust tenant IDs, staff IDs, roles, consent approvals, jurisdiction, or quality approval supplied by the browser.
- The Neon `colorist_owner` role is privileged and has `BYPASSRLS`. It is restricted to operator-controlled migrations and manual bootstrap. It must never be used by the API or exposed to the browser.
- Runtime roles must be separate from the owner, non-superuser, and `NOBYPASSRLS`.
- API operations use one database transaction per request. Session-level tenant context is prohibited.
- Consent and audit records are append-only at the privilege layer. Runtime grants do not include UPDATE or DELETE.
- Learning contributions have RLS enabled, no policies, and no application runtime grants.

## Membership discovery before tenant context

Migration `0002_membership_resolution.sql` introduces `colorist_membership_resolver`:

- `NOLOGIN`, `NOINHERIT`, and `NOBYPASSRLS`.
- SELECT only on `app.tenants` and `app.tenant_memberships`.
- RLS scopes memberships to the transaction-local `app.user_subject`; tenant rows appear only for active memberships.
- The API sets `app.user_subject` from the subject claim of a cryptographically verified token, then executes `SET LOCAL ROLE colorist_membership_resolver` in a short resolver transaction.
- PostgreSQL custom settings are not cryptographic. The trust anchor is the server-only API login and verified-token handling. Never accept subject from request JSON, query parameters, or caller-selected headers.

## API runtime role

Migration `0003_runtime_roles_and_tenant_rls.sql` introduces `colorist_api_runtime`:

- `NOLOGIN`, `NOINHERIT`, and `NOBYPASSRLS`; it is a capability role, not a connection credential.
- It may assume `colorist_membership_resolver` only for membership discovery.
- It has narrowly scoped SELECT/INSERT grants for operational cases and consent events, and INSERT for audit events.
- It has no UPDATE/DELETE, tenant bootstrap, ingestion-receipt, or `learning.contributions` privileges.
- Tenant RLS predicates require both transaction-local tenant context and a matching active membership for the transaction-local subject.
- No login role or password is created by the migration. Provision a dedicated login only after the identity provider and secret delivery are selected. Never use `colorist_owner` as the API connection.

## Tenant bootstrap

- Initial tenant creation remains an operator-controlled database-owner operation, not a public signup or browser API.
- The operator verifies the owner's identity subject against the selected identity provider and inserts the tenant plus initial active owner membership in one controlled transaction.
- No API or resolver role receives INSERT on tenants or memberships.
- Self-service tenant creation is out of scope until a separately reviewed provisioning workflow exists.

## Data minimization and global learning

- No client name, phone, email, photo, photo reference, raw consultation notes, or cross-salon subject identifier belongs in `learning.contributions`.
- Private salon operational data is not automatically eligible for learning.
- Trusted ingestion must recheck salon-record consent, secondary-learning consent, jurisdiction, catalog/schema applicability, idempotency, and professional quality gates on the server.
- Revocation must prevent future contribution and trigger a reviewed withdrawal/deletion procedure for previously contributed evidence.
- Aggregate output remains descriptive, minimum cohort 20, with rare subgroup suppression and anti-differencing. This threshold is not an anonymity guarantee.
- No salon/employee rankings, individual case retrieval, small-cohort inference, prediction, or technical formula recommendations.

## Deliberately not enabled

- Authentication provider and session issuance
- API login credential or secret distribution
- API deployment or public endpoint
- Trusted learning ingestion or aggregate-reader access
- Formula generation, chemical execution, AI prediction, or manufacturer-rule mutation
- Real customer data

## Release gates

1. Merge and validate the reviewed migrations on a disposable Neon branch.
2. Apply migrations to the dedicated Colorist default branch only after CI and migration validation.
3. Prove two-principal and two-tenant RLS behavior using the runtime role, including revoked membership and forged tenant context.
4. Select a verified identity provider and establish secure API secret delivery.
5. Implement and deploy the independent API with auth, persistence, consent, idempotency, audit, and request limits.
6. Implement trusted learning ingestion and aggregate-only retrieval in a separately reviewed phase.
7. Complete backup/restore, deletion, privacy, and production-readiness review before real customer data.
