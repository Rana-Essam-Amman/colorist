# Neon Function deployment runbook

**Target:** `colorist-global-hub` / project `odd-butterfly-57417805` / branch `main` / database `colorist`.

## Source implementation versus live state

The current `main` source contains tenant-scoped service-case creation and history, consent events, retention deletion, tenant learning governance, professional quality review, trusted learning ingestion, and a fixed-shape aggregate-only global learning insights reader. Source implementation is distinct from deployment, migration, and feature activation.

The aggregate insights reader is exposed through authenticated `GET /v1/learning/insights`. It requires an authenticated principal with at least one active salon membership and the separate server-side `COLORIST_LEARNING_INSIGHTS_ENABLED=true` gate. The route returns descriptive-only aggregate data and explicit limitations; it does not expose contribution-level rows, filters, formula recommendations, or chemical execution authorization. The database function is introduced by migration `0012_aggregate_learning_insight_reader.sql`.

All data-changing capabilities remain server-gated. In `backend/api/src/index.ts`, case storage requires both `COLORIST_CASES_ENABLED=true` and a valid `COLORIST_CONSENT_POLICY_VERSION`; retention deletion, learning governance, quality review, and ingestion have separate gates. Quality review and ingestion also require valid server-only policy versions. The aggregate insights read route has its own independent gate. Missing gates resolve to disabled. The deployment workflow intentionally sets neither policy versions nor feature gates, so merging source does not activate these capabilities.

CI applies migrations `0001–0020` to disposable PostgreSQL 17 and exercises the aggregate reader's role boundary, cohort threshold, and rare-category suppression. This proves the tested source/migration behavior in the disposable environment; it does not prove that the live Neon database has those migrations or that the deployed Function contains the current source.

### Last verified live-state snapshot

The following read-only snapshot was captured on 2026-11-30 after PR #69 merged and before PRs #71 and #72 merged:

- GitHub `main` source SHA at snapshot time: `2fd209df900c27ffbf41837f608c509157bafd07`.
- Neon active `coloristapi` deployment: deployment ID `3`, status `completed`, created `2026-11-29T13:19:05.827702Z`, runtime `nodejs24`. It predates PR #58, #69, #71, #72, #76, and the client-history implementation; it must not be treated as containing trusted ingestion, migration 0009/0010 behavior, the updated JWT verifier, or client-specific service history.
- The direct read-only query of `audit.schema_migrations` returned only `0001_core_foundation`, `0002_membership_resolution`, and `0003_runtime_roles_and_tenant_rls`. Migrations `0004–0009` were not recorded as applied at snapshot time. Migration 0010 merged afterward and was not part of that inspection. Migration 0011 and later migration 0012 were also not part of that inspection.
- Function environment metadata listed `COLORIST_API_DATABASE_URL` and `COLORIST_ALLOWED_ORIGINS`; no application feature-gate or policy-version variables were listed. This is a metadata observation, not proof about platform-injected Neon Auth variables.
- The deployed Function metadata did not expose its source SHA. Do not infer source provenance from deployment ID alone.

This is a historical snapshot, not a current-state assertion. It predates the current learning-insights reader and must not be used as evidence of today's live schema or Function behavior. Re-run read-only Neon checks before any migration or deployment decision. PR merges do not change the live database or Function. No live migration, deployment, environment change, or feature-gate activation is implied by the source changes described here.

## Release controls

Deployment is manual-only. The workflow refuses to run unless:
- the selected ref is `main`;
- the operator explicitly checks the deployment confirmation input;
- both required GitHub Actions secrets are present.

Required repository secrets (Settings → Secrets and variables → Actions):
- `NEON_API_KEY`: a Neon personal API key with access to this project.
- `COLORIST_API_DATABASE_URL`: connection string for `colorist_api_login`, never the owner role or platform-injected `DATABASE_URL`.

The database login must remain `NOINHERIT NOBYPASSRLS` and be a member only of `colorist_api_runtime`. It must not receive direct table grants. Never place either secret in source control, Vite variables, workflow output, or logs.

## Runtime identity configuration

Neon Managed Better Auth injects `NEON_AUTH_JWKS_URL` and `NEON_AUTH_BASE_URL` into the function. The API verifies EdDSA JWT signatures against the JWKS, validates the exact issuer, and requires `sub` and `exp`. The current Managed Auth contract does not require `aud`; add audience validation only if the configured token contract explicitly requires it.

