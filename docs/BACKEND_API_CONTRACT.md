# Backend API contract (initial boundary)

## Runtime separation

The API is a separate deployable service. It must not be imported into the Vite browser bundle or included in the PWA service-worker cache. The browser communicates only over HTTPS with the API.

## Required request context

The API derives the following values from a verified identity session and database membership lookup:

- `principal.subject`
- `tenant.id`
- `tenant.role`
- `jurisdiction`

A request body may identify a resource, but it may never establish the caller identity, tenant membership, role, consent validity, quality approval, or learning eligibility.

## Planned endpoints

| Method | Path | Purpose | Gate |
|---|---|---|---|
| GET | `/health/live` | Process liveness only | Public, no dependency details |
| GET | `/health/ready` | Database connectivity and migration compatibility | No secrets or connection details |
| GET | `/v1/me` | Verified principal and active tenant memberships | Authentication required |
| POST | `/v1/cases` | Persist a private service case | Auth + tenant role + salon-record consent |
| GET | `/v1/cases/:id` | Read a case within active tenant | Auth + tenant RLS |
| POST | `/v1/cases/:id/consents` | Append consent decision/revocation | Auth + explicit decision + idempotency |
| POST | `/v1/learning/contributions:ingest` | Trusted server-side learning ingestion | Internal policy gates only; never browser approval |

## Error behavior

- Use generic 401/403 responses without disclosing whether another tenant's resource exists.
- Use 404 for inaccessible tenant-scoped resources where that prevents enumeration.
- Validate payload size and schema before database work.
- Require idempotency for all mutating consent and ingestion operations.
- Never log request bodies, raw notes, tokens, cookies, connection strings, or client identifiers.

## Transaction rules

For each tenant-scoped request:

1. Verify the bearer/session token cryptographically and validate issuer, audience, expiry, and revocation policy.
2. Resolve the requested tenant against server-side membership; reject if absent or revoked.
3. Begin a database transaction.
4. Set `app.tenant_id` and `app.user_subject` transaction-locally.
5. Perform only the authorized operation and commit.
6. Roll back on any failure and clear context automatically by ending the transaction.

The runtime role must not own tables, be superuser, or have BYPASSRLS. No production endpoint is enabled by this contract alone.
