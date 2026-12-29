# Colorist identity and API runtime

**Status:** Authenticated frontend and tenant-scoped API workflows are implemented in source; production runtime remains behind release gates.  
**Last reconciled:** 2026-11-30

## Provider and architecture decisions

- **Database:** the separate Neon project `colorist-global-hub`, PostgreSQL 17, Frankfurt (`aws-eu-central-1`).
- **Identity:** Neon Managed Better Auth using the Better Auth provider in the separate `neon_auth` schema.
- **API runtime:** Neon Functions, Node.js 24, Hono, and a PostgreSQL connection pool.
- **Database access:** a server-only restricted `colorist_api_login` credential that may assume `colorist_api_runtime`. The API must never use the platform-injected owner `DATABASE_URL`.
- **Frontend:** React/Vite obtains a short-lived access token through the managed-auth provider and sends it as a Bearer token to the separate API.

Neon free allowances and platform limits can change. They are not an uptime, throughput, or production-capacity guarantee.

## Identity-provider configuration recorded in the project

- Provider: `better_auth`; schema: `neon_auth`.
- Email/password authentication with OTP email verification.
- Session revocation on password reset.
- New-user registration was enabled for controlled testing; registration alone grants no salon access.
- Active `app.tenant_memberships` rows remain the only source of tenant membership and role authorization.
- Production trusted origins were not configured in the last recorded setup. Verify the current setting before selecting or enabling a production frontend origin.
- No social provider is relied upon for the initial release.

The public Auth base URL and JWKS URL are configuration values, not database credentials. No server secret or database credential belongs in the Vite bundle or Git repository.

## Implemented source capabilities

The merged source includes:

- `GET /health/live`, `GET /health/ready`, and authenticated `GET /v1/me`.
- Server-side membership discovery and selected-tenant authorization.
- Authenticated React workspace and in-memory tenant selection.
- Tenant-scoped immutable service-case creation, consent events, paginated case history, pseudonymous client directory, client-scoped history, and on-demand case details.
- Idempotent case writes and retry handling in the frontend.
- Separate server-side gates for case storage, retention deletion, learning governance, professional quality review, and trusted learning ingestion.
- Forced tenant RLS, transaction-local subject/tenant context, restricted runtime role, and no direct runtime access to global learning contribution tables.

These are source capabilities, not a statement that all routes are deployed, enabled, or approved for real salon data. The frontend case-submission build flag defaults to false. Server-side gates remain authoritative and default closed.

## Authentication and authorization contract

- The API verifies EdDSA JWT signatures against the configured JWKS and validates the exact issuer.
- `sub` and `exp` are required; the current Neon Managed Auth contract does not require `aud`.
- The subject comes only from the verified token. The API resolves active memberships server-side.
- Every tenant operation establishes transaction-local identity and tenant context and relies on forced PostgreSQL RLS.
- The API uses `COLORIST_API_DATABASE_URL`, never the owner connection.
- Runtime roles remain `NOLOGIN`, `NOINHERIT`, and `NOBYPASSRLS` as applicable; the restricted login receives no direct table grants.

CI now exercises the built API runtime bundle and the Chromium browser journey against disposable PostgreSQL using a test-only EdDSA/JWKS issuer and synthetic memberships. This validates the UI-to-API-to-database integration boundary in an isolated test environment, not the live Neon Managed Auth tenant, production deployment, or real salon data.

## Source test evidence versus live verification

### Verified in source/CI

- Migration and RLS behavior is exercised against disposable PostgreSQL.
- The built API runtime is exercised with signed test tokens, tenant membership, case persistence, idempotency, client directory/history, CORS, and membership revocation.
- PR #79's Chromium workflow covers the salon UI using intercepted API fixtures; it is not a live API test.
- PR #82 adds built-runtime integration against disposable PostgreSQL. It does not use production credentials or modify Neon.
- PR #83 merged as `a4fa753923a5bd442c962d53ab24814bfb01017e`; its CI run `46418565833` passed on head `3b51cf5ab0c6dff3d4e03dab5102a6b5da438627`. The test uses Chromium, the built API bundle, a test-only signed identity, and disposable PostgreSQL. It does not validate live Neon Managed Auth or a production deployment.

### Last recorded live-state snapshot

The last direct read-only inspection was on 2026-11-30. It found only migrations `0001_core_foundation`, `0002_membership_resolution`, and `0003_runtime_roles_and_tenant_rls` recorded in `audit.schema_migrations`. This was a historical snapshot before later source migrations were verified; do not treat migrations `0004–0011` as applied.

