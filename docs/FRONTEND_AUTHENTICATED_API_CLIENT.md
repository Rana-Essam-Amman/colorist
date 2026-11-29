# Frontend authenticated API client

**Status:** Managed Better Auth session integration, verified membership loading, in-memory active-tenant selection, and tenant-scoped paginated history transport are implemented. Live case history remains dependent on deploying the matching API; case storage remains disabled by default.

## Contract

- The browser obtains a short-lived access token from the configured identity provider through an injected token provider.
- The API client requests a token for each call and sends it only as an Authorization Bearer header.
- The client does not persist, log, decode, or otherwise interpret access tokens.
- Requests use `cache: no-store`, `credentials: omit`, and `redirect: error`.
- API URLs must use HTTPS, except localhost HTTP during development. URLs containing credentials, query strings, or fragments are rejected.
- The `/v1/me` response is runtime-validated. Unknown membership roles or malformed payloads fail closed.
- The API remains authoritative for subject verification and active tenant membership. Client state is presentation only and never grants access.
- The workspace requires at least one active membership. Multiple memberships require an explicit in-session tenant choice; the selection is not persisted in browser storage.
- The history client validates the complete response shape, caps pages at 50, sends no cookies, and disables HTTP caching.

## Configuration

Set `VITE_COLORIST_API_URL` to the deployed Colorist API base URL in the frontend deployment environment. Do not put database credentials, Neon API keys, or server secrets in Vite variables.

The token provider remains injected and is wired to the official Neon Managed Better Auth client by the authenticated gate. A real valid-token request and tenant RLS integration check remain outstanding.

## Explicit non-goals

This client does not add case creation, consent mutation, learning ingestion, local token storage, or offline caching. Tenant switching is in-memory presentation state only. A successful `/v1/me` response does not itself authorize a case operation; every future data route must independently enforce tenant membership and RLS on the server.
