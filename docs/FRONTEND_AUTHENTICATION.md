# Frontend Authentication and Workspace Gate

## Scope

The React application uses the official `@neon/auth` client with the
`BetterAuthReactAdapter`. The client is pinned to `0.8.2`; do not use
the deprecated `@neondatabase/auth` package.

The browser uses Neon Auth's typed JWT bridge (`createInternalNeonAuth().getJWTToken()`)
and passes a fresh token to the existing fail-closed Colorist API client. The
React adapter explicitly includes credentials for cross-origin auth requests. Do not
use the session cookie identifier as an API bearer token, read cookies
manually, persist tokens in local storage, or add database credentials to
Vite environment variables.

## Required public environment variables

Copy `.env.example` to `.env.local` for local development:

- `VITE_NEON_AUTH_URL`: Neon Managed Auth base URL from the Colorist Neon
  project. This is a public service URL, not a secret.
- `VITE_COLORIST_API_URL`: invocation URL for the deployed `coloristapi`
  Neon Function. This is a public API endpoint, not a secret.

Both values must use HTTPS outside localhost. The application fails closed
when either value is missing or malformed.

## Origin configuration before a production frontend

The frontend origin must be explicitly configured in both places before
cross-origin production authentication is expected to work:

1. Add the exact production frontend origin to Neon Auth trusted origins.
2. Add the same exact origin to the Neon Function's
   `COLORIST_ALLOWED_ORIGINS` configuration, then deploy and run the
   post-deployment smoke checks.

Do not use wildcard origins. The production frontend domain has not yet been
selected, so no production origin is added by this change. Localhost remains
the only approved development origin until the domain is selected.

## Email verification

The current Neon Auth branch requires email verification at sign-up and uses
one-time verification codes (`email_verification_method: otp`). The UI
therefore submits the six-digit code through
the Better Auth email-OTP endpoints through the SDK client's typed `$fetch`
transport (`/email-otp/verify-email` and `/email-otp/send-verification-otp`).
Codes are time-limited and
rate-limited by Neon Auth. The configured shared Neon email sender is suitable
for development only; configure a dedicated SMTP provider before production
onboarding.

## Runtime access policy

The UI distinguishes unauthenticated, authenticated-without-membership,
membership-verified, and API/session error states. The server remains the
authority for identity and active tenant memberships.

Even when a membership is present, this change does not open the salon
workspace. Tenant-scoped case and consent APIs, explicit active-tenant
selection, server-side authorization, audit coverage, and integration tests
must be completed first. Do not enter real salon or client data yet.

## Verification boundary

Unit tests cover public URL configuration validation. CI must also type-check,
run the existing API/database integration suite, and build the production
bundle. A real sign-in test still requires an explicitly approved test email
and the selected frontend origin; no account or tenant is created by this PR.