The active Neon Function was recorded as deployment ID `3`, status `completed`, created `2026-11-29T13:19:05.827702Z`, runtime `nodejs24`. It predates the later case, consent, retention, learning, client-history, and JWT-contract source changes. The deployment metadata did not expose a source SHA, so the deployment ID must not be used to infer source provenance.

The last recorded Function environment metadata listed `COLORIST_API_DATABASE_URL` and `COLORIST_ALLOWED_ORIGINS`. This does not establish the current environment or prove the presence/absence of platform-injected Neon Auth variables.

Live smoke checks recorded at that time covered liveness, readiness, missing/invalid-token rejection, allowed localhost preflight, and rejection of an untrusted browser origin. They did **not** prove successful verification of a real Managed Auth user token, active membership resolution, revoked membership denial, cross-tenant case isolation, or live case persistence.

No newer live read-only inspection is recorded here. Recheck the live migration ledger, Function deployment metadata, exact origins, and environment-variable names before any operational release decision.

## Runtime environment contract

- `COLORIST_API_DATABASE_URL`: restricted `colorist_api_login` connection string; never substitute owner `DATABASE_URL`.
- `NEON_AUTH_JWKS_URL` and `NEON_AUTH_BASE_URL`: injected by Neon Managed Auth; verify availability in the live Function rather than duplicating them as manually maintained secrets.
- `COLORIST_ALLOWED_ORIGINS`: exact comma-separated browser origins; no wildcard.
- `COLORIST_CASES_ENABLED` and `COLORIST_CONSENT_POLICY_VERSION`: both required for case storage; absent/invalid values keep the route disabled.
- Retention, learning governance, quality review, and ingestion each have separate default-off gates and server-only policy versions.

The current deployment workflow was previously observed setting `COLORIST_ALLOWED_ORIGINS=http://localhost:5173`. Replace this with the exact production frontend origin only after the production domain is selected and approved. Recheck the current workflow before deployment.

## Public Function exposure and traffic protection

A Neon Function invocation URL is publicly reachable. JWT authentication rejects unauthorized application work but does not prevent requests from reaching Function compute. CORS is not authentication.

Neon's documented default account-wide concurrency cap is not a per-client quota or DDoS protection. Before increasing public traffic, record an explicit traffic-protection decision. An edge proxy may rate-limit traffic through its own hostname but does not make the native Neon URL unreachable. If hard ingress shielding is required, choose a hosting topology with enforceable ingress controls before release.

This is a release gate, not permission to add a paid service or change the current API topology.

## Release sequence and operational approvals

1. **Source verification:** keep migration, RLS, API runtime, browser workflow, typecheck, unit, database, and build checks green on the exact merge SHA.
2. **Live schema review:** compare the complete ordered source migrations `0001–0011` with the current live ledger; review privileges, RLS, functions, indexes, and recovery implications.
3. **Migration approval:** obtain explicit approval for the exact migration set and target Neon project/branch. Apply only that set, then verify the ledger and security invariants read-only.
4. **Deployment approval:** separately authorize deployment of the reviewed source SHA. Record function ID, deployment ID, creation time, invocation URL, environment-variable names (never values), and source SHA selected by the workflow.
5. **Identity smoke tests:** verify liveness/readiness, invalid-token rejection, a controlled real Managed Auth token, membership discovery, membership revocation, cross-tenant denial, and pooled transaction-context reset.
6. **Closed-gate verification:** prove all case, retention, governance, quality-review, and ingestion routes remain unavailable while their gates are unset.
7. **Product/data approval:** only after separate privacy/legal, professional, and operational approvals may an operator configure policy versions or enable a specific capability. Each capability requires its own activation record.

A source merge or green CI run does not apply live migrations, deploy the Function, change environment variables, create real tenants/users, enable storage, or authorize real customer data.

## Explicitly not approved or enabled by this document

- No live migration application for `0004–0011` is asserted.
- No current Function deployment or source provenance is asserted beyond the historical snapshot above.
- No production trusted origin or production CORS allow-list is asserted.
- No case-storage, retention-deletion, governance, quality-review, or learning-ingestion gate is approved for activation.
- No real salon/customer data is approved.
- No formula generation, chemical execution, AI prediction, or manufacturer-rule mutation is enabled.

See [Backend Security Model](BACKEND_SECURITY_MODEL.md), [Backend API Contract](BACKEND_API_CONTRACT.md), [Tenant Workspace and History](TENANT_WORKSPACE_AND_HISTORY.md), and [Neon Function Deployment](NEON_FUNCTION_DEPLOYMENT.md) for the detailed contracts.