The current deployment workflow sets `COLORIST_ALLOWED_ORIGINS=http://localhost:5173`. This is for controlled local integration only. Replace it with the exact production frontend origin before enabling browser access from a deployed frontend. Do not use wildcard origins. The workflow currently does not configure this production origin, and the production browser integration boundary therefore remains unverified.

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

1. Reconcile the complete ordered migration set `0001–0012` against the current live migration ledger. Review migrations `0004–0012` and their privilege, RLS, rollback, and recovery implications against the live schema. The complete ordered set must first pass the disposable PostgreSQL 17 CI suite.
2. Obtain explicit operator approval for the exact pending migration set and target project/branch. Apply only the approved migrations, then verify the migration ledger, function privileges, RLS policies, and expected triggers/functions using read-only checks.
3. Obtain separate explicit deployment approval. Run **Actions → Deploy Neon Function → Run workflow** on `main`, and set the confirmation input to true. The workflow builds with Node.js 22 and deploys the Neon Function using the `nodejs24` runtime to the pinned Neon project and branch.
4. Record the deployed function ID, deployment ID, creation time, invocation URL, environment-variable names (never values), and the exact source SHA selected for the workflow.
5. Verify `/health/live` and `/health/ready`; verify missing and invalid bearer tokens are rejected by `/v1/me`; then perform the controlled membership, revocation, tenant-isolation, and pooled-transaction-context checks below.
6. Verify each gated endpoint remains unavailable while its gate is unset, including case storage, retention deletion, learning governance, quality review, trusted ingestion, and global insights. Do not enable any gate as part of deployment smoke testing.
7. Only after separate privacy/legal, professional, and operational approvals may an operator configure policy versions or enable a specific gate. Each capability requires its own reviewed activation record.

The workflow does not create database roles, change schema, provision tenants, or insert customer data.

## Post-deployment verification gate

Before production browser integration:
1. Confirm the Function deployment is completed and record its invocation URL and deployment ID.
2. Verify `/health/live` and `/health/ready`.
3. Verify missing and invalid bearer tokens are rejected by `/v1/me`.
4. Verify a valid user without tenant membership receives an empty membership list.
5. Verify an active test membership is visible only to its own subject.
6. Revoke that membership and verify it is no longer returned.
7. Verify request transaction context is not retained across pooled connections.
8. Verify case, retention, governance, quality-review, ingestion, and insights gates remain closed unless each capability has its own explicit approval.
9. Verify the exact production frontend origin is configured; do not treat the current localhost origin as production-ready.

No customer or salon data may be entered until identity, tenant isolation, consent, retention/deletion, deployment, and release checks pass. Source implementation does not imply deployment, migration, or activation. Formula generation, chemical execution, AI prediction, and manufacturer-rule mutation remain outside the approved release boundary.


## Artifact reviewer authorization migration 0018

Migration `0018_artifact_reviewer_scope_authorization.sql` is included in the disposable PostgreSQL CI sequence. It adds operator-managed artifact-review role/scope authorization and a boolean-only verifier. It is not applied to live Neon by CI or by merging its PR. No reviewer identities or grants are provisioned, and no artifact-review route or production gate is enabled by this migration.


## Authenticated artifact transcription migration 0019

Migration `0019_authenticated_artifact_transcription_events.sql` and its disposable PostgreSQL test are included in CI. It adds a source-located append-only transcription event store and a restricted database append function. The API route is included in source, but this does not imply a Neon migration, Function deployment, reviewer provisioning, or any production transcription. Before operational use, separately review and authorize migration 0019, provision reviewer identity/scope through the approved operator process, deploy the exact API source, and verify the authenticated route against a controlled non-customer test account. The route is not a source-byte verification system and does not promote evidence.

## Independent artifact transcription review migration 0020

Migration `0020_independent_artifact_transcription_reviews.sql` and its disposable PostgreSQL regression test are included in CI. The migration adds an append-only, forced-RLS review-event table and a restricted SECURITY DEFINER function. The API route accepts an exact transcriber event ID, cell ID, and independently observed printed text; the database verifies a distinct reviewer identity and active `independent_reviewer` scope and records `MATCHED` or `DISCREPANCY`.

This remains source-only until separately approved and applied to live Neon. It does not provision reviewer identities/scopes, deploy the API, verify source bytes, establish professional qualification or manufacturer authority, update the static manifest/resolver, or enable formulas. Before operational use, provision both reviewer identities/scopes through an approved operator process, apply the exact reviewed migration set, deploy the exact API source, and test with controlled non-customer accounts. No live migration or deployment is included in CI or PR merge.
