# Persistent Tenant Learning Governance

Status: migrations 0006–0007, gated tenant governance APIs, server-owned case catalog stamping, and a gated professional quality-review route are implemented in source. Trusted learning ingestion from PR #58 and forward migrations 0008–0010 are merged; PR #71 adds the lock-order correction. No frontend controls, live migration, API deployment, jurisdiction/catalog/staff-policy approval, or learning activation is included.

## Purpose

This foundation persists the two governance facts that must exist before a salon case can be considered for global descriptive learning:

1. The salon's own versioned participation decision.
2. The tenant's declared jurisdiction, evaluated separately from legal/transfer approval.

Neither fact is inferred from a browser payload or a tenant signup.

## Salon participation history

`app.tenant_learning_participation_events` is append-only. Each event records:
- tenant scope;
- explicit `granted`, `denied`, or `revoked` decision;
- exact agreement version supplied by server configuration (never chosen by the browser);
- actor subject derived from the verified transaction-local identity;
- server-assigned decision and record timestamps;
- SHA-256 idempotency-key hash and request fingerprint.

The latest event by immutable event sequence is the current participation state. A later grant never changes the historical decision for an earlier case; the eligibility evaluator still checks the grant's server-assigned time against case creation. Revocation/denial becomes the current state immediately.

Only active tenant owners and admins may append participation events. An active membership may read the minimal governance projection. Viewer/colorist/assistant roles cannot change participation.

## Tenant jurisdiction and legal approval

`app.tenant_jurisdiction_events` is an append-only history of tenant jurisdiction declarations and explicit clears. The API/database function accepts an uppercase two-letter code shape; this shape check is not a full ISO registry validation.

A tenant declaration is not a legal approval.

`app.learning_jurisdiction_approval_events` is a separate operator-managed append-only approval history. It records `approved`, `suspended`, or `revoked`, an approval version, effective time, and an internal review reference. The migration inserts no rows. Therefore every jurisdiction is unapproved by default.

Only the database operator may add jurisdiction approval events. The API runtime has no direct table grants and no function to alter this legal/transfer allow-list. The database stamps the approval's recorded time even if an operator supplies a historical effective date. The trusted API must derive the domain gate's `approvedAt` conservatively from the latest tenant jurisdiction declaration time, the legal approval's `effective_at`, and its database-stamped `recorded_at` (the latest of the three). This prevents retroactively entered approvals or later tenant jurisdiction declarations from backfilling older cases.

## Database access boundary

All three event tables:
- have RLS enabled and forced;
- have no RLS policies;
- grant no direct table privileges to `colorist_api_runtime` or `colorist_membership_resolver`;
- reject UPDATE and DELETE through append-only triggers.

The API runtime receives EXECUTE only on three SECURITY DEFINER functions, each with a pinned `pg_catalog` search path:

- `app.read_tenant_learning_governance(uuid)`
- `app.record_tenant_learning_participation(uuid,text,text,text,text)`
- `app.record_tenant_learning_jurisdiction(uuid,text,text,text)`

The functions require transaction-local tenant and subject context. Read access rechecks active membership and tenant status. Write access additionally requires active owner/admin membership. The actor is never accepted as a function argument; it is derived from the verified server-set subject context.

Writes serialize idempotency checks with transaction advisory locks. Raw idempotency keys are not stored; only SHA-256 hashes and request fingerprints are retained. Each successful governance change emits a minimal tenant audit event.

## HTTP API contract

The API exposes three tenant-scoped routes, all authenticated with a verified Bearer token and marked `Cache-Control: no-store`:

- `GET /v1/tenants/{tenantId}/learning-governance` returns the minimal participation and jurisdiction/approval projection for an active tenant member. Inaccessible tenants return the same 404.
- `POST /v1/tenants/{tenantId}/learning-participation` accepts exactly `{ "decision": "granted" | "denied" | "revoked" }`. The agreement version is read only from `COLORIST_LEARNING_PARTICIPATION_AGREEMENT_VERSION`; client-supplied versions and extra fields are rejected.
- `POST /v1/tenants/{tenantId}/learning-jurisdiction` accepts exactly `{ "jurisdictionCode": "JO" }` or `{ "jurisdictionCode": null }` to append a clear event. It validates only the uppercase two-letter shape and never creates legal approval.

Both write routes require a valid `Idempotency-Key`. The API fingerprints the validated operation server-side and calls only the migration 0006 SECURITY DEFINER functions inside a short transaction with verified transaction-local subject and tenant context. The database functions remain authoritative for owner/admin writes; the API does not trust a role or actor in the request.

All routes return `503` unless `COLORIST_LEARNING_GOVERNANCE_ENABLED=true`. Participation writes also return `503` unless the server agreement version is configured and matches the allowed version syntax. Both settings are off/unset by default. Do not enable them until migration 0006 is applied to the intended database and the operator has reviewed the agreement and jurisdiction process.

## Trusted evidence foundation (migration 0007)

Migration 0007 adds three evidence stores:

