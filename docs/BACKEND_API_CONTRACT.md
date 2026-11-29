# Backend API contract

## Runtime separation

The API is a separate deployable Neon Function. It is not imported into the Vite browser bundle or included in the PWA service-worker cache. The browser communicates only over HTTPS with the API.

## Identity and request context

The API verifies Managed Better Auth access tokens against the configured JWKS endpoint and exact issuer. Signature, issuer, expiration, not-before, and required subject claims are validated before any database authorization query.

The API derives principal subject, tenant ID, and tenant role from verified identity and server-side authorization. Request JSON may identify a resource, but it may never establish caller identity, tenant membership, role, consent validity, quality approval, or learning eligibility.

## Implemented endpoints

| Method | Path | Purpose | Gate |
|---|---|---|---|
| GET | `/health/live` | Process liveness | Public |
| GET | `/health/ready` | Database connectivity | Public; generic 503 |
| GET | `/v1/me` | Verified principal and active memberships | Valid Bearer token |
| GET | `/v1/tenants/{tenantId}/access` | Resolve one selected active tenant membership | Valid Bearer token; forced RLS; transaction-local subject and tenant context |

The API returns generic authentication and availability errors. It never returns tokens, connection details, SQL errors, or records from other tenants. Authenticated membership responses use `Cache-Control: no-store`.

## Selected tenant authorization sequence

1. Verify the Bearer token and derive the subject from its signed claims.
2. Validate the path tenant ID as a UUID. It is a selector, not proof of authorization.
3. Start a database transaction using the restricted API login.
4. Set `app.user_subject` and `app.tenant_id` transaction-locally with parameterized `set_config(..., true)`.
5. Assume `colorist_api_runtime` using `SET LOCAL ROLE`.
6. Query the membership joined to an active tenant. Forced RLS applies to both tables.
7. Return only the selected tenant name/ID and verified role.
8. Return the same 404 for nonexistent, inactive, suspended, revoked, or unauthorized tenants.
9. Commit/rollback and release the connection. Session-level tenant context is prohibited.

## Membership discovery sequence

1. Verify the Bearer token.
2. Set `app.user_subject` transaction-locally.
3. Assume `colorist_api_runtime`, then `colorist_membership_resolver`.
4. Query active memberships joined to active tenants under subject-scoped RLS.
5. Commit so role and context reset before connection reuse.

## Planned endpoints (not implemented)

| Method | Path | Purpose | Gate |
|---|---|---|---|
| POST | `/v1/tenants/{tenantId}/cases` | Persist private service case | Auth + tenant role + salon-record consent |
| GET | `/v1/tenants/{tenantId}/cases/{caseId}` | Read case within active tenant | Auth + tenant RLS |
| POST | `/v1/tenants/{tenantId}/cases/{caseId}/consents` | Append consent decision/revocation | Auth + explicit decision + idempotency |
| POST | `/v1/learning/contributions:ingest` | Trusted server-side learning ingestion | Internal policy gates only; never browser approval |

## Tenant bootstrap

Initial tenant creation is not exposed as a public endpoint. A database operator uses `colorist_owner` in a controlled administrative session to create the tenant plus initial owner membership in one transaction. This role has `BYPASSRLS` and must never be used by the API or browser.

## Error and logging behavior

- Generic 401/403 responses; use 404 for inaccessible tenant-scoped resources where that prevents enumeration.
- Validate payload size/schema before database work.
- Require idempotency for mutating consent and ingestion operations.
- Never log request bodies, raw notes, tokens, cookies, connection strings, or client identifiers.

No production data endpoint is enabled by this change.
