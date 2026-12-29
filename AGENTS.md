# Colorist — Agent Engineering Contract

## Product and safety invariants

Colorist is a professional hair-colorist workspace and a governed, multi-salon learning hub. Salon outcomes may become descriptive evidence only after server-side consent, tenant authorization, jurisdiction, catalog/schema applicability, and professional quality checks.

- Manufacturer-backed technical rules are authoritative. Statistical learning must never invent, rewrite, or override manufacturer rules.
- Do not invent Elgon formulas, corrector mappings or doses, developer strengths/quantities, ratios, lift claims, timing, or product compatibility.
- Formula generation, chemical execution, AI prediction, and manufacturer-rule mutation remain disabled unless a separately approved evidence and professional-validation phase explicitly enables them.
- Do not use real customer/salon data until identity, tenant isolation, consent, retention/deletion, and release gates are approved and tested.
- Never put names, contact details, photographs, photo URLs, raw consultation notes, or identifying text into learning contributions.
- Global learning is descriptive only, with minimum cohort and suppression controls. A threshold is not an anonymity guarantee.

## Engineering rules

- Work from the exact current `main` SHA and inspect the relevant code, tests, docs, and CI before changing anything.
- Make the smallest coherent change. Preserve established contracts and unrelated work.
- No `as any`, `@ts-ignore`, or `@ts-expect-error`.
- Respect project size limits: screens <=150 lines, components <=120, hooks <=100, helpers <=80, slices <=120, services <=150. Split by responsibility when a limit is exceeded; do not compress code to game the count.
- Validate external/API data at runtime. Keep tenant authorization server-side and PostgreSQL RLS authoritative.
- Use parameterized SQL and transaction-local identity/tenant context. Never use the Neon owner connection in the API runtime.
- Writes must be idempotent where retries are possible. Reads of private records must be tenant-scoped and non-cacheable.
- Do not log tokens, cookies, connection strings, request bodies, raw notes, or customer identifiers.
- Do not introduce paid services, paid models, or usage-billed APIs without explicit approval.
- Never expose secrets in source, PRs, logs, screenshots, or chat.

## Required delivery workflow

1. Read the relevant architecture/security/API docs before touching those boundaries:
   - `docs/BACKEND_SECURITY_MODEL.md`
   - `docs/BACKEND_API_CONTRACT.md`
   - `docs/TENANT_WORKSPACE_AND_HISTORY.md`
   - `docs/NEON_FUNCTION_DEPLOYMENT.md` when deployment is in scope.
2. State the task contract: outcome, files/surfaces, invariants, failure modes, acceptance criteria, and evidence.
3. Reproduce or add a focused regression test before implementation when practical.
4. Implement one vertical slice at a time; run focused tests, then full proportionate checks.
5. Inspect the final diff and map every acceptance criterion to fresh evidence.
6. Report exact SHA, CI run/check state, test commands/results, residual risks, and anything not verified.

Repository commands:
- `npm test`
- `npm run typecheck`
- `npm run build`
- `npm run api:build`

Use the PostgreSQL migration/integration checks defined by GitHub Actions for database and RLS changes. A unit-test pass does not replace database authorization tests.

## Parallel-agent policy

The coordinator owns the integrated result and is the only agent allowed to reconcile or approve the final diff.

Permitted independent roles:
- Backend: API contracts, SQL migrations, transaction boundaries, RLS, idempotency.
- Frontend: React state, RTL accessibility, loading/error/empty states, API-client integration.
- QA: independent acceptance matrix, regression tests, negative cases, CI evidence.
- Security: threat modeling, tenant isolation, consent, privacy, secrets, and operational gates.

Rules:
- Delegate only bounded tasks with explicit files, read/write scope, acceptance criteria, and required evidence.
- Prefer read-only reviews in parallel. Parallel writers must use isolated branches/worktrees and own disjoint files.
- Never allow two agents to edit the same file, schema, lockfile, generated artifact, or shared contract concurrently.
- Serialize ordered migrations, live database operations, deployments, and changes sharing external state.
- Agents must return findings and evidence, not just claims of completion.
- The coordinator independently inspects all agent output, resolves conflicts, reviews the integrated diff, and runs fresh checks.
- No agent may merge a PR, deploy, apply a live migration, change secrets, create real tenants/users, or enable storage/learning gates without explicit human approval.

## GitHub and release authority

- Work on a feature branch; do not push directly to `main`.
- Create a PR with scope, security notes, tests, and known limitations.
- The human owner merges PRs. Agents must not merge or enable auto-merge.
- A green PR check is required before merge. Verify merge SHA and post-merge CI afterward.
- Deployment, production-origin changes, Neon live migrations, policy activation, and data deletion are separate approval gates. A merged PR is not deployment approval.

## Honesty and evidence

Never claim an agent was spawned, a skill was loaded, a test ran, a migration was applied, a deployment succeeded, or CI is green unless the current session has direct evidence. Mark unavailable checks as `NOT VERIFIED` and explain why.