- `app.learning_staff_governance_approval_events`: operator-managed global policy decisions, versioned and append-only.
- `app.learning_catalog_approval_events`: operator-managed approvals for an exact service key and catalog version; no approval is inferred from a schema version.
- `app.case_learning_quality_review_events`: tenant-scoped professional review decisions, with reviewer subject derived from the verified transaction context.

Operator approval rows require an evidence reference. The database stamps the recording time and database role; this records the authenticated database principal, not a claim that a particular human identity was independently verified. The API runtime has no direct table grants and no route to create or alter operator approvals.

The quality-review function is callable only through the restricted API runtime function grant. PR #57 exposes it through `POST /v1/tenants/{tenantId}/cases/{caseId}/learning-quality-review`; the request supplies only `approved` or `blocked`, while the review version is server-configured. The route is disabled unless `COLORIST_LEARNING_QUALITY_REVIEW_ENABLED=true` and a valid `COLORIST_LEARNING_QUALITY_REVIEW_VERSION` are present. It rechecks active tenant membership and requires an owner, admin, or colorist role, a matching tenant/case context, and a non-empty observed-result object with a valid, non-future `observedAt` timestamp. Review timestamps and reviewer subject are database/server derived. Writes are idempotent and immutable to runtime roles. Explicit retention deletion of the parent case cascades its quality-review rows; the runtime has no direct delete privilege.

The read function returns only current case evidence: latest salon-record and secondary-learning consent events, latest salon participation and jurisdiction, matching jurisdiction approval, current staff-policy approval, exact service/catalog approval, quality review, and a boolean indicating whether photo references exist. It does not return approval reference text, raw case JSON, or direct customer/staff identifiers.

Catalog approval matches the immutable `service_cases.catalog_version` exactly. Migration 0007 adds this nullable column so legacy cases remain explicitly unversioned. PR #57 makes new case creation resolve the version from the server-only `COLORIST_SERVICE_CATALOG_VERSIONS` map; the browser cannot supply or override it. Missing configuration fails closed with 503. If the field is null or has no matching operator approval, catalog evidence is null and eligibility must fail closed. For eligibility, the consuming server must use the later of each approval's `effective_at` and database-stamped `recorded_at`, and must still compare it with case creation time. No learning ingestion or contribution write is enabled by this migration.

## Server-owned catalog stamping and quality-review API

Case creation now resolves each service key through the server-only `COLORIST_SERVICE_CATALOG_VERSIONS` JSON map. The selected version is included in the idempotency fingerprint and persisted to `service_cases.catalog_version`; a configuration change under a reused idempotency key therefore conflicts instead of silently replaying a case under different catalog provenance. No default catalog approval is inferred from this mapping. Operator approval remains a separate, manual governance action.

The quality-review route accepts only an exact one-field decision body and a required idempotency key. The review version is supplied by server configuration, and the migration 0007 database function remains authoritative for active membership, role, observed-outcome presence, timestamp validity, and append-only persistence. The feature gate is off by default.

## Trusted learning ingestion (merged source; disabled by default)

Migrations 0008–0010 and `POST /v1/tenants/{tenantId}/cases/{caseId}/learning-ingestion` implement the server-owned boundary. Migration 0010 moves the case-row `FOR KEY SHARE` lock ahead of the global governance and per-case ingestion advisory locks so a deletion-first wait cannot convoy unrelated governance operations. The caller supplies only the tenant/case path and an idempotency key; any request body is rejected. The API builds a minimized candidate from the stored case and current evidence, while the database function independently rechecks current consent, salon participation, jurisdiction, legal approval, staff governance, exact catalog approval, quality review, and tenant membership.

The database persists at most one contribution per case. Missing professional review remains retryable without a receipt; other missing or invalid gates create a withheld receipt and cannot be backfilled by later approvals. Accepted contributions are withdrawn transactionally when relevant consent or governance evidence changes. Contribution IDs are newly generated rather than copied from case IDs, and timestamps are reduced to the observed month bucket.

The ingestion route requires case storage, governance, quality-review, and ingestion gates; all remain disabled by default. Runtime has no direct learning-table or ingestion-receipt access. See [Trusted Learning Ingestion](TRUSTED_LEARNING_INGESTION.md) for the full contract and withdrawal rules.

## Not included

- Frontend controls or client-side governance decisions.
- Legal review or jurisdiction approval for any country.
- Catalog approval; the current Elgon catalog remains `in_review`.
- Operator staff-governance/catalog approval, quality-review frontend workflow, and independent reviewer operations.
- Reading current case consent and constructing the trusted learning authorization envelope.
- Learning contribution ingestion, receipt creation, aggregate insight retrieval, or model training.
- Formula generation, chemical execution, prediction, or manufacturer-rule mutation.

## Verification

The CI migration suite applies migrations 0001–0010 to disposable PostgreSQL 17 and checks:
- RLS is forced with no direct policies;
- no runtime/resolver table grants;
- only the intended runtime function grants exist;
- security-definer search paths are pinned;
- owner/admin writes and viewer/revoked/cross-tenant denials;
- idempotent replay and conflicting key reuse;
- current-state projection by immutable event sequence;
- jurisdiction remains unapproved until an operator event exists;
- append-only enforcement and actor audit provenance.

No migration is applied to the live Neon branch by this PR. No deployment or production data write is performed.
