---
name: colorist-client-history
description: Govern private, minimized, tenant-scoped client service history, consent provenance, access, export, and deletion.
---

# Colorist Client History

**Skill status:** REVIEW_REQUIRED

## Mission
Provide authorized staff a reliable service history while minimizing client information and preventing disclosure between salons. A client reference is privacy-sensitive linkable data, not proof of anonymity. This skill does not approve collecting names, contact details, photos, medical information, free-text notes, or establish legal retention periods.

## Evidence-or-UNKNOWN / BLOCKED
Every history field and operation requires an approved purpose/source and a direct test at the API/database boundary. Missing legal policy, retention period, consent workflow, export/deletion coverage, or production verification is UNKNOWN/BLOCKED. Source code is not proof of live capability.

## Current repository boundary
Documented implementation derives a pseudonymous client directory from tenant-scoped service cases; it does not create a separate client identity table. Directory summaries include opaque client reference, retained case count, and first/last retained case timestamps. References must not encode names or contact details. History is tenant-scoped, paginated, non-cacheable, and details are fetched on demand. A client-specific detail lookup checks tenant, client reference, and case ID together and uses a non-disclosing mismatch response. UI clears history state on tenant change and does not persist it in browser storage. Reconcile with current source, migrations, and tests.

## Data minimization
- Keep references opaque and random, free of personal identifiers.
- Store only structured service evidence needed for approved purpose.
- Separate summary endpoints from detail endpoints; do not fetch diagnosis/formula/outcome payloads for list views.
- Do not render/log free text or sensitive fields by default.
- Do not create a second client identity store without reviewed purpose, schema, and retention.
- Never cache history in service worker, browser storage, analytics, URLs, or shared CDN.
- Do not expose details in notification previews, titles, errors, screenshots, or telemetry.

## Authorization and consent
Every read/mutation authenticates user, resolves active membership and role, establishes transaction-local tenant context, and relies on forced RLS. Client reference and case ID are filters, not authorization. Consent scopes and policy versions are server-owned. Salon-record retention, secondary learning, and photography are independent decisions. Withdrawal stops future processing and triggers approved downstream revocation/deletion. Do not promise historical erasure until all copies and backup behavior are verified.

## Required behaviors
- List: minimal summary projection, stable keyset pagination, bounded page size, deterministic ordering.
- Detail: explicit on-demand fetch, exact tenant + clientRef + case match, no-store, no browser persistence.
- Tenant switch: clear selected client, pages, details, pending requests, and in-flight responses.
- Access change: revoke access after membership/role change.
- Export: tenant/subject-scoped, authenticated, audited, minimized, protected from enumeration.
- Deletion/correction: follow approved retention policy and gated deletion function; preserve only explicitly approved minimal evidence.
- Search: scope tenant before filtering/aggregation; do not leak cross-tenant counts or suggestions.

## Required tests
Use synthetic client references in two or more tenants. Test cross-tenant clientRef/caseId substitution; list/detail/search/count/cursor/export/download isolation; unknown/forbidden fields; independent consent scopes; transactional deletion and dependent evidence; idempotent retry and concurrent learning ingestion; stale response after tenant switch/revocation; Cache Storage/IndexedDB/local/session storage/logs/traces/notification payload; equal-timestamp keyset pagination; no-store headers and on-demand details. Disposable PostgreSQL tests are required for RLS/deletion. No real client records in tests without separate approval.

## Sources
Repository: docs/TENANT_WORKSPACE_AND_HISTORY.md; docs/BACKEND_API_CONTRACT.md; docs/BACKEND_SECURITY_MODEL.md; AGENTS.md.
Official: PostgreSQL RLS (https://www.postgresql.org/docs/current/ddl-rowsecurity.html); NIST Privacy Framework (https://www.nist.gov/privacy-framework); OWASP ASVS (https://owasp.org/www-project-application-security-verification-standard/); WCAG 2.2 (https://www.w3.org/TR/WCAG22/).

## Stop and handoff
Do not expand collection or enable real records while retention, consent, production RLS, export, deletion, or backup reconciliation is unresolved. Report each field's purpose, storage path, authorization test, retention authority, and exact evidence.
