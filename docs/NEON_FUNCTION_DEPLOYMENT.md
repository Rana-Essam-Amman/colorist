# Neon Function deployment runbook

**Target:** `colorist-global-hub` / project `odd-butterfly-57417805` / branch `main` / database `colorist`.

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

Neon Managed Better Auth injects `NEON_AUTH_JWKS_URL` and `NEON_AUTH_BASE_URL` into the function. The API verifies JWTs against the JWKS and uses the origin of `NEON_AUTH_BASE_URL` as the issuer, matching Neon's documented issuer contract.

The initial CORS allowlist is `http://localhost:5173` for controlled local integration only. Replace it with the exact production frontend origin before enabling browser access from a deployed frontend. Do not use wildcard origins.

## Deployment

Run **Actions → Deploy Neon Function → Run workflow** on `main`, and set the confirmation input to true. The workflow rebuilds the API bundle from the checked-out main commit and deploys it to the explicitly pinned Neon project and branch using Node.js 24.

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

No customer or salon data may be entered until these checks pass. The current API is read-only with respect to tenant data; service-case persistence and learning ingestion are separate future releases.
