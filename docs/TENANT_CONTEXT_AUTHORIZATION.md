# Tenant context authorization

## Status

This change adds a server-side selected-tenant authorization boundary. It does not create tenants, grant memberships, expose case data, or enable case writes.

## Request contract

`GET /v1/tenants/{tenantId}/access`

- Requires a valid Neon Managed Auth Bearer token.
- The API derives the user subject only from the verified JWT.
- The path tenant ID is a selector, not proof of authorization.
- The database transaction sets `app.user_subject` and `app.tenant_id` transaction-locally, assumes `colorist_api_runtime`, and queries the membership under forced RLS.
- Only an active membership in an active tenant is returned.
- Inaccessible, revoked, suspended, and nonexistent tenants all return the same `404 tenant_not_found` response.
- The response is marked `Cache-Control: no-store`.

## Transaction rules

1. Acquire one pooled connection.
2. Begin a transaction.
3. Set verified subject and requested tenant context using parameterized `set_config(..., true)`.
4. Assume `colorist_api_runtime` with `SET LOCAL ROLE`.
5. Query membership and active tenant under RLS.
6. Commit or roll back.
7. Release the connection only after transaction completion.

The request never trusts a subject, role, or tenant claim from browser JSON. Session-level PostgreSQL context is prohibited. The database RLS policy remains the final authorization control.

## Not enabled by this change

- Tenant creation or invitations.
- Service-case reads or writes.
- Consent writes or revocation.
- Learning ingestion or retrieval.
- Formula generation or chemical execution.
- Any real salon/customer data.


## Operator-managed catalog context (migration 0014)

`GET /v1/tenants/{tenantId}/catalog-context`

- Uses the same verified-subject and selected-tenant authorization boundary.
- Reads only the current effective row from `app.tenant_catalog_contexts` under forced RLS.
- The API runtime has SELECT only. It cannot create, update, suspend, supersede, or delete a mapping.
- Context rows are provisioned through a separately controlled operator process; the migration seeds no tenant and does not change live Neon.
- A missing or expired mapping returns `409 tenant_catalog_context_unavailable`; the endpoint never falls back to browser-supplied market, product line, catalog, or environment guesses.
- The mapping basis is reported as an operator-recorded classification only; it is not independently verified by this endpoint. `project_owner_attestation` is not manufacturer or regulatory confirmation.
- The response always keeps formula generation and chemical execution disabled.

The mapping stores market, brand, product-line, source-market, applicability, catalog dataset and version, evidence basis/reference, and effective dates. The database enforces one active mapping per tenant and retains superseded records for operator audit. A future mapping change must be a separately reviewed operator action that preserves superseded rows for audit.
