---
name: colorist-qa-release
description: Govern independent, evidence-based quality assurance and pre-release acceptance for Colorist web/PWA, API, database, security, accessibility, visual quality, and release operations. Use before accepting a release candidate or authorizing any publication.
---

# Colorist QA & Release Quality Gate

**Skill status:** REVIEW_REQUIRED

## 1. Mission and authority

Provide one repeatable, independent quality gate from approved scope through release-candidate verification. Establish whether the exact candidate behaves correctly, preserves privacy and tenant boundaries, meets the approved 2027 Colorist experience, and can be operated and recovered safely.

This skill defines verification and release governance. It does not implement product features, change production code during independent QA, apply live migrations, change provider settings, publish artifacts, deploy, enable feature gates, or approve a release on behalf of the Product Owner.

**No release, deployment, store submission, production migration, production data enablement, feature activation, or public publication may occur without the Product Owner's explicit approval for that exact action and candidate.** A merged PR, green CI, successful build, prior approval, or this skill is not release authorization.

## 2. Non-negotiable decision rules

### 2.1 Evidence-or-UNKNOWN

Every material acceptance decision requires both:

1. **Authority:** an approved requirement/acceptance criterion, current repository policy, applicable official standard, or current official platform/provider documentation.
2. **Verification:** direct, reproducible evidence at the boundary relevant to the claim.

If either side is missing, stale, contradictory, inaccessible, or not applicable to the exact version/environment, record **UNKNOWN** and **BLOCKED**. State the missing evidence, impact, owner, and exact unblock condition. Do not fill gaps with convention, assumptions, AI output, a skill, a screenshot alone, or a verbal claim.

A source establishes what should be true; a test establishes what was observed. Neither substitutes for the other.

### 2.2 Evidence states

Use only these per-test result states:

- `passed`: executed against the stated target/environment with direct evidence of the expected result.
- `failed`: executed/observed and a reproducible mismatch or defect exists.
- `blocked`: a required prerequisite/environment/authority is unavailable; include impact, owner, and unblock condition.
- `not_tested`: not executed; explain why and what evidence is required.

For aggregate review axes use: **Pass**, **Partial**, **Fail**, or **Inconclusive**. Never average away a material security, privacy, safety, data-integrity, or user-journey failure.

### 2.3 Independence and scope

- Verify approved requirements independently. Developer summaries and generated reports are context, not execution evidence.
- During the first independent QA pass, do not edit product code or tests to make a failure disappear. Record and route defects to the responsible engineering role.
- A fix requires a new candidate SHA and an independent retest. Do not reuse stale evidence from the prior candidate.
- Do not invent requirement IDs, acceptance-criterion IDs, coverage percentages, test results, scan findings, or approvals.
- Do not expand scope silently. Record adjacent risks separately.
- Keep synthetic test data separate from real salon/client data. No real customer records, photographs, consultation notes, or secrets in QA fixtures, screenshots, logs, or CI artifacts.

## 3. Colorist-specific governing constraints

Read current versions at the exact base/head SHA before every release review:

- `AGENTS.md`
- `docs/PWA_PRODUCT_ARCHITECTURE.md`
- `docs/BACKEND_API_CONTRACT.md`
- `docs/BACKEND_SECURITY_MODEL.md`
- `docs/TENANT_WORKSPACE_AND_HISTORY.md`
- `docs/NEON_FUNCTION_DEPLOYMENT.md` when deployment/operations are in scope
- Relevant source, migrations, tests, package manifests/lockfiles, CI workflows, release notes, and operational runbooks.

Preserve these invariants:

