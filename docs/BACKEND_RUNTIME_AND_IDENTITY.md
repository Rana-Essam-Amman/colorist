# Colorist identity and API runtime

**Status:** Backend foundation and guarded deployment workflow deployed; live API smoke checks passing  
**Date:** 2026-11-29

## Provider decisions

- **Database:** the independent Neon project `colorist-global-hub`, PostgreSQL 17, Frankfurt (`aws-eu-central-1`).
- **Identity:** Neon Managed Better Auth using the Better Auth provider, provisioned on the Colorist main branch in the separate `neon_auth` schema.
- **API runtime:** Neon Functions, Node.js 24, with Hono and a PostgreSQL connection pool.
- **Database access:** a dedicated server-only login role that may assume the existing `colorist_api_runtime` capability role. The API must never use the automatically injected owner `DATABASE_URL`.
- **Frontend:** React/Vite remains a separate client. It will obtain a short-lived access token from Managed Better Auth and send it as a Bearer token to the API.

Neon currently documents Managed Better Auth and Neon Functions free allowances separately. Limits can change; this is a prototype/pilot budget, not an uptime or production-capacity guarantee.

## Provisioned identity settings

- Provider: `better_auth`.
- Schema: `neon_auth`.
- Email/password authentication: enabled.
- Email verification: required; OTP verification on sign-up and sign-in.
- Session revocation on password reset: enabled.
- New-user registration: currently enabled for controlled testing. An authenticated user receives no salon access until an operator creates an active `app.tenant_memberships` row.
- Email sender: Neon shared sender, currently `auth@mail.myneon.app`.
- Localhost origins: allowed for development.
- Production trusted origins: not configured yet; must be added only after the production frontend domain is selected.
- No Google, Apple, or other social provider is relied upon for the initial release.

The public Auth base URL and JWKS URL are configuration values, not database credentials. No server secret or database credential belongs in the Vite bundle or Git repository.

## API boundary deployed

- `GET /health/live`: process liveness.
- `GET /health/ready`: database readiness without returning connection details.
- `GET /v1/me`: validates the Managed Better Auth JWT against the configured JWKS and issuer, then returns active tenant memberships resolved by PostgreSQL RLS.
- GitHub Actions deployment run [#3](https://github.com/Rana-Essam-Amman/colorist/actions/runs/46265998727) completed successfully on 2026-11-29.
- Post-deployment smoke checks passed for liveness, database readiness, missing/invalid-token rejection, allowed localhost preflight, and rejection of an untrusted browser origin.

The live smoke checks do **not** yet prove successful verification of a real user token, active membership resolution, revoked membership denial, or cross-tenant case isolation. Those remain explicit preconditions before operational data is enabled.

## Runtime secret contract

- `COLORIST_API_DATABASE_URL`: connection string for the restricted `colorist_api_login` role. Never substitute the platform-injected owner `DATABASE_URL`.
- `NEON_AUTH_JWKS_URL` and `NEON_AUTH_BASE_URL`: injected by Neon Managed Auth; do not duplicate them as manually maintained secrets.
- `COLORIST_ALLOWED_ORIGINS`: comma-separated exact browser origins; no wildcard.

The API login must remain `LOGIN NOINHERIT NOBYPASSRLS`, be a member only of `colorist_api_runtime`, and have no direct table grants. The database owner credential is never used by the API.

## Not enabled yet

- Production frontend trusted origin and domain configuration.
- Frontend sign-in UI and authenticated API client.
- Successful live identity and membership integration test using a controlled test account.
- Tenant bootstrap endpoint or self-service tenant creation.
- Case persistence, consent mutation, trusted learning ingestion, or aggregate learning reads.

No API route accepts case payloads yet. No learning contribution can be written by the application runtime.

## Release sequence

1. Merge and validate the API boundary and guarded deployment workflow. **Complete.**
2. Set the restricted login credential and store its connection string only as a GitHub Actions secret. **Complete.**
3. Deploy the function using the manual confirmed workflow. **Complete.**
4. Verify real JWT acceptance, active membership discovery, revoked membership denial, cross-tenant denial, and database connection reset. **Next gate; not yet complete.**
5. Connect the React client to Managed Better Auth and the API after the identity contract is verified.
6. Implement tenant-scoped service-case persistence and consent handling in a separate reviewed change.
7. Implement trusted learning ingestion only after the consent and quality gates are enforced server-side.

## References

- Neon Managed Better Auth: https://neon.com/docs/auth/overview
- Neon React quick start: https://neon.com/docs/auth/quick-start/react
- Neon JWT plugin and token retrieval: https://neon.com/docs/auth/guides/plugins/jwt
- Neon Functions authentication: https://neon.com/docs/compute/functions/authentication
- Neon CLI Functions: https://neon.com/docs/cli/functions
- Neon Functions deployment: https://neon.com/docs/compute/functions/deploy
