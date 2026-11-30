# Backend provider assessment and decision

**Status:** Provider selected and provisioned; source integration implemented; production release not verified  
**Decision date:** 2026-11-28  
**Last live-state reconciliation:** 2026-11-30  
**Project:** `colorist-global-hub`

## Decision

Use one independent Neon project in Frankfurt for the initial Colorist backend:

- PostgreSQL 17 for operational data and the governed learning schema.
- Neon Managed Auth (Better Auth-compatible provider) for identity and sessions.
- Neon Functions (Node.js 24) for the Hono API.
- A dedicated server-only database login that can assume the least-privilege runtime capability role.

This avoids introducing a second auth vendor and keeps the initial API close to the database. The application remains provider-neutral at its domain boundaries so the hosting or identity provider can be replaced later.

## Resource inventory and live-state boundary

- Neon organization: `RANA ESSAM`, Free plan at the last recorded inspection.
- Project: `colorist-global-hub`.
- Project ID: `odd-butterfly-57417805`.
- Region: `aws-eu-central-1` (Frankfurt).
- Database: `colorist`.
- Default branch: `main`.
- PostgreSQL: 17.
- The last read-only schema inspection on 2026-11-30 recorded only migrations `0001_core_foundation`, `0002_membership_resolution`, and `0003_runtime_roles_and_tenant_rls` in `audit.schema_migrations`. Source migrations 0004–0011 have not been verified as applied to live Neon.
- A Neon Function deployment exists: deployment ID `3`, status `completed`, runtime `nodejs24`, created `2026-11-29T13:19:05.827702Z`. The deployment metadata did not expose a source SHA. This deployment predates the later case, consent, retention, learning-ingestion, client-history, and JWT-contract source changes; do not infer that it runs current `main`.
- The last recorded Function environment metadata listed `COLORIST_API_DATABASE_URL` and `COLORIST_ALLOWED_ORIGINS`. This does not establish the current environment or prove the presence/absence of platform-injected Neon Auth variables.
- No fresh live production smoke test has verified a real Managed Auth token, active/revoked membership, cross-tenant case isolation, or case persistence against the current source.

## Source implementation and CI evidence

The repository now includes:

- Neon Managed Auth client integration and an authenticated frontend tenant workspace.
- EdDSA JWT verification with exact issuer and required subject/expiry validation.
- Server-side membership resolution and tenant-scoped transactions with forced PostgreSQL RLS.
- Salon case persistence, pseudonymous client directory, and client-scoped service history.
- Versioned consent, retention deletion, minimized trusted learning ingestion, idempotency, and withdrawal behavior.
- CI tests against disposable PostgreSQL, including built API runtime integration and a Chromium browser journey using a test-only signed identity.

These are source/CI capabilities, not proof of production activation. The browser integration uses synthetic data and a test-only JWKS issuer; it does not connect to live Neon Managed Auth or production salon records.

## Why Neon Managed Auth

Neon Managed Auth is the selected identity provider. `app.tenant_memberships` remains the canonical source of salon roles; identity-provider organization roles do not replace database authorization. Recheck current Free-plan limits and provider terms before public launch; quotas and plan terms can change.

## Why Neon Functions

Neon Functions run Node.js 24 HTTP handlers alongside the database. The API source uses a pooled PostgreSQL connection and the restricted Colorist runtime role, never the platform-injected owner connection string. Free-tier quotas are not an availability guarantee or a substitute for backup/restore, monitoring, and operational review.

## Why not reuse other providers

- Do not use any FOX/Catch database or Supabase project.
- Do not add Clerk or another hosted identity provider unless Neon Auth proves inadequate.
- Do not deploy the first API on Vercel Hobby without a separate commercial-use and resource review.
- Cloudflare Workers remains a possible later API host, but adds a second platform without a demonstrated need for the initial API.

## Configuration and release blockers

- The last recorded deployment workflow defaulted `COLORIST_ALLOWED_ORIGINS` to `http://localhost:5173`; set and verify the exact production frontend origin before production browser access.
- The recorded Function environment metadata is historical; inspect current configuration before release.
- Verify a real Managed Auth token against the deployed current source, including active membership, revoked membership, cross-tenant denial, and transaction-context cleanup.
- Explicitly authorize migrations 0004–0011 and deploy the matching Function only after review.
- Verify backup/restore, retention, export/deletion, incident response, access audit, and privacy/legal approvals for enabled jurisdictions.
- Keep case-storage, quality-review, learning-ingestion, and all formula/chemical execution gates closed until their separate release criteria are met.
- Aggregate-only learning insight retrieval is not yet implemented. Current learning contribution v1 supports coarse descriptive cohort summaries only.

## Security requirements

- Browser clients never receive database URLs, owner credentials, or server secrets.
- API login role must be `LOGIN NOINHERIT NOBYPASSRLS`, must own no tables, and must have no direct table grants; grant it membership only in `colorist_api_runtime`.
- API code must use only `COLORIST_API_DATABASE_URL`, never the platform-injected owner `DATABASE_URL`.
- Verify JWT signature, issuer, expiry, not-before, and subject against the configured Managed Auth JWKS contract.
- Derive subject only from the verified token. Resolve tenant memberships from PostgreSQL.
- Use transaction-local role and identity context only.
- Keep global learning closed until current server-side consent and quality checks are approved and the deployed release is verified.

## Source references

- Neon Free plan: https://neon.com/pricing
- Neon Managed Auth: https://neon.com/docs/auth/overview
- Neon Functions: https://neon.com/docs/compute/functions/overview
- Neon Functions deployment: https://neon.com/docs/compute/functions/deploy
- React + Hono + Managed Auth reference: https://neon.com/guides/react-neon-auth-hono
