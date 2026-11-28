# Colorist backend security model

## Status

This is a staged backend foundation, not a production-ready API. The dedicated Neon project `colorist-global-hub` is separate from FOX/Catch and located in Frankfurt. The default database branch remains empty until reviewed migrations are explicitly applied.

## Trust boundaries

- Browser/PWA is an untrusted client. It never receives a database URL, owner credential, service token, or authority to approve learning.
- The future API authenticates the principal, resolves active tenant memberships server-side, authorizes the operation, and sets transaction-local PostgreSQL context.
- Operational case data remains tenant-scoped in `app`.
- Learning contributions live in a separate schema and deliberately omit tenant, client, and employee identifiers.
- Ingestion receipts and audit events record minimal policy and outcome metadata, not copies of consultation notes or payloads.
- Manufacturer rules remain a separate immutable knowledge domain. Observed outcomes cannot modify shade mappings, ratios, corrector doses, developer, timing, compatibility, or safety rules.

## Database rules

- Tenant tables use PostgreSQL RLS and `FORCE ROW LEVEL SECURITY`.
- The API must set `app.tenant_id` and `app.user_subject` with transaction-local `set_config(..., true)` only after verifying identity and membership.
- Never trust tenant IDs, staff IDs, roles, consent approvals, jurisdiction, or quality approval supplied by the browser.
- The normal API database role must be separate from the owner, must not be superuser or BYPASSRLS, and must receive only required schema/table privileges.
- The Neon `colorist_owner` role is a privileged database owner and currently has `BYPASSRLS`. It is restricted to operator-controlled migrations and manual bootstrap. It must never be used by the API or exposed to the browser.
- The API must use a transaction per request and set context inside that transaction. Session-level tenant context is prohibited.
- Learning contributions have RLS enabled and no client-facing policy. No runtime role is granted access until trusted ingestion and aggregate-reader design is reviewed.
- Consent and audit records are append-only at the application privilege layer. Runtime grants must not include UPDATE or DELETE on these tables.
- Idempotency keys are unique per tenant for consent and ingestion receipts.

## Membership discovery before tenant context

Migration `0002_membership_resolution.sql` introduces a dedicated PostgreSQL capability role:

- `colorist_membership_resolver` is `NOLOGIN`, `NOINHERIT`, and `NOBYPASSRLS`.
- It can SELECT only `app.tenants` and `app.tenant_memberships`; it has no grants on service cases, consent events, audit records, or learning contributions.
- RLS scopes membership rows to the transaction-local `app.user_subject`; tenant rows are visible only where that subject has an active membership.
- Before assuming the resolver role, the API must set `app.user_subject` transaction-locally from the subject claim of a cryptographically verified session. The resolver query must still be parameterized and filtered by that subject.
- The API login role is not created by this migration. An operator must create a separate least-privilege API login and grant it membership in `colorist_membership_resolver`. Because the capability role is NOINHERIT, the API must explicitly use `SET LOCAL ROLE colorist_membership_resolver` in a short, dedicated resolver transaction.
- The subject must never come from request JSON, query parameters, or a caller-selected header.
- Resolver output is limited to active `tenant_id`, tenant name, and membership role. The API must then authorize the requested tenant and open a separate transaction under its normal API role, setting `app.tenant_id` and `app.user_subject` transaction-locally.
- The resolver role is not granted to browser clients. No API endpoint may return other users' memberships.

This is a narrow server-side capability, not a cryptographic identity verifier. The API remains responsible for validating token signature, issuer, audience, expiry, and revocation before passing the subject to the parameterized lookup. PostgreSQL custom settings are not cryptographic; the trust anchor is the server-only API login and its verified-token handling.

## Tenant bootstrap

- Initial tenant creation is an operator-controlled database-owner operation, not a public signup or browser API.
- The operator must use the privileged `colorist_owner` role only through a controlled administrative session, generate the tenant UUID, verify the owner's authenticated identity subject against the selected identity provider, and insert the tenant plus its initial active `owner` membership in one transaction.
- The owner role currently has `BYPASSRLS`; therefore bootstrap is an operational trust boundary, not a restrictive RLS policy. Its credential must never be used by the API or browser.
- No API or resolver role receives INSERT on tenants or memberships.
- Automated self-service tenant creation is out of scope until a separately reviewed provisioning workflow exists.

## Data minimization

- No client name, phone, email, photo, photo reference, raw consultation notes, or cross-salon subject identifier belongs in `learning.contributions`.
- The operational case schema is private salon data. It is not automatically eligible for learning.
- A learning contribution is created only after the server rechecks salon-record consent, secondary-learning consent, jurisdiction, schema/catalog applicability, and professional quality gates.
- Revocation must prevent future contribution and trigger the separately designed deletion/withdrawal procedure for previously contributed evidence.

## Learning output controls

- The existing domain engine's provisional minimum cohort of 20 remains the floor, not an anonymity guarantee.
- Suppress rare subgroups and apply anti-differencing controls.
- No salon or employee rankings, no individual case retrieval, and no small-cohort inference.
- Outputs remain descriptive evidence, not predictions or technical formula recommendations.

## Deliberately not enabled

- Authentication provider and session issuance
- API deployment or public endpoint
- Runtime API credentials or secret distribution
- Live data persistence or uploads
- Trusted ingestion, cross-salon pooling, or aggregate-reader access
- Formula generation, chemical execution, AI prediction, or manufacturer-rule mutation

## Next gates

1. Review and merge the membership-resolution migration.
2. Validate it on a disposable Neon branch with two tenants and two principals before applying it to the default branch.
3. Apply reviewed migrations to the dedicated Colorist database only after merge verification.
4. Create and test least-privilege API credentials; prove RLS with adversarial cross-tenant tests.
5. Select and implement a verified identity provider and independently deployable API runtime.
6. Add authenticated case persistence, consent rechecks, idempotency, audit, and learning ingestion.
7. Complete privacy, deletion, backup/restore, and production-readiness review before real customer data.
