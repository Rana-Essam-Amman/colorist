# Colorist identity and API runtime

**Status:** Foundation provisioned; API implementation in review  
**Date:** 2026-11-28

## Provider decisions

- **Database:** the independent Neon project `colorist-global-hub`, PostgreSQL 17, Frankfurt (`aws-eu-central-1`).
- **Identity:** Neon Managed Better Auth using the Better Auth provider, provisioned on the Colorist main branch in the separate `neon_auth` schema.
- **API runtime:** Neon Functions, Node.js 24, with Hono and a PostgreSQL connection pool.
- **Database access:** a dedicated server-only login role that may assume the existing `colorist_api_runtime` capability role. The API must never use the automatically injected owner `DATABASE_URL`.
- **Frontend:** React/Vite remains a separate client. It will obtain a short-lived access token from Managed Better Auth and send it as a Bearer token to the API.

Neon currently documents Managed Better Auth as included in its Free plan up to 60,000 monthly active users. Neon Functions Free allowances are documented separately and can change; this is a prototype/pilot budget, not an uptime or production-capacity guarantee.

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

## API boundary implemented in this change

- `GET /health/live`: process liveness only.
- `GET /health/ready`: database readiness without returning connection details.
- `GET /v1/me`: validates the Managed Better Auth JWT against the configured JWKS and issuer, then returns active tenant memberships resolved by PostgreSQL RLS.

The resolver transaction sets `app.user_subject` from the verified JWT subject, assumes `colorist_api_runtime`, then `colorist_membership_resolver`, and queries active memberships. Transaction-local role and subject context must reset before the pooled connection is reused.

## Runtime secret contract

The function requires these environment variables:

- `COLORIST_API_DATABASE_URL`: connection string for the restricted `colorist_api_login` role. Never substitute the platform-injected owner `DATABASE_URL`.
- `NEON_AUTH_JWKS_URL`: the Managed Better Auth JWKS endpoint.
- `NEON_AUTH_ISSUER`: the expected token issuer.
- `COLORIST_ALLOWED_ORIGINS`: comma-separated exact browser origins; no wildcard.

The API login is not created by migrations and must be provisioned separately with `LOGIN NOINHERIT NOBYPASSRLS`, then granted membership in `colorist_api_runtime`. It must have no direct table grants. The database owner credential is never used by the API.

## Not enabled yet

- API function deployment and public URL.
- API login role / production database credential.
- Production frontend trusted origin.
- Frontend sign-in UI and authenticated API client.
- Tenant bootstrap endpoint or self-service tenant creation.
- Case persistence, consent mutation, trusted learning ingestion, or aggregate learning reads.
- Real salon/customer data.

No API route accepts case payloads yet. No learning contribution can be written by the application runtime.

## Release sequence

1. Merge and validate the API boundary and its CI integration tests.
2. Provision the restricted login role without granting table privileges directly.
3. Deploy the function with only the restricted connection string and public identity configuration.
4. Verify JWT rejection, active membership discovery, revoked membership denial, and database connection reset on the deployed function.
5. Connect the React client to Managed Better Auth and the API.
6. Implement tenant-scoped service-case persistence and consent handling in a separate reviewed change.
7. Implement trusted learning ingestion only after the consent and quality gates are enforced server-side.

## References

- Neon Managed Better Auth: https://neon.com/docs/auth/overview
- Neon React + Hono + Managed Better Auth pattern: https://neon.com/guides/react-neon-auth-hono
- Neon Functions: https://neon.com/docs/compute/functions/overview
- Neon Functions deployment: https://neon.com/docs/compute/functions/deploy
- Neon Free plan: https://neon.com/pricing
