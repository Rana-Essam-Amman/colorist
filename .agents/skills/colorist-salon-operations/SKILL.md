---
name: colorist-salon-operations
description: Govern salon staff, roles, schedules, appointments, service catalog, and daily workspace operations with tenant isolation and least privilege.
---

# Colorist Salon Operations

**Skill status:** REVIEW_REQUIRED

## Mission
Support daily salon work—staff membership, responsibility, schedules, appointments, and services—without exposing one salon's operations to another or allowing staff to access work outside their authority. This is an engineering contract, not a finished HR, payroll, booking, or POS product. Do not invent role permissions, employment rules, hours, cancellation fees, or service definitions.

## Evidence-or-UNKNOWN / BLOCKED
Every role, action, field, scheduling rule, and workflow needs approved policy and reproducible tests. If the current schema/API does not implement it, mark NOT IMPLEMENTED. If policy/evidence is missing, mark UNKNOWN/BLOCKED. Never infer authority from a menu item or job title.

## Mandatory intake
Read AGENTS.md, docs/BACKEND_SECURITY_MODEL.md, docs/BACKEND_API_CONTRACT.md, docs/TENANT_WORKSPACE_AND_HISTORY.md, and actual membership, role, consultation, service code, migrations, and tests. Use installed code-work, code-verification, QA, security, and Neon/Postgres skills. Record exact SHA and distinguish source from live deployment.

## Tenant-owned operations
Every staff membership, schedule, appointment, service, work order, and report must have explicit tenant ownership and server-enforced scope. No global list may reveal another salon's staff, appointment volume, clients, or revenue. Apply forced RLS and transaction-local tenant context to persisted tenant tables; jobs and exports must independently resolve trusted tenant context.

Do not create a second source of truth for users/memberships. Current architecture uses verified identity and active tenant membership; tenant creation and initial owner membership are operator-controlled. Reconcile schema before designing invitations, removal, or provisioning.

## Role/action matrix
Build the matrix from actual role enums, database constraints/functions, grants, API checks, and approved policy. Do not assume owner/admin/colorist/viewer labels imply specific permissions. For each operation define who may view/create/assign/change/cancel/export/delete, whether scope is own/assigned/all tenant work, approval requirements, and effects of downgrade/revocation/departure. Enforce in API/database; UI hiding is supplementary. Test allowed and denied cases per role/action.

## Scheduling
Obtain explicit decisions for timezone source, opening hours, staff availability, service duration, buffers, overlap rules, cancellation/reschedule, recurrence, daylight-saving behavior, and concurrent booking semantics. Missing policy is UNKNOWN/BLOCKED; do not import generic booking defaults. Use server-side time validation and transactional/database constraints to prevent prohibited double bookings. Use idempotency for retryable mutations. Do not put client-sensitive details in calendar titles or notifications.

## Service catalog
Service names, descriptions, durations, prices, eligibility, and product compatibility must come from an approved salon-owned catalog or manufacturer evidence as appropriate. Do not infer chemical services or formula parameters from generic labels. Versioning and tenant-specific overrides require explicit ownership and audit design.

## Required verification
- Two-tenant isolation for staff, schedules, appointments, catalog, counts, search, exports, reports.
- Role/action matrix positive and negative tests at API and DB levels.
- Membership revoke and role downgrade invalidate subsequent actions.
- Concurrent booking tests for overlaps where policy forbids them.
- Timezone, DST, midnight, and duration boundary tests.
- Idempotent create/reschedule/cancel and conflicting retry tests.
- Reassignment/cancellation audit integrity.
- Assigned-work restrictions and tenant switch/cache safety.
- Notification payloads contain no client identifiers or sensitive service details.
- Retention/deletion covers new operational records.
Use synthetic salons, staff, and appointments only.

## Sources
Repository: AGENTS.md; docs/BACKEND_SECURITY_MODEL.md; docs/BACKEND_API_CONTRACT.md; docs/TENANT_WORKSPACE_AND_HISTORY.md.
Official: PostgreSQL RLS (https://www.postgresql.org/docs/current/ddl-rowsecurity.html); OWASP ASVS (https://owasp.org/www-project-application-security-verification-standard/); WCAG 2.2 (https://www.w3.org/TR/WCAG22/); IANA Time Zone Database (https://www.iana.org/time-zones).

## Stop and handoff
No new role, schedule rule, appointment mutation, or staff field ships without approved policy, server enforcement, and negative tests. Do not enable production operations or real salon data from a documentation PR.
