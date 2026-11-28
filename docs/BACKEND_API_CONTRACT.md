# Backend API contract (initial boundary)

## Runtime separation

The API is a separate deployable service. It must not be imported into the Vite browser bundle or included in the PWA service-worker cache. The browser communicates only over HTTPS with the API.

## Required request context

The API derives the following values from a verified identity session and server-side database lookup:

- `principal.subject`
- `tenant.id`
- `tenant.role`
- `jurisdiction`

A request body may identify a resource, but it may never establish the caller identity, tenant membership, role, consent validity, quality approval, or learning eligibility.

## Membership resolution sequence

Before tenant context exists, the API must:

1. Verify the session token cryptographically and validate issuer, audience, expiry, and revocation policy.
2. Extract `principal.subject` from the verified token claims. Never accept this value from browser-controlled request data.
3. Start a short, dedicated database transaction using the server-only API login.
4. Set `app.user_subject` transaction-locally from the verified principal subject using a parameterized `set_config('app.user_subject', $1, true)` call.
5. Execute `SET LOCAL ROLE colorist_membership_resolver`.
6. Run a parameterized SELECT joining `app.tenant_memberships` to `app.tenants`, filtered by the verified subject and active statuses.
7. Commit. Transaction end resets the temporary role and subject context.
8. Reject if the requested tenant is not among the returned active memberships. Do not reveal whether a different user's membership exists.

The resolver role is `NOLOGIN`, `NOINHERIT`, and `NOBYPASSRLS`. Its RLS policies bind membership rows to the transaction-local verified subject and expose tenant rows only for those memberships. It can read only active tenant and membership rows and has no access to service cases, consent, audit, or learning data. The API login must not inherit the resolver role; it may assume it only for the short resolver transaction. The database role is never exposed to the browser.

After membership resolution, the API starts a separate transaction under its normal least-privilege API role, sets `app.tenant_id` and `app.user_subject` using transaction-local `set_config(..., true)`, performs the authorized tenant-scoped operation, and commits or rolls back.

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

## Tenant bootstrap

Initial tenant creation is not exposed as a public endpoint. A database operator uses the privileged `colorist_owner` role in a controlled administrative session to create the tenant and its initial owner membership in one transaction. That role currently has `BYPASSRLS`, so it must never be used by the API or browser. The subject must be verified against the selected identity provider. No browser-supplied role, subject, or tenant ID is authoritative.

## Error behavior

- Use generic 401/403 responses without disclosing whether another tenant's resource exists.
- Use 404 for inaccessible tenant-scoped resources where that prevents enumeration.
- Validate payload size and schema before database work.
- Require idempotency for all mutating consent and ingestion operations.
- Never log request bodies, raw notes, tokens, cookies, connection strings, or client identifiers.

## Transaction rules

For each tenant-scoped request:

1. Verify identity and resolve active membership as described above.
2. Begin a new database transaction under the normal API role.
3. Set `app.tenant_id` and `app.user_subject` transaction-locally.
4. Perform only the authorized operation and commit.
5. Roll back on any failure; transaction end clears context automatically.

The runtime role must not own tables, be superuser, or have BYPASSRLS. No production endpoint is enabled by this contract alone.