- First approved client direction is an installable responsive PWA; do not assume or introduce a native iOS/Android implementation unless the current approved ADR and Product Owner decision explicitly authorize it. ADR-001's status must be read from the current architecture decision record; if unresolved, native work is UNKNOWN/BLOCKED.
- Browser code is untrusted. Tenant identity, roles, membership, consent, quality approval, catalog applicability, and privileged actions must be resolved/enforced server-side.
- PostgreSQL RLS, runtime-role grants, transaction-local tenant/user context, and API authorization are independent security layers. UI hiding is not authorization.
- Client profiles, consultation notes, photos, formula records, authentication responses, and outcome data must not enter service-worker caches or unapproved browser persistence.
- Manufacturer-backed technical rules are authoritative. Statistical learning must not invent or alter formulas, ratios, doses, developer strengths, timing, lift claims, compatibility, or safety rules.
- Formula generation, chemical execution, AI prediction, manufacturer-rule mutation, and learning capabilities remain disabled unless their separate evidence and approval gates are satisfied.
- Source merge does not prove a live migration was applied, a Neon Function was deployed, a provider was configured, or production data is enabled.
- No production salon/customer data until identity, tenant isolation, consent, retention/deletion, and release gates are approved and tested.

If current repository evidence differs from this list, stop and reconcile the authoritative current decision; do not rely on this skill's historical description.

## 4. Intake and candidate identity

Before testing:

1. Identify the exact release scope, deliberate exclusions, user journeys, supported browsers/devices, API changes, migrations, feature flags, dependencies, and operational changes.
2. Identify the release candidate by repository, base SHA, exact head SHA, branch/tag, build configuration, environment, and artifact identity.
3. Confirm the working tree/PR diff contains only the authorized changes. Inspect all changed files and relevant callers/consumers; check generated files, lockfiles, migrations, manifests, workflows, permissions, and configuration.
4. Read the applicable requirement and acceptance criteria. Build traceability before execution. If approved requirement IDs are unavailable, record a traceability blocker; do not invent IDs.
5. Identify test accounts, synthetic fixtures, required services, database isolation, secrets, device/browser availability, and test environment readiness.
6. Confirm that no test can reach production data or mutate live services unless the task has separate explicit authorization and a documented safe procedure.
7. Record source URLs, document/version identifiers, access date, tool versions, environment, and evidence locations.

A candidate without a unique exact SHA/artifact identity is **BLOCKED**.

## 5. Requirement-to-evidence traceability

Create a matrix with one row per approved requirement and material risk:

| Requirement / risk | Observable behavior | Test case(s) | Authority/source | Target SHA/environment | Result | Evidence | Gap / owner |
|---|---|---|---|---|---|---|---|

For every in-scope acceptance criterion, include a positive test and applicable negative, boundary, permission, API, web, mobile/PWA, accessibility, regression, and recovery cases.

Do not infer coverage from test count or line coverage. Map critical behavior and failure modes to actual tests. Record every planned case, including blocked and not-tested cases.

