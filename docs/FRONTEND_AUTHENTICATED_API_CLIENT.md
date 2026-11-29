# Frontend authenticated API client

**Status:** Transport boundary implemented; Managed Better Auth UI integration remains a separate change.

## Contract

- The browser obtains a short-lived access token from the configured identity provider through an injected token provider.
- The API client requests a token for each call and sends it only as an Authorization Bearer header.
- The client does not persist, log, decode, or otherwise interpret access tokens.
- Requests use `cache: no-store`, `credentials: omit`, and `redirect: error`.
- API URLs must use HTTPS, except localhost HTTP during development. URLs containing credentials, query strings, or fragments are rejected.
- The `/v1/me` response is runtime-validated. Unknown membership roles or malformed payloads fail closed.
- The API remains authoritative for subject verification and active tenant membership. Client state is presentation only and never grants access.

## Configuration

Set `VITE_COLORIST_API_URL` to the deployed Colorist API base URL in the frontend deployment environment. Do not put database credentials, Neon API keys, or server secrets in Vite variables.

The token provider is deliberately injected. This keeps the transport independent of a particular auth SDK and makes authorization behavior testable without creating real accounts. The next change can wire the official Neon Managed Better Auth SDK after the cross-origin session and JWT flow is verified against a controlled account.

## Explicit non-goals

This client does not add case persistence, tenant switching, consent mutation, learning ingestion, local token storage, or offline caching. A successful `/v1/me` response does not itself authorize a case operation; every future data route must independently enforce tenant membership and RLS on the server.
