# Colorist backend security model

## Status

This is the first backend foundation, not a production-ready API. The dedicated Neon project `colorist-global-hub` is separate from FOX/Catch and located in Frankfurt. The database is intentionally empty until this migration is reviewed and merged.

## Trust boundaries

- Browser/PWA is an untrusted client. It never receives a database URL, owner credential, service token, or authority to approve learning.
- The future API authenticates the principal, resolves an active tenant membership server-side, authorizes the operation, and sets transaction-local PostgreSQL context.
- Operational case data remains tenant-scoped in `app`.
- Learning contributions live in a separate schema and deliberately omit tenant, client, and employee identifiers.
- Ingestion receipts and audit events record minimal policy and outcome metadata, not copies of consultation notes or payloads.
- Manufacturer rules remain a separate immutable knowledge domain. Observed outcomes cannot modify shade mappings, ratios, corrector doses, developer, timing, compatibility, or safety rules.

## Database rules

- Tenant tables use PostgreSQL RLS and `FORCE ROW LEVEL SECURITY`.
- The API must set `app.tenant_id` and `app.user_subject` with transaction-local `set_config(..., true)` only after verifying identity and membership.
- Never trust tenant IDs, staff IDs, roles, consent approvals, jurisdiction, or quality approval supplied by the browser.
- The runtime database role must be separate from the owner, must not be superuser or BYPASSRLS, and must receive only required schema/table privileges.
- The API must use a transaction per request and set context inside that transaction. Session-level tenant context is prohibited.
- Learning contributions have RLS enabled and no client-facing policy. No runtime role is granted access until the trusted ingestion and aggregate-reader design is reviewed.
- Consent and audit records are append-only at the application privilege layer. Runtime grants must not include UPDATE or DELETE on these tables.
- Idempotency keys are unique per tenant for consent and ingestion receipts.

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
- Runtime database role and secret distribution
- Live data persistence or uploads
- Trusted ingestion, cross-salon pooling, or aggregate-reader access
- Formula generation, chemical execution, AI prediction, or manufacturer-rule mutation

## Next gates

1. Review and merge the schema migration.
2. Apply it to the dedicated Colorist database only after merge verification.
3. Create a least-privilege runtime role and prove RLS with two-tenant adversarial tests.
4. Select and implement a verified identity provider and independently deployable API runtime.
5. Add authenticated case persistence, consent rechecks, idempotency, audit, and learning ingestion.
6. Complete privacy, deletion, backup/restore, and production-readiness review before real customer data.