Recommended QC records (use the repository's existing templates/naming if they exist):

- `test-plan.md`
- `test-cases.md`
- `execution-results.md`
- `requirement-coverage.md`
- `defects.md`
- `qc-recommendation.md`

Do not create these files in the application repository unless the task explicitly asks for persistent QA artifacts. This skill itself does not require adding them to every feature PR.

## 6. Test strategy and execution order

Discover commands from current repository scripts, CI workflows, and project documentation. Never invent commands or run a command simply because it appears in an old skill. At the inspected repository baseline, root scripts include:

- `npm test` — Vitest.
- `npm run typecheck` — TypeScript check.
- `npm run build` — TypeScript check and Vite production build.
- `npm run api:build` — API build script.
- `npm run test:e2e` — Playwright.

These are discovery hints, not proof that the current branch still has the same scripts. Re-read `package.json`, lockfile, and CI before execution. Use the repository's pinned package manager/runtime and lockfile; do not install or upgrade dependencies during a review-only pass.

Use proportionate layers:

### 6.1 Static and repository checks

- Inspect the full diff and affected dependency graph/callers.
- Run formatting/lint only if the repository defines it; do not claim a lint pass when no lint command exists.
- Run typecheck, unit tests, API build, and production build as applicable.
- Inspect dependency changes, lockfile integrity, licenses/policies where required, deprecated APIs, and known vulnerabilities using approved tooling.
- Review configuration, environment variable names, build-time exposure, source maps, debug flags, test/demo data, and production bundle contents.
- Check for committed secrets and unsafe logging. A clean secret scanner does not prove credentials were never exposed elsewhere.

### 6.2 Unit and domain tests

- Cover valid inputs, invalid inputs, boundary values, null/missing values, state transitions, deterministic calculations, and failure handling.
- Use an oracle independent from the implementation: approved requirements, manufacturer source, invariant, contract, or independently calculated expected result.
- Avoid tautological assertions, duplicated production algorithms in tests, excessive mocks, tests coupled to private implementation details, and snapshots without reviewed meaning.
- Test idempotency, retries, ordering, concurrency, and cleanup where the domain requires them.
- Use deterministic clocks/randomness/network fixtures where supported. Isolate tests and ensure reliable cleanup.

### 6.3 API and database integration

- Exercise real route composition and disposable PostgreSQL for database-backed behavior. Keep mocked unit evidence distinct from integration/live-provider evidence.
- Validate request schemas, response contracts, status/error behavior, pagination, idempotency, replay, timeout, and malformed input.
- Test authentication and authorization at the actual API boundary, not only helper functions.
- Test at least two synthetic tenants and principals with single-tenant, multi-tenant, revoked, suspended, and no-membership states where applicable.
- Verify that cross-tenant read/write/list/count/search/export/file paths are denied, forged tenant/role/actor fields are ignored or rejected, and missing identity/context fails closed.
- Inspect RLS enabled/forced state, policies, grants, role attributes, function execution rights, search_path, and transaction-local context when DB changes or protected paths are in scope.
- Test connection-pool reuse and ensure tenant/user context cannot bleed between requests.
- Test migration from the supported baseline, fresh database setup, partial failure, rerun/idempotency, and recovery/rollback strategy where applicable.
- Never point disposable integration tests at production or a developer's real salon data.

A database integration pass does not prove live migration application. A provider mock does not prove real provider configuration or deliverability. Record each separately.

### 6.4 Browser, PWA, and end-to-end

- Test real user-visible workflows through accessible roles/names and public behavior rather than internal CSS classes or component names.
- Cover fresh session, expired session, logout, reload, navigation, browser back/forward, direct deep links, empty/loading/error/blocked states, network interruption/recovery, and retry behavior.
- Verify service-worker install/update behavior and ensure only approved non-sensitive shell assets are cached.
- Confirm private API responses and sensitive records are not persisted to service-worker caches, local/session storage, IndexedDB, URLs, analytics, console logs, or screenshots.
- Test current supported Chromium/Firefox/WebKit/browser matrix only where declared and available. Distinguish browser automation from real-device evidence.
- Capture Playwright traces, screenshots, and reports for failures with sensitive data redacted. Do not retain authentication state or raw customer content in public artifacts.
- Keep test cases isolated. A retry that passes does not erase the first failure; classify and investigate the cause.

### 6.5 Mobile and real-device

The current approved PWA direction does not automatically imply a native app. Test the actual supported mobile browsers and installed-PWA behavior. Physical device checks are required for claims involving real camera/media behavior, OS permissions, install/update lifecycle, device-specific layout, or platform integration.

Record device model, OS version, browser/version, viewport, PWA installation state, build SHA, steps, expected/actual result, and evidence. Emulator or responsive-design mode is not physical-device proof.

### 6.6 Accessibility

Use WCAG 2.2 as the baseline reference unless a stricter applicable policy is approved. Combine automated checks with manual review; an automated scan cannot prove full conformance.

Review keyboard-only navigation, focus visibility/order, semantic headings/landmarks, accessible names, form errors, contrast, zoom/text scaling, touch target size, reduced motion, screen-reader announcements, dialogs, tables, and status messages.

Test Arabic RTL and English LTR independently, including mixed-direction text, numerals, long labels, validation errors, font scaling, and responsive layouts. Record the browser/assistive technology combination and exact criteria tested. If the supported assistive technology or physical device is unavailable, mark the corresponding criterion BLOCKED or NOT_TESTED.

## 7. Security and privacy review

Select checks based on threat model, changed surface, and current official standards. Use OWASP ASVS 5.0.0 as a structured source for applicable web/API security verification; do not claim full ASVS compliance unless every required control and level has been explicitly scoped and evidenced.

Review as applicable:

- Authentication, session lifecycle, token signature/issuer/expiry, recovery, rate limiting, logout/revocation, CSRF/CORS, trusted origins.
- Object-level authorization, tenant isolation, IDOR/BOLA, role escalation, and privilege boundaries.
- Input validation, output encoding, SQL/command injection, path traversal, SSRF, unsafe redirects, file upload/download, MIME/content validation.
- Secrets, environment configuration, credential exposure, logging, telemetry, source maps, build artifacts.
- Dependency vulnerabilities, malicious/transitive packages, lockfile changes, provenance, and license policy.
- Security headers, TLS assumptions, cache controls, service-worker scope, CSP, and browser storage.
- Data minimization, consent, retention/deletion, backups, exports, analytics, third-party SDKs, and incident logging.
- Database RLS/grants/functions, transaction boundaries, migration safety, and privileged operational paths.
- Abuse controls, availability limits, resource exhaustion, and sensitive error leakage.

Use approved scanners (SAST, dependency, secret, container/infrastructure, DAST) when configured and authorized. Record tool/version, exact target SHA, scan scope, ruleset/database timestamp where available, result, exclusions, and triage. If a scanner is unavailable, disabled, or not authorized, record **NOT RUN / BLOCKED**. Do not imply zero vulnerabilities.

For every finding, record severity, confidence, affected path/behavior, evidence/reproduction, impact, owner, and retest requirement. Do not suppress or downgrade a finding solely to obtain a green gate.

## 8. 2027 Colorist visual and interaction acceptance

The product must look like a considered, premium professional beauty workspace—not a generic AI-generated app, generic SaaS admin template, student project, or developer console.

This is an acceptance gate, not permission to redesign the brand or copy another company's protected assets.

### 8.1 Visual principles

- Editorial luxury beauty direction: restrained, tactile, calm, confident, precise, and highly legible.
- Use the approved Colorist design tokens, palette, typography, spacing, iconography, and authentic rights-cleared imagery. If the authoritative design system or asset provenance is missing, mark the relevant visual decision UNKNOWN/BLOCKED.
- Arabic RTL and English LTR are first-class layouts, not a mirrored afterthought.
- Prioritize fast salon workflows on phones while standing and often using one hand. Critical actions, context, and warnings must be immediately understandable.
- Avoid generic AI visual tropes: purple/blue gradient washes, neon glow, glassmorphism, gratuitous blur, floating AI chat bubbles, synthetic-looking faces, fabricated product/salon imagery, and decorative generative sparkles.
- Avoid generic dashboard grids, repetitive rounded cards, fake KPI tiles, placeholder charts, fake reviews, fabricated metrics, and empty decoration.
- Do not create synthetic client, stylist, product, salon, or before/after imagery and present it as authentic. Every real asset needs rights/provenance approval.
- Motion must be purposeful, subtle, interruptible, and must not slow or obscure salon tasks.
- Every state—loading, empty, error, offline, denied, blocked, success, and destructive confirmation—must be deliberate, accessible, and truthful.

### 8.2 Required visual review

For each release candidate:

1. Capture the exact candidate build on representative supported phone and tablet viewports; use physical-device screenshots when device behavior or final release presentation is being claimed.
2. Review the same key journeys in Arabic RTL and English LTR.
3. Review typography, Arabic shaping, mixed-direction content, spacing, hierarchy, density, image crop/provenance, icon consistency, focus/pressed/disabled states, keyboard behavior, and error states.
4. Run automated visual regression only against intentionally approved baselines. Review diffs semantically; do not blindly accept snapshot updates.
5. Perform manual comparison against the approved design system and representative staff tasks.
6. Record reviewer, exact build SHA, browser/device, viewport, screenshot references, defects, and explicit acceptance.

If the UI looks AI-generated, template-driven, fabricated, inconsistent, inaccessible, or slows a representative salon task, mark visual acceptance **BLOCKED**. A screenshot alone cannot prove interaction quality, accessibility, or physical-device behavior.

## 9. Performance, reliability, and recovery

Set performance and availability budgets from approved requirements and representative usage. If budgets do not exist, record them as UNKNOWN rather than inventing arbitrary thresholds.

Where relevant, verify:

- Startup and route transition performance, bundle size, image loading, and responsiveness on representative low/mid-range devices.
- API latency/error rate, database query behavior, pagination limits, and resource ceilings under controlled load.
- Slow/offline network, provider/database outage, timeout, retry, duplicate submission, and partial failure.
- Idempotency and concurrency behavior for writes and background work.
- Observability: actionable errors, correlation identifiers, health/readiness semantics, alerts, and privacy-safe logs.
- Backup/restore and data recovery only in an isolated environment with a documented procedure.
- Rollback/roll-forward strategy for application, API, schema, and feature gates; verify compatibility rather than assuming rollback is safe.

Do not run load, chaos, restore, or destructive tests against production without a separate approved plan. A successful health endpoint does not prove user journeys, database authorization, or data correctness.

## 10. CI and artifact provenance

- Inspect the actual CI workflows and required branch protections. Do not assume a workflow exists or that every check is required.
- Run checks against the exact PR head SHA and record the full commit SHA with workflow run/check IDs, conclusion, timestamps, and artifacts.
- A PR check on an earlier SHA does not validate a later push. Re-run/review the latest head after every change.
- Distinguish check suites, commit statuses, workflow runs, skipped jobs, neutral conclusions, and required checks.
- Do not call CI green when checks are pending, absent, skipped unexpectedly, or attached to a different SHA.
- Build the candidate artifact from the reviewed commit using pinned toolchain/dependencies and a clean checkout where practical.
- Record artifact name, digest (e.g. SHA-256), build configuration, source SHA, toolchain, and test evidence. Confirm the artifact being tested is the artifact proposed for release.
- Keep signing/publishing credentials unavailable to untrusted pull-request code. Use least privilege and protected release environments.
- Separate validation, artifact creation, signing, upload, and production publication into independently controlled stages.
- Preserve test reports, scan results, traces, and provenance without leaking secrets or personal data.

Green CI means only that the observed configured checks passed for that SHA. It does not prove production configuration, live migration state, real-provider behavior, user acceptance, physical-device behavior, or release approval.

## 11. Defect handling and retest

For each defect:

- Assign severity and confidence based on impact, likelihood, reach, detectability, and recoverability.
- Record exact candidate SHA, environment, preconditions, steps, expected/actual result, logs/screenshots/traces, and privacy-safe reproduction data.
- Classify as implementation defect, test defect, environment limitation, flaky result, verified pre-existing failure, or unresolved. Do not call a failure pre-existing or flaky without evidence.
- Route to the responsible role; QA owns independent verification and retest, not product-code repair during the first pass.
- Require a new candidate SHA after a fix. Retest the original reproduction and relevant regression surface.
- Keep the defect open until direct retest evidence supports closure.

A retry that passes is not sufficient disposition for a previous failure. Explain the cause and preserve the original result.

## 12. Release decision and hard stop gates

Issue one of these recommendations:

- **READY WITH EVIDENCE** — every required gate passed with direct evidence; no unresolved release-blocking defect or approval gap.
- **CONDITIONALLY READY** — only explicitly accepted non-blocking conditions remain, each with owner, deadline, and written approval; never use this for missing security/privacy/tenant-isolation evidence.
- **NOT READY — BLOCKED** — any required check failed, is blocked/not tested, lacks traceability/evidence, has unresolved critical/high risk, or lacks required human approval.

Hard blockers include:

- Missing exact candidate SHA or artifact identity.
- Missing approved requirements/acceptance criteria for material scope.
- Failed required build, test, API, database, migration, security, privacy, accessibility, visual, or platform checks.
- Missing/uncertain tenant isolation, authorization, consent, or data-retention evidence.
- Production data or privileged feature enabled without its separate approval.
- Required device/browser/assistive-technology evidence unavailable.
- Critical/high defect or unresolved material security/privacy/data-integrity risk.
- Required migration/deployment/provider state UNKNOWN.
- Visual identity does not meet the 2027 Colorist gate.
- No explicit Product Owner release approval for the exact artifact and action.

### 12.1 Product Owner approval is a separate final gate

After QA recommendation, present the exact scope and candidate identity to the Product Owner. Request explicit approval for the specific operational action, for example:

- deploy this exact web/API build to the named environment;
- apply these exact migrations to the named database;
- enable this exact feature gate;
- upload this exact artifact to a named testing/store track;
- publish/roll out this exact release.

Approval must be explicit, current, and scoped. Silence, previous approval, merged PR, CI status, a general “continue,” or approval of a different artifact is not authorization.

If approval is absent or ambiguous, do not execute the action. Record **BLOCKED — awaiting explicit Product Owner approval**.

Even after approval, execute only the action approved, verify the resulting state, and report exact evidence. Never bundle a deployment, migration, provider change, and public release under one vague approval.

## 13. Required QA / release report

Report concise, auditable results:

1. Repository, branch, base SHA, exact head SHA, candidate artifact identity/digest.
2. Scope, exclusions, changed files, approved requirement/acceptance-criterion references.
3. Test matrix with command/action, environment, timestamp, result, evidence reference, and gaps.
4. Unit, integration, API, database, E2E, browser/PWA, mobile/device, accessibility, visual, performance, and recovery results as applicable.
5. Security/dependency/secret scan tools, versions, scope, findings, exclusions, and NOT RUN reasons.
6. CI workflows/checks and their exact SHA/conclusions; pending/absent/skipped checks remain visible.
7. Defects by severity/confidence and independent retest status.
8. Operational readiness: environment configuration, secrets, observability, backups, migration/deployment compatibility, rollback, incident owner.
9. Visual review evidence for 2027 identity, RTL/LTR, accessibility, and real-device coverage.
10. Explicit UNKNOWN/BLOCKED items, owners, and unblock conditions.
11. Final recommendation: READY WITH EVIDENCE, CONDITIONALLY READY, or NOT READY — BLOCKED.
12. Explicit Product Owner approval status and actions deliberately not performed.

Never state “everything works” without enumerating the tested scope and residual gaps.

## 14. Skills workflow and discovery record

Use the installed skills as complementary procedures:

- `sdlc-qc`: independent acceptance and requirement traceability; map approved REQ/AC to cases; keep mock, disposable DB, live provider, browser, and device evidence distinct; use passed/failed/blocked/not_tested; route defects and independently retest.
- `code-verification`: read-only first pass; inspect exact diff and callers; use independent oracles; test public behavior, negative cases, boundaries, and regressions; classify failures; do not repair findings during review.
- `pre-release-review`: verify release scope, validation, compatibility, migrations, configuration, operational readiness, observability, backups, rollback, and support impact; do not publish or deploy during review.
- `find-skills`: follow the official discovery sequence—inspect skills.sh leaderboard first, then run `npx skills find <query>`, then evaluate candidate install counts, source reputation, repository stars, and security posture before recommending or installing. Ranking alone is not trust evidence.

### Discovery performed while authoring this skill

- The installed catalog provided `sdlc-qc`, `code-verification`, and `pre-release-review`. No separately installed `find-skills` package was exposed in the catalog.
- The official `find-skills` source from `vercel-labs/skills` was read. It requires leaderboard-first discovery, CLI search, then candidate quality/source review.
- The skills.sh leaderboard/search was inspected. It surfaced QA candidates including `naodeng/awesome-qa-skills` (12.3K installs across its collection; individual release-testing workflow 115 installs), `petrkindlmann/qa-skills` security-testing (1.3K installs; repository 249 stars), and several Playwright-specific candidates. These are discovery signals, not proof of quality or suitability.
- The required CLI search for a focused QA/release skill was attempted with `npx --yes skills find "quality assurance release readiness testing security visual regression accessibility"` but timed out in this environment. No third-party QA skill was installed or represented as vetted.
- First-party Playwright documentation and official OWASP/W3C standards were used as primary technical authorities. Do not copy third-party skill commands or instructions into the project without source review and explicit need.

## 15. Primary sources

Re-check version-sensitive sources at each release. These references describe standards/tools; they do not prove Colorist implementation or compliance.

### Repository authorities

- Agent engineering contract: https://github.com/Rana-Essam-Amman/colorist/blob/main/AGENTS.md
- PWA product architecture: https://github.com/Rana-Essam-Amman/colorist/blob/main/docs/PWA_PRODUCT_ARCHITECTURE.md
- Backend API contract: https://github.com/Rana-Essam-Amman/colorist/blob/main/docs/BACKEND_API_CONTRACT.md
- Backend security model: https://github.com/Rana-Essam-Amman/colorist/blob/main/docs/BACKEND_SECURITY_MODEL.md
- Tenant workspace and history: https://github.com/Rana-Essam-Amman/colorist/blob/main/docs/TENANT_WORKSPACE_AND_HISTORY.md
- Neon Function deployment: https://github.com/Rana-Essam-Amman/colorist/blob/main/docs/NEON_FUNCTION_DEPLOYMENT.md

### QA, browser, accessibility, and security authorities

- Playwright best practices: https://playwright.dev/docs/best-practices
- Playwright CI: https://playwright.dev/docs/ci
- Playwright trace viewer: https://playwright.dev/docs/trace-viewer
- Vitest guide: https://vitest.dev/guide/
- OWASP Application Security Verification Standard (ASVS) 5.0.0: https://asvs.owasp.org/
- OWASP ASVS stable downloads: https://asvs.owasp.org/downloads/
- OWASP Top 10: https://owasp.org/www-project-top-ten/
- W3C Web Content Accessibility Guidelines (WCAG) 2.2: https://www.w3.org/TR/WCAG22/
- W3C Understanding WCAG: https://www.w3.org/WAI/WCAG22/Understanding/

### Skills discovery authorities

- skills.sh leaderboard: https://skills.sh/
- Skills CLI documentation: https://www.skills.sh/docs
- Official `find-skills` source: https://github.com/vercel-labs/skills/blob/main/skills/find-skills/SKILL.md

## 16. Acceptance checklist

- [ ] Exact repository/base/head SHA and release artifact identity are recorded.
- [ ] Scope, exclusions, approved requirements, and acceptance criteria are traceable.
- [ ] Current repository instructions, architecture, API, security, and release authorities are read.
- [ ] Unit, API, database, browser/E2E, and regression tests pass where applicable.
- [ ] Negative, boundary, permission, tenant-isolation, and failure-path tests are covered.
- [ ] Security, dependency, and secret scans are run or explicitly marked NOT RUN/BLOCKED.
- [ ] Accessibility checks include manual review and Arabic RTL / English LTR.
- [ ] 2027 Colorist visual review passes with exact-build screenshots and task walkthroughs.
- [ ] Physical-device/browser coverage is completed where the claim requires it.
- [ ] Migration, provider, environment, and deployment state is independently verified; no source-only inference.
- [ ] CI is green for the exact latest head SHA, with required checks present and no unexplained skips.
- [ ] Artifact provenance and digest are recorded; tested artifact equals release artifact.
- [ ] Defects are dispositioned and fixes independently retested on a new SHA.
- [ ] Monitoring, backup, rollback, and incident ownership are ready for the proposed operation.
- [ ] All material UNKNOWN/BLOCKED items have exact owners and unblock conditions.
- [ ] Product Owner explicitly approved the exact release artifact and operational action.
- [ ] No deployment, migration, feature activation, upload, or publication occurred without that approval.

A documentation skill or green CI run is not proof that Colorist is production-ready. Release readiness is a candidate-specific conclusion backed by current evidence, and release execution remains a separate human-authorized action.
