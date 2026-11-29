# Tenant workspace and service history

## Scope

The authenticated frontend now opens a workspace only after the API verifies the signed-in subject and returns active memberships. A user with one membership enters that workspace for the current page session. A user with multiple memberships must choose one; the active tenant selection remains in React memory and is not persisted in browser storage.

The workspace header allows switching only among memberships returned by the authenticated `/v1/me` response. This is presentation state, not an authorization grant. Every server request still carries the verified bearer token and tenant path; the API establishes transaction-local subject and tenant context and PostgreSQL RLS remains authoritative.

## Service history

The history screen calls `GET /v1/tenants/{tenantId}/cases` with a page size of 20 and the opaque keyset cursor returned by the API. The frontend caps page size at 50, validates the response shape and tenant identity, does not cache the response, and clears the displayed page when the active tenant changes. The server cursor preserves PostgreSQL timestamp microseconds as text so JavaScript millisecond date precision cannot skip rows between pages.

The UI renders only the pseudonymous case reference, service key, timestamp, case version, and consent decisions. It does not expose raw diagnosis, notes, product usage or outcome payloads in the summary view.

## Fail-closed behavior

- Missing or invalid authentication blocks workspace entry.
- No active membership blocks workspace entry.
- A tenant switch can select only a membership from the verified membership response.
- A disabled case-storage API returns a visible disabled state; the frontend does not fall back to local persistence or fabricate records.
- API errors do not cause the frontend to write data elsewhere.
- No case creation, consent mutation, photo upload, learning ingestion, or formula execution is enabled by this change.

## Release boundary

This frontend is compatible with the merged tenant case-history API source, but the currently deployed Neon Function must be updated before the screen can load history from the live service. Case storage remains disabled by default until the consent policy, retention/deletion workflow, live migration review, and valid-token tenant integration checks are completed.
