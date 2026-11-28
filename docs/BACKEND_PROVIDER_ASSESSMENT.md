# Backend provider assessment and decision

**Status:** Provider selected and isolated resources provisioned  
**Decision date:** 2026-11-28  
**Project:** `colorist-global-hub`

## Decision

Use one independent Neon project in Frankfurt for the initial Colorist backend:

- PostgreSQL 17 for operational data and the governed learning schema.
- Neon Managed Better Auth (Better Auth provider) for identity and sessions.
- Neon Functions (Node.js 24) for the independently deployed Hono API.
- A dedicated server-only database login that can assume the existing least-privilege runtime capability role.

This avoids introducing a second auth vendor and keeps the initial API close to the database. The application remains provider-neutral at its domain boundaries so the hosting or identity provider can be replaced later.

## Verified resource inventory

- Neon organization: `RANA ESSAM`, Free plan.
- Project: `colorist-global-hub`.
- Project ID: `odd-butterfly-57417805`.
- Region: `aws-eu-central-1` (Frankfurt).
- Database: `colorist`.
- Default branch: `main`.
- PostgreSQL: 17.
- Migrations 0001–0003 applied and recorded in `audit.schema_migrations`.
- Eight application tables exist; no tenant, membership, case, consent, audit, or learning contribution records exist.
- Managed Better Auth is enabled in the separate `neon_auth` schema.
- No API function has been deployed yet.

## Why Neon Managed Better Auth

Neon documents Managed Better Auth as included in its Free plan up to 60,000 monthly active users, with email/password, OAuth, magic links, and OTP. It uses Better Auth APIs and stores identity data in a separate `neon_auth` schema. Colorist's `app.tenant_memberships` remains the canonical source of salon roles; identity-provider organization roles do not replace database authorization.

## Why Neon Functions

Neon Functions run Node.js 24 HTTP handlers alongside the database. The documented Free allowance includes 1 million invocations per project per month, with active and waiting capacity-hour quotas. This is appropriate for a controlled prototype and pilot, not a production availability guarantee. The API uses a pooled PostgreSQL connection and the restricted Colorist login role, never the platform-injected owner connection string.

## Why not reuse other providers

- Do not use any FOX/Catch database or Supabase project.
- Do not add Clerk or another hosted identity provider unless Neon Auth proves inadequate.
- Do not deploy the first API on Vercel Hobby: its current commercial-use and resource constraints need separate review, and the same Neon project already offers a colocated function runtime.
- Cloudflare Workers remains a possible later API host, but adds a second platform without a demonstrated need for the initial API.

## Current auth configuration

- Better Auth provider enabled.
- Email/password enabled.
- OTP email verification required on sign-up and sign-in.
- Sessions revoked on password reset.
- Registration enabled for controlled testing. A new identity receives no salon access until an operator creates an active tenant membership.
- Localhost allowed for development.
- Production trusted origins not configured.
- Shared Neon email sender in use; sender branding and deliverability must be reviewed before public launch.

## Free-tier limits and caveats

Neon's Free plan limits are subject to change and can suspend compute or restrict use when quotas are exhausted. The published limits must be checked again before launch. The Free plan does not establish an SLA, backup/restore guarantee, compliance certification, or suitability for regulated production data.

## Explicitly not completed

- Restricted API login role and its production credential.
- Neon Function deployment and public URL.
- Production frontend trusted origin.
- Frontend sign-in and API client integration.
- Tenant bootstrap process.
- Real client data, case persistence, learning ingestion, or global model training.

## Security requirements

- Browser clients never receive database URLs, owner credentials, or server secrets.
- API login role must be `LOGIN NOINHERIT NOBYPASSRLS`, must own no tables, and must have no direct table grants; grant it membership only in `colorist_api_runtime`.
- API code must use only `COLORIST_API_DATABASE_URL`, never the platform-injected owner `DATABASE_URL`.
- Verify JWT signature, issuer, expiry, not-before, and subject against Managed Better Auth JWKS.
- Derive subject only from the verified token. Resolve tenant memberships from PostgreSQL RLS.
- Use transaction-local role and identity context only.
- Keep global learning closed until server-side consent and quality rechecks are implemented.

## Source references

- Neon Free plan: https://neon.com/pricing
- Neon Managed Better Auth: https://neon.com/docs/auth/overview
- Neon Functions: https://neon.com/docs/compute/functions/overview
- Neon Functions deployment: https://neon.com/docs/compute/functions/deploy
- React + Hono + Managed Better Auth reference: https://neon.com/guides/react-neon-auth-hono
