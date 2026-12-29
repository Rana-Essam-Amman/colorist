# Frontend authenticated API client

**Status:** Managed Better Auth session integration, verified membership loading, in-memory active-tenant selection, tenant-scoped paginated history transport, pseudonymous client directory/history reads, and idempotent case-creation transport are implemented in source. The service-outcome UI is wired to prepare and submit a validated case through the authenticated API client. This is a source-level capability only: the public build-time submission flag is false by default, the server-side case-storage gate remains authoritative, and the deployed Neon Function/live migration state must be verified before any production use.

## Contract

- The browser obtains a short-lived access token from the configured identity provider through an injected token provider.
- The API client requests a token for each call and sends it only as an Authorization Bearer header.
- The client does not persist, log, decode, or otherwise interpret access tokens.
- Requests use `cache: no-store`, `credentials: omit`, and `redirect: error`.
- API URLs must use HTTPS, except localhost HTTP during development. URLs containing credentials, query strings, or fragments are rejected.
- The `/v1/me` response is runtime-validated. Unknown membership roles or malformed payloads fail closed.
- The API remains authoritative for subject verification and active tenant membership. Client state is presentation only and never grants access.
- The workspace requires at least one active membership. Multiple memberships require an explicit in-session tenant choice; the selection is not persisted in browser storage.
- The history and client-directory clients validate response shapes, cap pages at 50, send no cookies, and disable HTTP caching.
- Case creation uses `POST /v1/tenants/{tenantId}/cases`, requires a caller-owned `Idempotency-Key`, validates the tenant-scoped response, and never retries automatically. A retry must reuse the same key and identical payload.

## Consultation-to-case submission

The workspace owns the active diagnosis and pseudonymous client reference in React memory. The consultation and service-outcome screens receive that same session context; selecting a client from the directory starts a new diagnosis associated with that client's opaque reference. Switching tenants remounts the workspace and discards the prior in-memory session.

The service-outcome screen:
- blocks validation unless the linked diagnosis is ready for professional review;
- requires explicit salon-record and secondary-learning choices, and the domain assessment rejects a denied salon-record consent;
- validates staff, plan, product-use, zone, and observed-result fields before preparing a record;
- projects only the structured allow-list into the API payload, excluding free-text diagnosis notes, chemical-history details, plan summaries, execution deviations, observed shade descriptions, and photographs;
- uses a stable record-derived idempotency key and preserves the exact pending payload for retry after an uncertain network result;
- reports that a successful salon-case save does not itself submit anything to global learning.

The client directory and client-scoped service history read from the authenticated tenant API. Case details are fetched only after a history row is opened, remain in React memory, and are discarded when leaving the client history view or changing tenant.

## Release gates and operational status

- `VITE_COLORIST_API_URL` must point to the matching deployed Colorist API.
- `VITE_COLORIST_CASE_SUBMISSION_ENABLED` is false in `.env.example`; keep it false until the release gates below are independently satisfied.
- The server-side `COLORIST_CASES_ENABLED` and `COLORIST_CONSENT_POLICY_VERSION` checks remain authoritative even if a frontend build flag is enabled.
- The client-history source adds migration `0011_client_service_history_index.sql`. CI applies it only to disposable PostgreSQL; it has not been verified as applied to the live Neon database.
- The current deployed Neon Function must be checked against the merged source before relying on these endpoints. A source merge or green CI run does not deploy the Function or apply a live migration.
- A real valid-token request, tenant membership/revocation checks against the deployed API, live RLS verification, legal/privacy policy approval, retention/deletion readiness, and explicit release approval remain outstanding.

Do not enable the frontend flag, apply live migrations, deploy the Function, or activate case storage as part of ordinary source development.

## Explicit non-goals

The frontend does not persist tokens, save drafts to browser storage, cache private API responses offline, mutate consent after case creation, upload photographs, or ingest global learning contributions. It does not generate or authorize formulas or chemical execution. A successful `/v1/me` response does not itself authorize a case operation; every data route must independently enforce tenant membership and PostgreSQL RLS on the server.
