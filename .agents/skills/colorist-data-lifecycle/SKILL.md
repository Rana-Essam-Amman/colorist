---
name: colorist-data-lifecycle
description: Govern data classification, collection, storage, retention, export, deletion, backup, restore, and disposal across Colorist.
---

# Colorist Data Lifecycle

**Skill status:** REVIEW_REQUIRED

## Mission and authority
Define an evidence-backed lifecycle for every data class from collection through final disposal. Protect salon/client records, consent and audit evidence, learning contributions, identity/session data, telemetry, provider-held copies, and backups.

This is an engineering control, not legal advice or a privacy notice. Never invent a lawful basis, jurisdictional rule, retention period, legal hold, backup expiry, or customer right. These remain UNKNOWN until an authorized legal/product decision identifies the applicable jurisdiction, controller/processor roles, purpose, and authoritative requirement.

Never claim “fully erased” because a primary row was deleted. Backups, replicas, exports, logs, providers, browser caches, and restored snapshots are separate surfaces.

## Evidence-or-UNKNOWN / BLOCKED
Every lifecycle decision requires (1) authority from current repository policy, approved product/legal decision, applicable law after jurisdictional review, or official provider documentation for the exact version; and (2) reproducible verification at the actual database, API, browser, provider, backup, restore, or operational boundary.

If either is missing, mark the decision UNKNOWN and the affected capability BLOCKED. Record impact, owner, missing evidence, and exact unblock condition. Per-check states: passed, failed, blocked, not_tested.

## Mandatory intake
Read AGENTS.md, docs/PWA_PRODUCT_ARCHITECTURE.md, docs/BACKEND_API_CONTRACT.md, docs/BACKEND_SECURITY_MODEL.md, docs/TENANT_WORKSPACE_AND_HISTORY.md, and docs/NEON_FUNCTION_DEPLOYMENT.md. Inspect migrations, grants, RLS, routes, service-worker caches, browser storage, logs, exports, jobs, integrations, and provider backup settings. Separate source committed, migration tested, migration applied, provider configured, deployment live, and real deletion/restore verified. Use installed code-work, code-verification, QA, security/privacy, and Neon/Postgres skills as procedures.

## Data inventory
Maintain one register row per class: purpose and trigger; data subjects and tenant owner; exact fields and sensitivity/linkability; system of record; stores, replicas, caches, logs, exports, processors and backups; access roles; consent/purpose decision; retention trigger/duration; deletion mechanism/dependencies; backup expiry/restore treatment; evidence owner and review date.

Inventory at least authentication identities/sessions, tenants/memberships, consultations, service cases/client references, consent events, audit events, formula request envelopes/outcomes, learning contributions/receipts, telemetry/support data, notification payloads, payment references, and integration credentials/webhook receipts. If a class is not implemented, mark NOT IMPLEMENTED.

## Colorist source constraints
Repository documentation describes operational salon data in app, learning contributions in a separate schema without tenant/client/employee identifiers, append-only consent/audit histories, and a separately gated retention-deletion API. Migrations 0009/0010 address ingestion/deletion lock ordering. The PWA must not cache client profiles, notes, photos, formulas, authentication responses, or outcome data. No complete approved production retention schedule or verified live backup-erasure workflow is established by these documents. Reconcile all facts against the exact current SHA and live environment.

## Lifecycle controls
- **Collection:** collect only fields needed for an approved purpose; use allow-lists, typed validation, size limits, and minimization. Pseudonymous references remain linkable, not anonymous.
- **Storage/access:** use server-side authorization, forced tenant RLS, least-privilege runtime roles, transaction-local context, and non-cacheable private responses. Never move private data to browser storage, analytics, or logs as a workaround.
- **Retention:** define start event, duration, exceptions/legal holds, owner, and expiry action only after jurisdiction-specific approval. No arbitrary TTL.
- **Export/deletion:** authenticate and authorize the requester; scope to tenant and subject; enumerate all systems; export minimally; make deletion idempotent and concurrency-safe; verify every result. Retain only explicitly approved minimal tombstone/receipt metadata.
- **Backups/restore:** document provider backup/PITR windows, snapshots, replicas, export copies, and deletion semantics from current official documentation. A restored backup can reintroduce deleted records; define and test post-restore reconciliation. Unknown backup expiry or re-delete behavior blocks erasure claims.

## Required verification
1. Trace every sensitive field to all stores, caches, logs, exports, and providers.
2. Test tenant isolation for reads, counts, search, export, and deletion.
3. Test approved retention boundaries, timezone handling, legal holds, and expiry.
4. Test parent/dependent deletion, idempotent and conflicting retries, and concurrent ingestion/deletion.
5. Restore a synthetic backup and replay deletion reconciliation; verify absence from every restored surface.
6. Inspect Cache Storage, IndexedDB, local/session storage, service-worker assets, network caches, logs, and traces.
7. Verify backup behavior with the actual provider account/plan, not a mock.

## Sources
Repository: AGENTS.md; docs/BACKEND_SECURITY_MODEL.md; docs/BACKEND_API_CONTRACT.md; docs/TENANT_WORKSPACE_AND_HISTORY.md; docs/PWA_PRODUCT_ARCHITECTURE.md; docs/NEON_FUNCTION_DEPLOYMENT.md.
Official: NIST Privacy Framework (https://www.nist.gov/privacy-framework); GDPR text, applicability only after legal review (https://eur-lex.europa.eu/eli/reg/2016/679/oj); PostgreSQL Row Security (https://www.postgresql.org/docs/current/ddl-rowsecurity.html); Neon backup/restore (https://neon.com/docs/introduction/backup-restore); OWASP ASVS (https://owasp.org/www-project-application-security-verification-standard/).

## Stop and handoff
Unknown retention duration, deletion scope, backup expiry, restore reconciliation, jurisdiction, legal hold, or provider behavior blocks the affected path. Do not enable real salon/client data, change live retention, apply migrations, or perform production deletion without explicit approval for that action. Report inventory, policy authorities, exact SHA/environment, deletion and restore evidence, unverified copies, and residual risks. Green CI does not prove live backup deletion or legal compliance.
