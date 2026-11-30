# Neon Function deployment runbook

**Target:** `colorist-global-hub` / project `odd-butterfly-57417805` / branch `main` / database `colorist`.

## Source implementation versus live state

The current `main` source contains tenant-scoped service-case creation and history, consent events, retention deletion, tenant learning governance, professional quality review, and trusted learning ingestion. These are distinct from the smaller set of capabilities that may currently be deployed or enabled. Aggregate learning insights are not implemented.

All data-changing capabilities remain server-gated. In `backend/api/src/index.ts`, case storage requires both `COLORIST_CASES_ENABLED=true` and a valid `COLORIST_CONSENT_POLICY_VERSION`; retention deletion, learning governance, quality review, and ingestion have separate gates. Quality review and ingestion also require valid server-only policy versions. Missing gates resolve to disabled. The deployment workflow intentionally sets neither policy versions nor feature gates.

### Last verified live-state snapshot

The following read-only snapshot was captured on 2026-11-30 after PR #69 merged and before PRs #71 and #72 merged:

- GitHub `main` source SHA at snapshot time: `2fd209df900c27ffbf41837f608c509157bafd07`.
- Neon active `coloristapi` deployment: deployment ID `3`, status `completed`, created `2026-11-29T13:19:05.827702Z`, runtime `nodejs24`. It predates PR #58, #69, #71, #72, #76, and the client-history implementation; it must not be treated as containing trusted ingestion, migration 0009/0010 behavior, the updated JWT verifier, or client-specific service history.
- The direct read-only query of `audit.schema_migrations` returned only `0001_core_foundation`, `0002_membership_resolution`, and `0003_runtime_roles_and_tenant_rls`. Migrations `0004–0009` were not recorded as applied at snapshot time. Migration 0010 merged afterward and was not part of that inspection. Migration 0011 is proposed in the client-history feature branch and has not been applied.
- Function environment metadata listed `COLORIST_API_DATABASE_URL` and `COLORIST_ALLOWED_ORIGINS`; no application feature-gate or policy-version variables were listed. This is a metadata observation, not proof about platform-injected Neon Auth variables.
- The deployed Function metadata did not expose its source SHA. Do not infer source provenance from deployment ID alone.

This is a historical snapshot, not a current-state assertion. Re-run read-only Neon checks before any migration or deployment decision. PR merges do not change the live database or Function. No live migration, deployment, environment change, or feature-gate activation was performed as part of PRs #71 or #72.

## Release controls

Deployment is manual-only. The GitHub Actions workflow refuses to run unless:
- the selected ref is `main`;
- the operator explicitly checks the deployment confirmation input;
- both required GitHub Actions secrets are present.

Required repository secrets (Settings → Secrets and variables → Actions):
- `NEON_API_KEY`: a Neon personal API key with access to this project.
- `COLORIST_API_DATABASE_URL`: connection string for `colorist_api_login`, never the owner role or platform-injected `DATABASE_URL`.

The database login must remain `NOINHERIT NOBYPASSRLS` and be a member only of `colorist_api_runtime`. It must not receive direct table grants. Never place either secret in source control, Vite variables, workflow output, or logs.

## Runtime identity configuration

Neon Managed Better Auth injects `NEON_AUTH_JWKS_URL` and `NEON_AUTH_BASE_URL` into the function. The API verifies EdDSA JWT signatures against the JWKS, validates the exact issuer, and requires `sub` and `exp`. The current Managed Auth contract does not require `aud`; add audience validation only if the configured token contract explicitly requires it.

The current deployment workflow sets `COLORIST_ALLOWED_ORIGINS=http://localhost:5173`. This is for controlled local integration only. Replace it with the exact production frontend origin before enabling browser access from a deployed frontend. Do not use wildcard origins.

## Public Function exposure and traffic protection

A Neon Function's native invocation URL remains publicly reachable even when a custom domain or Worker is added. JWT authentication rejects unauthorized application work, but the request still reaches Function compute. CORS is not authentication.

Neon's documented default account-wide concurrency cap is 100 simultaneous invocations; excess requests receive 429 with `Retry-After`. This is not a per-client quota or DDoS protection. Neon does not document a customer-configurable Function WAF, native-URL disable switch, or Function ingress IP allowlist.

Before increasing public traffic, record an explicit traffic-protection decision:
- Apply application quotas only after verifying the principal; use shared storage if quotas must span Function isolates. Do not rely on module-scope counters or caller-supplied identity/IP headers.
- An edge proxy can rate-limit traffic through its hostname, but it does not make the native Neon URL unreachable. A Worker alone does not prevent direct-to-native invocation floods.
- If hard ingress shielding is required, keep the Function non-public to browsers and choose an API hosting topology with enforceable ingress controls before release.

This is a production release gate, not permission to add a paid service or change the current API topology.

## Approved deployment sequence

Do not treat a source merge, a green CI run, or a deployment confirmation as approval to apply live migrations or enable product capabilities.

1. Review migrations `0004–0011` and their rollback/recovery implications against the current live schema. The complete ordered migration set must first pass the disposable PostgreSQL 17 CI suite.
2. Obtain explicit operator approval for the exact migration set and target project/branch. Apply only the approved migrations, then verify the migration ledger, function privileges, RLS policies, and expected triggers/functions using read-only checks.
3. Obtain separate explicit deployment approval. Run **Actions → Deploy Neon Function → Run workflow** on `main`, and set the confirmation input to true. The workflow builds with Node.js 22 and deploys the Neon Function using the `nodejs24` runtime to the pinned Neon project and branch.
4. Record the deployed function ID, deployment ID, creation time, invocation URL, environment-variable names (never values), and the exact source SHA selected for the workflow.
5. Verify `/health/live` and `/health/ready`; verify missing and invalid bearer tokens are rejected by `/v1/me`; then perform the controlled membership, revocation, tenant-isolation, and pooled-transaction-context checks below.
6. Verify each gated endpoint remains unavailable while its gate is unset. Do not enable any gate as part of deployment smoke testing.
7. Only after separate privacy/legal, professional, and operational approvals may an operator configure policy versions or enable a specific gate. Each capability requires its own reviewed activation record.

The workflow does not create database roles, change schema, provision tenants, or insert customer data.

## Post-deployment verification gate

Before frontend integration:
1. Confirm the function deployment is completed and record its invocation URL and deployment ID.
2. Verify `/health/live` and `/health/ready`.
3. Verify missing and invalid bearer tokens are rejected by `/v1/me`.
4. Verify a valid user without tenant membership receives an empty membership list.
5. Verify an active test membership is visible only to its own subject.
6. Revoke that membership and verify it is no longer returned.
7. Verify request transaction context is not retained across pooled connections.
8. Verify case, retention, governance, quality-review, and ingestion gates remain closed unless each capability has its own explicit approval.

No customer or salon data may be entered until identity, tenant isolation, consent, retention/deletion, deployment, and release checks pass. Source implementation does not imply deployment, migration, or activation. Formula generation, chemical execution, AI prediction, and manufacturer-rule mutation remain outside this backend release.
