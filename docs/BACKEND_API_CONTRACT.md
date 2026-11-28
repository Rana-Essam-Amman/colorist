# Backend API contract (initial boundary)

## Runtime separation

The API is a separate deployable service. It must not be imported into the Vite browser bundle or included in the PWA service-worker cache. The browser communicates only over HTTPS with the API.

## Required request context

The API derives these values from a cryptographically verified identity session and server-side authorization:

- `principal.subject`
- `tenant.id`
- `tenant.role`
- `jurisdiction`

A request body may identify a resource, but it may never establish caller identity, tenant membership, role, consent validity, quality approval, or learning eligibility.

## Membership resolution sequence

1. Verify token signature, issuer, audience, expiry, and revocation policy.
2. Extract subject from verified token claims only.
3. Start a dedicated resolver transaction with the server-only API login.
4. Set `app.user_subject` transaction-locally with a parameterized `set_config('app.user_subject', $1, true)`.
5. Execute `SET LOCAL ROLE colorist_membership_resolver`.
6. Run a parameterized query for active memberships and tenant metadata.
7. Commit; role and subject context reset at transaction end.
8. Reject any requested tenant not in the returned active membership set without revealing other users' memberships.

The resolver role is `NOLOGIN`, `NOINHERIT`, and `NOBYPASSRLS`. It can read only tenants and memberships under subject-scoped RLS.

## Tenant-scoped operation sequence

After membership resolution, start a separate transaction under `colorist_api_runtime`:

1. Set `app.tenant_id` and `app.user_subject` transaction-locally.
2. Perform only the authorized operation.
3. Commit or roll back; transaction end clears context.
4. Never reuse a connection with session-level tenant context.

RLS on tenant, service-case, consent-event, and audit-event access requires the matching active membership as well as tenant context. The API role cannot update/delete operational records or access learning contributions.

## Planned endpoints

| Method | Path | Purpose | Gate |
|---|---|---|---|
| GET | `/health/live` | Process liveness only | Public, no dependency details |
| GET | `/health/ready` | Database connectivity and migration compatibility | No secrets or connection details |
| GET | `/v1/me` | Verified principal and active tenant memberships | Authentication required |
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

No production endpoint or runtime login is enabled by this contract alone.
