---
name: colorist-tenant-workspace
description: Govern salon tenant boundaries, membership authorization, workspace switching, tenant-scoped search/counts/exports, and database isolation.
---

# Colorist Tenant Workspace

**Skill status:** REVIEW_REQUIRED

## Mission
Each salon workspace is an independent security boundary. A user may access only tenants for which the server verifies active membership and role. Isolation applies to direct reads, details, search, pagination, counts, dashboards, exports, background jobs, caches, notifications, logs, and integrations—not just the primary list screen.

The UI's selected tenant is presentation state, never an authorization grant. Tenant IDs in URLs, bodies, query parameters, cursors, or browser storage do not prove membership.

## Evidence-or-UNKNOWN / BLOCKED
Every boundary claim requires current source/policy and a direct negative test at the actual boundary. Missing RLS, grants, API identity, count/search/export behavior, or live evidence is UNKNOWN/BLOCKED. UI filtering, mocks, and green builds do not prove isolation.

## Mandatory intake
Read AGENTS.md, docs/BACKEND_SECURITY_MODEL.md, docs/BACKEND_API_CONTRACT.md, docs/TENANT_WORKSPACE_AND_HISTORY.md, and docs/NEON_FUNCTION_DEPLOYMENT.md. Inspect current migrations, membership resolver, transaction wrapper, roles/grants, RLS, SQL queries, API routes, frontend tenant context, caches, and tests at the exact base SHA. Use installed code-work, code-verification, QA, security, and Neon/Postgres skills. Preserve the selected Neon architecture; do not assume Supabase is deployed.

## Authorization invariant
- Verify identity cryptographically before database authorization.
- Resolve active memberships from server-owned membership records.
- Derive tenant and role from verified identity plus active membership; never trust browser-supplied subject, role, consent, or tenant authority.
- Set subject and tenant context transaction-locally after membership verification.
- Use forced PostgreSQL RLS on tenant tables and a non-superuser runtime role with NOBYPASSRLS.
- Never run API queries as privileged owner/BYPASSRLS.
- Use one short transaction per request; never leave tenant context in pooled session state.
- Keep tenant creation/bootstrap operator-controlled unless separately approved.

Repository sources document a resolver role, API runtime role, transaction-local set_config, forced RLS, and restricted grants. Verify current migrations and runtime; this skill is not evidence that the live database is configured correctly.

## Every query surface is a tenant surface
Enumerate primary reads/details; list/search/autocomplete; counts/totals/statistics/existence checks; cursors/pagination/joins; exports/reports/downloads; jobs/event consumers; caches/service workers; notifications/logs/traces; integrations/webhooks. Apply tenant scope in the database transaction before filtering, aggregation, pagination, or serialization. Counts and suggestions can leak information even without row contents.

Cursors are ordering aids, never authorization credentials. Re-authorize every request and bind cursors to the intended tenant/query.

## Workspace switching
Offer only memberships from verified /v1/me. Switching must clear tenant-specific state and drafts, cancel/ignore prior in-flight requests, invalidate query caches and derived results, prevent stale responses from rendering, and obtain fresh server authorization. Do not persist private records or tenant authority in browser storage. UI remounting is defense in depth, not the security boundary. Never fall back to local/sample data on API failure.

## Roles
Build the role/action matrix from actual database constraints, API checks, grants, and approved policy. Do not infer privileges from navigation visibility or role labels. Test allowed and denied actions at API and database levels.

## Required verification
Use at least two synthetic tenants and separate users:
- object-ID substitution, cross-tenant list/search/autocomplete/count/aggregate/export/history;
- consistent non-disclosing errors and no existence leaks through pagination or suggestions;
- pooled-connection test proves tenant context cannot bleed between requests;
- membership revocation and role downgrade block subsequent access;
- tenant switch during an in-flight request cannot display old data;
- cache keys are tenant-safe or private data is not cached;
- background jobs and callbacks re-derive trusted tenant authority;
- owner credentials absent from API runtime and browser artifacts.

Run disposable PostgreSQL/RLS integration tests. Mocks do not replace database authorization tests. Production claims require deployed function, live migration ledger, runtime role, and valid-token checks.

## Sources
Repository: AGENTS.md; docs/BACKEND_SECURITY_MODEL.md; docs/BACKEND_API_CONTRACT.md; docs/TENANT_WORKSPACE_AND_HISTORY.md.
Official: PostgreSQL RLS (https://www.postgresql.org/docs/current/ddl-rowsecurity.html); OWASP API Security Top 10 (https://owasp.org/API-Security/editions/2023/en/0x11-t10/); OWASP ASVS (https://owasp.org/www-project-application-security-verification-standard/); Neon docs (https://neon.com/docs).

## Stop and handoff
Any unscoped query, owner-role runtime use, missing forced RLS, session-level context, or untested count/search/export is a blocker. Report exact SHA, SQL/API boundary, synthetic fixture, commands, and results.
