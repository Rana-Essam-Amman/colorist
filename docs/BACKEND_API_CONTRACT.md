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
| GET | `/v1/tenants/{tenantId}/access` | Resolve one selected active tenant membership | Valid Bearer token; forced RLS |
| POST | `/v1/tenants/{tenantId}/cases` | Create immutable service case plus initial consent snapshot | Valid Bearer token; selected tenant RLS; staff role; idempotency; server policy version; release gate |
| GET | `/v1/tenants/{tenantId}/cases` | Read a paginated service-case history and latest consent state per scope | Valid Bearer token; selected tenant RLS; release gate; page size 1–50 |
| GET | `/v1/tenants/{tenantId}/cases/{caseId}` | Read one service case and latest consent state per scope | Valid Bearer token; selected tenant RLS; release gate |
| POST | `/v1/tenants/{tenantId}/cases/{caseId}/consents` | Append a consent decision/revocation event | Valid Bearer token; selected tenant RLS; staff role; idempotency; release gate |

## Case persistence contract

Case creation accepts only the following top-level fields:

- `clientRef`: opaque pseudonymous reference (8–120 characters; no name/contact details).
- `serviceKey` and positive integer `schemaVersion`.
- JSON objects `diagnosis`, `plannedSnapshot`, `actualWork`, and `observedResult`.
- Exactly three consent decisions: `salon_record`, `secondary_learning`, and `photography`.

The initial `salon_record` decision must be `granted`. The other scopes must still have explicit `granted`, `denied`, or `revoked` decisions. The policy version and decision timestamp are assigned server-side; the browser cannot backdate or select a policy version.

The server rejects common direct-identifier field names recursively, unknown top-level fields, unsafe object shapes, oversized payloads, and malformed pseudonymous references. This is a minimization guard, not a guarantee that free text cannot contain identifying information. Staff instructions must prohibit names, contact details, addresses, identifying notes, and photo bytes/URLs. Photo storage is not implemented.

Every create request requires an `Idempotency-Key`. A tenant-scoped unique key plus SHA-256 canonical request fingerprint makes identical retries safe and conflicting key reuse return 409. The case and all three initial consent events plus the audit event are committed in one database transaction.

## Case history pagination

The tenant case-history endpoint defaults to 20 records and accepts a maximum page size of 50. Results are ordered by `created_at DESC, id DESC`. The opaque URL-safe cursor contains only the last row's timestamp and UUID; it is validated before use and is not an authorization credential. Each page is read in one tenant-scoped transaction, and current consent state is fetched in a single bounded query for the page. Responses are marked `Cache-Control: no-store`. The API never accepts a tenant identity from the cursor; tenant scope comes exclusively from the path plus verified subject and forced RLS.

## Consent behavior

Consent decisions are append-only events. Current state is projected from the latest event for each scope; historical decisions are not overwritten.

- `secondary_learning` and `photography` can be explicitly denied or later revoked.
- A `salon_record` revocation is deliberately rejected until a reviewed retention/deletion workflow exists. Merely appending a revocation while leaving retained data accessible would be unsafe.
- Consent writes require their own idempotency key and canonical request fingerprint.
- The API stamps the event time and policy version server-side.
- No learning contribution is created by a consent grant or by case creation.

## Release gate

Case endpoints return `503 case_storage_disabled` unless both server-side conditions are met:

- `COLORIST_CASES_ENABLED=true`
- `COLORIST_CONSENT_POLICY_VERSION` is set to the reviewed policy version.

The deployment workflow does not set either variable, so this PR cannot activate production case storage. A legal/privacy-reviewed consent policy and explicit controlled activation are required before real salon data.

## Tenant authorization and database transactions

For every tenant-scoped read/write:

1. Verify the Bearer token and derive the subject from signed claims.
2. Validate tenant and case path identifiers.
3. Start a PostgreSQL transaction using the restricted API login.
4. Set `app.user_subject` and `app.tenant_id` transaction-locally with parameterized `set_config(..., true)`.
5. Assume `colorist_api_runtime` using `SET LOCAL ROLE`.
6. Rely on forced RLS to enforce active membership and selected-tenant isolation.
7. Commit or roll back before releasing the pooled connection.

The migration separates read policies from insert policies. Only active `owner`, `admin`, `colorist`, and `assistant` memberships may create cases, append consent events, or write audit events. `viewer` remains read-only. Database grants remain append-only: no UPDATE or DELETE is granted to the API runtime.

## Planned endpoints (not implemented)

| Method | Path | Purpose | Gate |
|---|---|---|---|
| GET | `/v1/tenants/{tenantId}/cases` | Paginated case history | Auth + tenant RLS + privacy-reviewed pagination |
| POST | `/v1/learning/contributions:ingest` | Trusted server-side learning ingestion | Internal policy gates only; never browser approval |
| GET | `/v1/learning/insights` | Aggregate-only descriptive insights | Minimum cohort, suppression, separate reader role |

## Tenant bootstrap

Initial tenant creation is not exposed as a public endpoint. A database operator uses `colorist_owner` in a controlled administrative session to create the tenant plus initial owner membership in one transaction. This role has `BYPASSRLS` and must never be used by the API or browser.

## Error and logging behavior

- Generic 401 responses; use 404 for inaccessible tenant-scoped resources to prevent enumeration.
- 409 for conflicting idempotency reuse or a retention revocation that lacks a deletion workflow.
- 503 responses do not disclose SQL errors, database details, or private records.
- Never log request bodies, raw notes, tokens, cookies, connection strings, or client identifiers.

No production data endpoint is enabled by this change.
