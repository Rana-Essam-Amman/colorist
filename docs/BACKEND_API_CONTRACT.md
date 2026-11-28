# Backend API contract

## Runtime separation

The API is a separate deployable Neon Function. It is not imported into the Vite browser bundle or included in the PWA service-worker cache. The browser communicates only over HTTPS with the API.

## Identity and request context

The API verifies Managed Better Auth access tokens against the configured JWKS endpoint and exact issuer. Signature, issuer, expiration, not-before, and required subject claims are validated before any database authorization query.

The API derives these values from verified identity and server-side authorization:

- `principal.subject`
- `tenant.id`
- `tenant.role`
- jurisdiction (when an operation requires it)

A request body may identify a resource, but it may never establish caller identity, tenant membership, role, consent validity, quality approval, or learning eligibility.

## Implemented endpoints

| Method | Path | Purpose | Gate |
|---|---|---|---|
| GET | `/health/live` | Process liveness only | Public; no dependency details |
| GET | `/health/ready` | Database connectivity | Public; generic 503 on failure |
| GET | `/v1/me` | Verified principal and active tenant memberships | Valid Bearer token; membership resolved server-side |

The API returns only generic authentication and availability errors. It never returns tokens, connection details, SQL errors, or user records from other tenants.

## Membership resolution sequence

1. Verify the Bearer token signature, issuer, expiration, not-before, and required claims using Managed Better Auth JWKS.
2. Extract `principal.subject` from the verified token only.
3. Start a dedicated database transaction using the server-only API login.
4. Set `app.user_subject` transaction-locally with parameterized `set_config('app.user_subject', $1, true)`.
5. Execute `SET LOCAL ROLE colorist_api_runtime`, then `SET LOCAL ROLE colorist_membership_resolver`.
6. Query active memberships joined to active tenants using a parameterized query.
7. Commit; transaction-local role and identity context reset before connection reuse.
8. Any requested tenant must be in the returned active membership set. Do not reveal whether another principal has a membership.

The resolver role is `NOLOGIN`, `NOINHERIT`, and `NOBYPASSRLS`. It can read only tenants and memberships under subject-scoped RLS.

## Tenant-scoped operation sequence

For a future operational request, after membership resolution:

1. Start a separate transaction.
2. Assume `colorist_api_runtime`.
3. Set `app.tenant_id` and `app.user_subject` transaction-locally.
4. Perform only the authorized operation.
5. Commit or roll back; transaction end clears context.
6. Never reuse a connection with session-level tenant context.

RLS on tenant, service-case, consent-event, and audit-event access requires matching active membership and tenant context. The API runtime cannot update/delete operational records or access learning contributions.

## Planned endpoints (not implemented)

| Method | Path | Purpose | Gate |
|---|---|---|---|
| POST | `/v1/cases` | Persist private service case | Auth + tenant role + salon-record consent |
| GET | `/v1/cases/:id` | Read case within active tenant | Auth + tenant RLS |
| POST | `/v1/cases/:id/consents` | Append consent decision/revocation | Auth + explicit decision + idempotency |
| POST | `/v1/learning/contributions:ingest` | Trusted server-side learning ingestion | Internal policy gates only; never browser approval |

## Tenant bootstrap

Initial tenant creation is not exposed as a public endpoint. A database operator uses `colorist_owner` in a controlled administrative session to create the tenant and initial owner membership in one transaction. This role has `BYPASSRLS` and must never be used by the API or browser.

## Error and logging behavior

- Generic 401/403 responses; use 404 for inaccessible tenant-scoped resources where that prevents enumeration.
- Validate payload size/schema before database work.
- Require idempotency for mutating consent and ingestion operations.
- Never log request bodies, raw notes, tokens, cookies, connection strings, or client identifiers.

No production data endpoint is enabled by this contract alone.
