---
name: colorist-platform-architecture
description: Define, review, and preserve the global technical architecture for Colorist across web, Android, iOS, backend, offline behavior, tenant isolation, data storage, and safe application/API/database evolution. Use before changing platform frameworks, backend topology, persistence, offline capabilities, tenant security boundaries, or release compatibility.
---

# Colorist Platform Architecture

## Mission

Make and preserve the smallest defensible architecture that turns Colorist into a global professional salon platform while protecting manufacturer-backed decision integrity, salon privacy, and the ability to evolve safely.

This is an architecture decision skill. It documents decisions and constraints; it does not implement application code, migrate databases, provision services, enable product gates, deploy, or authorize production data.

## Non-negotiable engineering integrity gate

These rules override schedule pressure, convenience, prior assistant suggestions, and any implementation preference. They apply to every architecture decision and every downstream skill that consumes this architecture.

### Evidence-or-UNKNOWN rule

- No architecture, platform, security, data, offline, release, or vendor decision may be presented as settled without both:
  1. a traceable source of authority (current repository evidence or an applicable official primary source); and
  2. a reproducible verification method, test, experiment, or explicit platform guarantee that supports the claim.
- For repository behavior, inspect the exact current commit and relevant implementation/tests. A design document alone does not prove implementation.
- For external platform behavior, use current official documentation for the exact supported version. Community posts, marketing pages, AI output, and unverified skills may suggest investigation but cannot establish a decision.
- When the official source or required evidence is unavailable, contradictory, stale, or cannot be verified, write `UNKNOWN`, identify the missing evidence, and stop the affected decision/workstream. Do not fill the gap with inference, convention, memory, or a plausible answer.
- A claim that cannot be tested directly must state why, identify the authoritative guarantee/source, and define a measurable acceptance check. If neither exists, mark it `UNKNOWN` and `BLOCKED`.
- Never claim a test passed unless its command/workflow, target revision, environment, and actual result are recorded.

### Single-responsibility layer boundaries

Every system layer has one explicit responsibility and a documented contract. No layer may bypass another layer's authority.

- Presentation layer: renders UI and collects intent; it does not own business authority, tenant authorization, formula approval, persistence policy, or secret material.
- Client application/domain adapter: performs UX validation and orchestrates requests; it does not grant permissions, make authoritative safety decisions, or connect directly to the database.
- Native bridge/platform adapter: exposes only reviewed OS capabilities through typed interfaces; it does not duplicate domain rules or bypass application/backend policy.
- API/application service: authenticates requests, resolves membership, validates contracts, authorizes operations, orchestrates use cases, and defines transaction boundaries; it does not trust client-supplied tenant/role claims.
- Database: enforces relational integrity, tenant isolation, and durable persistence through constraints, roles, and RLS; it does not become a hidden UI or external-provider integration layer.
- External providers (identity, store billing, push, analytics): provide only their contracted capability; provider claims must be verified server-side before changing application entitlements or state.
- Release/operations layer: builds, signs, distributes, observes, and rolls back approved artifacts; it does not alter business decisions or bypass store/platform controls.

For every cross-layer interaction, document caller, callee, contract/schema, identity/trust boundary, allowed data, failure modes, and tests. A direct database call from a client, authorization bypass, duplicated source of truth, hidden side channel, or undocumented cross-layer dependency is a hard failure.

### Fail-closed execution rule

- Any missing, failed, inconclusive, or contradictory required check means `BLOCKED`.
- Stop the affected operation. Do not retry with altered assumptions, silently fall back to weaker security, invent substitute values, or bypass a failing layer.
- Retries are allowed only when an explicit retry policy defines idempotency, bounds, and safe failure behavior. A retry is not a way to turn an unknown result into a pass.
- A blocked state must identify the failed check, evidence, impact, owner/action needed, and exact condition for unblocking.
- Security, tenant isolation, formula authority, payment entitlement, and data integrity fail closed. No offline or client-side fallback may weaken these guarantees.

## Mandatory 2027 luxury brand and interaction gate

The product must feel like a mature, globally credible professional beauty brand—not a generic AI-generated interface, student project, developer console, or generic SaaS dashboard. This is a product-quality acceptance gate, not permission to imitate another brand's protected assets.

### Visual direction

- Target a 2027-ready, editorial luxury beauty identity: restrained, calm, tactile, confident, and exceptionally legible.
- Use a deliberate brand palette grounded in the approved design system and real product photography. Avoid generic AI palettes: purple/blue combinations, cheap gradients, neon accents, glassmorphism, and decorative glow effects.
- Do not use empty/repetitive cards, generic admin dashboards, developer-style tables as the primary experience, fake KPI tiles, decorative charts, or repetitive rounded-card grids.
- Do not use generic AI stock imagery, fabricated salon/product photos, synthetic-looking faces, or unlicensed brand/product photography. Use authentic, rights-cleared imagery with documented provenance; if suitable imagery is unavailable, use restrained typography/layout rather than inventing it.
- Typography must be selected and tested for Arabic and English: readable Arabic shaping, appropriate weights, disciplined hierarchy, numerals, line length, and RTL/LTR behavior. Do not use arbitrary font pairings or tiny uppercase labels as decoration.
- Motion must be purposeful, subtle, accessible, and non-blocking. Avoid ornamental animation that slows salon work or hides state changes.
- Every screen must have deliberate hierarchy, meaningful content density, consistent spacing, and carefully designed empty/loading/error/offline/blocked states. No placeholder cards or fake data in production UI.

### Professional salon workflow

- Optimize for real staff working while standing, frequently using one hand, under time pressure. Primary actions must be reachable, touch targets generous, labels concise, and critical context visible without hunting through nested menus.
- Prioritize fast client/service workflows over dashboard vanity metrics. Do not sacrifice clarity, accessibility, or safety to achieve a fashionable appearance.
- Present approved plans, warnings, and blocked states with calm, precise, truthful language. Never hide a safety refusal, imply approval that did not occur, expose internal codes, or frighten clients with implementation jargon.
- Arabic-first RTL and English LTR must be designed as first-class layouts, not mirrored as an afterthought. Tablet and phone layouts must be intentionally composed, not merely stretched.
- Benchmark the visual and interaction quality against reputable beauty/salon products and official platform design guidance (including Dior Beauty, Sephora, and Fresha as visual/experience references only). Do not copy their trademarks, layouts, photography, or proprietary assets.
- "Looks premium" is not accepted as a subjective assertion alone. Require design review against a documented checklist, real-device screenshots, RTL/LTR review, accessibility checks, representative staff task tests, and explicit acceptance by the product owner.
- If any screen looks AI-generated, generic, template-driven, or visually inconsistent with the brand direction, mark that screen `BLOCKED`; revise and re-test before it can pass.

## Authority and evidence order

Before making or revising an architecture decision:

1. Read `AGENTS.md` and the exact current `main` SHA.
2. Read `COLORIST-SYSTEM.md` if it exists in that revision. If absent, record it as unavailable; never invent its contents.
3. Read the relevant current product and technical authorities:
   - `docs/PRODUCT_VISION.md`
   - `docs/PWA_PRODUCT_ARCHITECTURE.md`
   - `docs/BACKEND_SECURITY_MODEL.md`
   - `docs/BACKEND_API_CONTRACT.md`
   - `docs/TENANT_WORKSPACE_AND_HISTORY.md`
   - `docs/NEON_FUNCTION_DEPLOYMENT.md`
   - package manifests, lockfiles, CI workflows, migrations, and actual API/client source.
4. Prefer current official platform documentation and primary sources. Record source URLs, access date, relevant version, and what the source establishes.
5. Distinguish:
   - implemented in repository source;
   - merged but not deployed;
   - configured in a provider;
   - verified against a live environment;
   - proposed architecture;
   - approved product decision.
6. If repository evidence and an older planning document disagree, reconcile the exact current implementation and decision history before changing the architecture.
7. Do not treat user memory, prior assistant summaries, generated code comments, or third-party skill claims as architectural evidence.

## Current repository baseline

At the time this skill was authored, the inspected `main` commit is:

`b9f561fb4a21466b27a2993b0a3ebeb1feafde0c`

Observed repository facts:

- The web client is React + TypeScript + Vite.
- The repository already has an installable PWA using `vite-plugin-pwa`.
- The current web service worker precaches the application shell and non-sensitive build assets. The inspected `vite.config.ts` currently sets `registerType: "autoUpdate"`; this must be reviewed against the safe-update policy below before sensitive/persistent workflows are enabled. It must not cache client records, consultation notes, photos, formula records, authentication responses, or outcome data.
- The current package uses Neon Functions, Hono, `pg`, Neon Managed Auth / Better Auth, and PostgreSQL.
- The documented backend is a separate Hono API on a Node.js 24 Neon Function with Neon PostgreSQL 17.
- The API exposes versioned `/v1` routes and validates bearer tokens server-side.
- The backend security model uses PostgreSQL RLS and `FORCE ROW LEVEL SECURITY`, transaction-local tenant/user context, a non-owner runtime role, and server-resolved active memberships.
- The project has not yet established a production-ready live deployment for real salon records. Source merges do not prove migrations are applied, a Function is deployed, or feature gates are enabled.
- Formula generation and chemical execution remain disabled. The diagnosis preview is not permission to calculate or execute a formula.
- `COLORIST-SYSTEM.md` was not present on the inspected `main` revision. Do not claim to have read it.

The repository's approved PWA architecture document is the current starting point, not a reason to ignore the global Android/iOS requirement. Extend it in controlled steps.

## Architecture decision record

### ADR-001: Mobile platform

**Recommendation under evaluation: Capacitor is the leading candidate to package the existing React + TypeScript + Vite application for Android and iOS, while retaining the same responsive web/PWA client.**

**Decision status: BLOCKED — this is not an approved platform decision yet.** The repository evidence and official documentation establish feasibility and reuse advantages, but no Colorist Capacitor proof-of-concept, representative Android/iOS device benchmark, camera/notification validation, offline security test, or store-build verification has been executed. Under the non-negotiable evidence rule, do not implement or announce Capacitor as selected until those checks pass. If any required check cannot be run, record UNKNOWN and keep the platform decision blocked. In addition, the approved `docs/PWA_PRODUCT_ARCHITECTURE.md` explicitly states that the first client is a PWA, not a separate native Android/iOS application. A Capacitor package would supersede/extend that approved first-release boundary; therefore it also requires an explicit Product Owner decision after the proof-of-concept, not an architecture-skill author silently changing the product decision.

Do not start a React Native rewrite or two independent native applications while this comparison is blocked. Do not treat the absence of a prototype as proof that Capacitor wins.

This is a conditional, evidence-based decision for the current Colorist workflow: consultation forms, professional review, service records, history, account/workspace screens, and still-photo capture. It is not a claim that WebView rendering is faster than native UI or that Capacitor is suitable for every future computer-vision workload.

#### Options comparison

| Criterion | Capacitor | React Native | Separate native apps |
|---|---|---|---|
| Reuse of current React + Vite app | Highest: existing React DOM UI and Vite build can be hosted in native shells | Low for UI: React Native does not render existing DOM components; domain TypeScript and API contracts can be reused, but screens need rebuilding | Lowest: UI and most platform integration are implemented separately in Swift and Kotlin |
| UI performance | WebView-rendered UI; suitable only if measured salon flows meet agreed performance budgets | Native-backed views and native navigation; generally stronger for complex gesture-heavy or continuously animated interfaces | Highest ceiling and most direct control over each platform |
| Camera | Native Camera plugin for capture/gallery; custom Swift/Kotlin plugins remain possible | Native camera modules and ecosystem libraries; complex frame pipelines are possible | Full direct access to AVFoundation and CameraX |
| Offline | Web application shell plus explicit native/local-storage plugins; data safety must be designed separately | Strong options for local databases, background sync and native scheduling; still requires explicit conflict/security design | Full control over local database, encryption, and OS scheduling |
| Notifications | Official push and local-notification plugins; APNs/FCM setup and permission handling still required | Native notification modules and ecosystem libraries; APNs/FCM setup still required | Full native integration and platform-specific control |
| Development cost/time | Lowest migration cost because the current UI and build pipeline are retained; native projects and plugin maintenance still exist | Medium/high: rewrite UI and add native build/release expertise | Highest: two codebases, two UI implementations, two release/test tracks |
| Long-term maintenance | One shared web UI plus thin native shells; plugin compatibility must be controlled | One React Native UI codebase plus native modules and platform-specific maintenance | Highest duplicated product/UI maintenance, but maximum platform control |

#### Why Capacitor wins now

1. It is designed to be added to an existing modern JavaScript project and supports Vite-based web applications.
2. It preserves the largest existing investment: React DOM screens, TypeScript domain modules, routing/state conventions, validation, and the current PWA.
3. Official Capacitor plugins cover common camera, push-notification, local-notification, filesystem, and device integration needs. Missing functionality can be implemented with a reviewed Swift/Kotlin plugin.
4. The present product is primarily a structured professional workflow, not a real-time camera/video/AR product. The expected workload does not currently justify a full React Native or native rewrite.
5. It permits one shared product surface across browser, Android, and iOS while keeping the platform-specific integration behind adapters.

#### Required proof before approval

Run a time-boxed, reproducible comparison using the same representative Colorist workflows on:
- at least one supported low/mid-range Android device and one supported iPhone;
- the same build/profile, test data, network conditions, and acceptance thresholds;
- the current web/PWA baseline and a minimal Capacitor proof-of-concept; evaluate React Native/native only to the extent needed to answer a material unresolved requirement.

Required evidence:
1. Build/install/launch and lifecycle/resume behavior on both platforms.
2. Measured cold start, warm start, screen transition responsiveness, memory, and crash behavior against explicitly approved budgets.
3. Still-photo camera capture, permission denial/revocation, orientation, file handling, and upload retry behavior.
4. Push/local notification registration and delivery behavior in supported foreground/background/terminated states, with provider setup separately verified.
5. Offline shell, stale assets, reconnect, and sensitive-data non-caching checks; formula/safety actions must remain blocked without server verification.
6. Arabic RTL and English LTR rendering, keyboard/input behavior, touch targets, accessibility, and tablet layout.
7. Native signing/build artifacts and a non-production distribution smoke test for Android and iOS.

Record device models, OS versions, framework/plugin versions, commands, raw results, thresholds, failures, and screenshots/logs. Compare results against the same acceptance criteria. No pass may be inferred from documentation, simulator-only screenshots, or a successful web build. If the required devices, credentials, or test environment are unavailable, mark the missing criterion UNKNOWN and keep ADR-001 BLOCKED.

#### Explicit trade-offs and reconsideration triggers

- Capacitor UI is rendered in a WebView. Benchmark on representative low/mid-range Android devices and supported iPhones; do not assume performance.
- Camera still-photo capture is in scope. Real-time camera frame analysis, AR overlays, continuous video processing, Bluetooth hardware control, or demanding native GPU pipelines may justify a native module, a dedicated native screen, or reconsideration of React Native/native.
- React Native may become preferable if the product evolves into a highly interactive native-first application and measured WebView limitations cannot be solved within the current architecture.
- Native applications may become preferable if platform-specific requirements dominate and cannot be safely expressed through Capacitor plugins.
- Reconsider only with measured user-visible evidence, a written migration cost/risk analysis, and an approved ADR. Do not switch frameworks because of fashion or an isolated benchmark.

#### Implementation constraints

- Keep the existing web/PWA application working independently.
- Add native platform projects as packaging shells; do not fork the domain rules.
- Keep business/domain logic, API contracts, and validation independent from browser and native plugin APIs.
- Put native access behind typed adapters. UI components must not call plugin APIs throughout the codebase.
- Pin Capacitor and plugin versions. Upgrade the core and plugins as a tested compatibility set.
- Native permissions must be requested contextually and only when the user invokes the feature.
- No secret, privileged database credential, or server-only key may enter the native bundle.

### ADR-002: Global application topology

Use a three-part architecture:

```text
                  ┌───────────────────────────────┐
                  │ Shared Product / Domain Core  │
                  │ TypeScript contracts, rules   │
                  │ client validation, UI logic   │
                  └──────────────┬────────────────┘
                                 │
              ┌──────────────────┼──────────────────┐
              │                  │                  │
       ┌──────▼──────┐    ┌──────▼──────┐    ┌──────▼──────┐
       │ Web / PWA   │    │ Android     │    │ iOS         │
       │ React/Vite  │    │ Capacitor   │    │ Capacitor   │
       │ Browser     │    │ Native shell│    │ Native shell│
       └──────┬──────┘    └──────┬──────┘    └──────┬──────┘
              └──────────────────┼──────────────────┘
                                 │ HTTPS + Bearer token
                         ┌───────▼────────┐
                         │ Hono API       │
                         │ Neon Function  │
                         │ Auth + policy  │
                         │ validation     │
                         └───────┬────────┘
                                 │ restricted PostgreSQL role
                         ┌───────▼────────┐
                         │ Neon PostgreSQL│
                         │ tenant RLS     │
                         │ audit / data   │
                         └────────────────┘
```

#### Client responsibilities

- Render the user experience and collect user input.
- Perform fast, non-authoritative validation for usability.
- Hold the selected workspace/tenant as UI state only.
- Send authenticated HTTPS requests to the API.
- Handle loading, empty, offline, conflict, retry, and update-required states.
- Use platform adapters for camera, push/local notifications, secure device capabilities, and app lifecycle.
- Never decide whether a user is a tenant member, owner, administrator, or authorized reviewer.
- Never approve a formula or safety decision locally.

#### Backend responsibilities

- Verify identity tokens and issuer/signature/expiry.
- Resolve active salon memberships and roles from server-side records.
- Derive the effective tenant context; never trust a tenant ID or role from request JSON.
- Validate API schemas and business invariants.
- Enforce idempotency for retryable writes.
- Set transaction-local identity/tenant context before tenant-scoped database operations.
- Apply authorization and release gates on the server.
- Return explicit, typed decisions and errors with no sensitive internal details.
- Keep privileged credentials and owner connections server-side only.

#### Communication contract

- All clients call the same HTTPS API; no client connects directly to PostgreSQL.
- Keep the current versioned REST boundary under `/v1` unless an approved ADR changes it.
- Use JSON schemas/types shared or generated from a canonical API contract; validate responses at runtime as well as requests.
- Use bearer tokens from the configured identity provider. Tokens are not tenant authorization by themselves.
- Use `Cache-Control: no-store` for private records and authorization-sensitive responses.
- Writes that may be retried must carry stable idempotency keys and server-computed request fingerprints.
- Never treat a client timeout as proof that a write failed; resolve the result by idempotency key or a safe read.
- Keep API errors generic where details could expose account, tenant, policy, or evidence internals.

### ADR-003: Backend and database

**Decision: Retain Neon PostgreSQL 17 + Neon Managed Auth / Better Auth + Hono on a Node.js 24 Neon Function. Do not migrate to Supabase as part of this architecture skill.**

#### Why retain Neon

- This is already the repository's documented and implemented backend topology.
- Existing code, authentication verification, Hono routes, migrations, PostgreSQL roles, RLS policies, tenant context, and disposable-Postgres integration tests are built around Neon.
- Neon provides standard PostgreSQL and supports the existing RLS and transaction model.
- Moving to Supabase would not be a simple database URL replacement. It would require an explicit migration of identity/session contracts, auth verification, API/database integration, migration history, role/grant semantics, storage/realtime decisions, operational procedures, and test coverage.
- Supabase offers an integrated platform including PostgreSQL, Auth, Storage, Realtime, and Edge Functions. Those capabilities are valuable for a greenfield or a demonstrated missing requirement, but the current repository does not establish a need that outweighs migration risk.
- No database provider migration is authorized by this decision.

#### Database responsibilities and rules

- PostgreSQL is the source of truth for salon operational records, memberships, consent, audit events, catalog/version references, and server-approved decisions.
- Use ordered, version-controlled SQL migrations. Test them against disposable PostgreSQL matching the production major version before release.
- Keep schema, access grants, RLS policies, and role changes in reviewed migrations.
- Use a connection pool compatible with the Neon Function runtime; use the documented runtime connection strategy and keep transaction boundaries explicit.
- Never use the privileged owner connection in API request handling.
- The browser/native clients receive no database URL, owner credential, service secret, or database write capability.
- Do not introduce a second database, cache, object store, queue, or analytics vendor without a workload-specific ADR and cost/security review.
- Keep the database close to the API runtime region; global clients should use the API rather than connect directly to the database.

#### When to reconsider Supabase or another backend

Re-evaluate only if a documented requirement is unmet by the current Neon architecture—for example, a necessary managed capability, operational constraint, regional requirement, or total-cost issue. Compare the full migration cost and security model, not just feature checklists. Require a migration plan, data reconciliation, rollback strategy, tenant-isolation proof, and explicit approval.

### ADR-004: Salon tenant isolation

**Decision: Keep a shared PostgreSQL database/schema with explicit tenant ownership and database-enforced RLS, using the existing server-resolved membership model.**

Required invariants:

1. Every salon-owned operational row has an explicit tenant ownership path. Prefer a direct `tenant_id` where it materially simplifies and strengthens policy checks.
2. Relationships between tenant-owned rows must prevent cross-tenant references. Use composite tenant-aware foreign keys or equivalent database constraints where appropriate.
3. The user identity comes only from a cryptographically verified access token.
4. The API resolves active membership and role server-side before setting transaction-local context.
5. Every tenant-scoped request runs in a database transaction with transaction-local `app.user_subject` and `app.tenant_id` context. Never use session-level context on pooled connections.
6. Tenant tables use RLS and `FORCE ROW LEVEL SECURITY`. Runtime roles are non-owner and `NOBYPASSRLS`.
7. The privileged owner role is restricted to operator-controlled migrations/bootstrap and never used by the API or exposed to clients.
8. Read and write policies must independently enforce the correct tenant and role. UPDATE policies require both the appropriate `USING` and `WITH CHECK` conditions.
9. Tenant creation and initial owner membership remain operator-controlled until a separately reviewed provisioning workflow is implemented.
10. A tenant selector in the UI is a navigation choice, not an authorization grant.

#### Required isolation tests

- Tenant A cannot read, list, update, delete, or reference Tenant B records.
- Tenant A cannot create a child record linked to a Tenant B parent.
- A user with no active membership cannot access a tenant.
- Revoked membership is denied on the next authorized request.
- Switching tenant clears prior tenant data from in-memory UI state and in-flight requests cannot repopulate it.
- Pooled connections do not retain tenant/user context between transactions.
- Runtime roles cannot bypass RLS or access owner-only, learning-contribution, or restricted audit tables.
- Tests cover SELECT, INSERT, UPDATE, DELETE, views, functions, and storage policies where those surfaces exist.

Global learning, if separately approved in the future, remains a separate governed data domain. It must not expose salon operational rows or identifying client/staff data and must not modify manufacturer technical rules.

### ADR-005: Partial offline behavior

**Decision: Offline support is initially limited to the application shell and explicitly approved non-sensitive static assets. Private salon data and all authoritative formula/safety validation remain online-only.**

#### Allowed offline in the initial release

- Launch the installed PWA/native shell and render its cached versioned static assets.
- Display an offline status and explain which functions require a connection.
- Preserve non-sensitive interface preferences such as locale/theme where platform storage policy permits.
- Show a safe offline landing/status screen and navigation shell.
- Read only static public reference assets if a separate review explicitly classifies them as non-sensitive, versioned, and safe for local distribution. This is not permission to cache client-specific or diagnosis-specific evidence.

#### Prohibited offline in the initial release

- No client profile, pseudonymous client history, consultation notes, diagnosis records, photos, formula requests, actual product quantities, service outcomes, consent records, memberships, access tokens, or private API responses in service-worker caches.
- No silent persistence of sensitive drafts in browser storage, IndexedDB, local files, or native preferences.
- No creation, calculation, approval, validation, or execution of a hair-color formula when the authoritative server validation is unavailable.
- No offline bypass of `BLOCKED`, expired evidence, missing catalog context, missing reviewer authorization, or closed feature gates.
- No offline changes to permissions, memberships, consent, subscription entitlements, or billing state.
- No assumption that a cached result is current or authoritative.

#### Formula/safety fail-closed rule

If the network or required server evidence is unavailable, the client must not infer that a previous approval remains valid for a new diagnosis or formula. Disable the relevant action and show a calm, truthful message that online verification is required. A previously displayed record may not be reused as approval for a new operation.

Formula generation and chemical execution remain disabled unless separate manufacturer evidence, professional validation, implementation, and release gates are approved. This architecture decision does not enable them.

#### Future offline-data phase

If offline case capture becomes a verified business requirement, create a separate security and data-lifecycle ADR before implementation. It must specify:

- Native encrypted database and key management, platform keystore/keychain integration, backup exclusion, device compromise assumptions, retention, remote logout/revocation, and local deletion.
- Exact allowlisted fields and purposes; data minimization; consent and jurisdiction behavior.
- Versioned outbox records, idempotency keys, stable request fingerprints, retries with bounded exponential backoff, and explicit sync states.
- Conflict policy for concurrent staff/device changes; never use silent last-write-wins for safety-sensitive records.
- Re-authentication and membership/permission revalidation before upload.
- Server-side revalidation of all rules, evidence, catalog versions, permissions, and release gates at sync time.
- UI states: local-only, queued, syncing, synced, conflict, rejected, and expired.
- Tests for app termination, device restart, token expiry, revoked membership, tenant switching, duplicate requests, stale catalog/rules, failed upload, and clock skew.

Offline queued writes must never imply that the server accepted or approved the record. Android and iOS background execution is opportunistic and OS-controlled; the app must also sync safely when reopened in the foreground.

### ADR-006: Safe evolution and backwards compatibility

**Decision: Version API contracts explicitly, evolve database schemas using expand–migrate–contract, and treat store-distributed native binaries as independently versioned clients.**

#### API compatibility

- Preserve `/v1` for backward-compatible additions: optional fields, new endpoints, and additive response fields.
- Do not silently rename/remove fields, change field meaning, tighten validation in a way that rejects valid old clients, or change authorization semantics under the same contract.
- For a breaking contract, introduce `/v2` or a separately negotiated version with a migration/deprecation plan.
- Maintain a documented supported-client matrix. Determine the minimum supported app version from security, operational, and adoption evidence; do not invent a permanent support window.
- Old clients must receive a typed, safe update-required response when they cannot safely continue. Never silently reinterpret old payloads.
- Record client app version, platform, API contract version, and schema/catalog/rule-set versions in operational telemetry without logging private customer payloads.

#### Database migration pattern: expand–migrate–contract

1. **Expand:** add nullable columns/tables/indexes or compatible functions without removing old contracts.
2. **Deploy compatibility:** deploy API code that can read old and new representations and, where required, dual-write safely.
3. **Migrate:** backfill in bounded, observable batches; validate counts, constraints, and invariants.
4. **Switch:** move readers/writers to the new representation after compatibility evidence passes.
5. **Contract:** remove old columns/functions only after supported clients and rollback requirements no longer depend on them.
6. **Verify:** test both upgrade and rollback/recovery paths on disposable databases before production approval.

Never rewrite an already-applied migration. Add a new forward migration. A rollback must not destroy data written by a newer application version.

#### Web/PWA updates

- Publish immutable, content-hashed assets and a versioned manifest.
- Do not activate a new service-worker bundle in the middle of a sensitive staff workflow without a safe handoff.
- Check compatibility before resuming a saved session. If the shell is stale beyond a safe supported boundary, show an update-required state.
- Current repository note: `vite.config.ts` uses `registerType: "autoUpdate"`. This is observed configuration, not proof that updates are activated at safe workflow boundaries. Before enabling persistent/sensitive workflows, either demonstrate safe behavior with interruption tests or change the update policy to a user-confirmed/safe-boundary activation strategy. This skill does not change that configuration.
- Keep offline shell behavior safe when an update cannot be downloaded.
- Test update interruption, partial download, rollback, and an old open tab.

#### Android/iOS updates

- Native binary changes—including adding/upgrading native plugins, permissions, entitlements, or native configuration—ship through Google Play/App Store/TestFlight distribution.
- Any optional web-bundle/live update must be restricted to code compatible with the installed native binary and must have native-version compatibility checks, staged rollout, monitoring, and rollback.
- Never use a web-bundle update to introduce a native plugin API that an installed binary does not contain.
- Do not rely on an OTA mechanism to bypass store review or platform policy.
- Keep authentication, data schemas, and API responses compatible with currently supported released clients.

## Cross-cutting architecture boundaries

- **Brand isolation:** Elgon is the first enabled brand/product line. Keep brand catalogs, technical evidence, source documents, and validation suites explicitly scoped; do not imply other brands are enabled.
- **Manufacturer authority:** client, server, AI, analytics, and salon outcome data must never invent or override manufacturer rules.
- **Formula safety:** no client-side formula authority; no offline formula approval; no chemical execution unless separately enabled by an approved evidence/review phase.
- **Privacy:** salon operational data remains private to its tenant. Learning contributions require separate consent, jurisdiction, minimization, quality, and governance checks.
- **Secrets:** never put server keys, database URLs, private signing keys, or privileged credentials in web/native bundles, source control, logs, or screenshots.
- **Cost:** prefer existing infrastructure and open-source components. Do not add a paid service, usage-billed API, or vendor lock-in without an explicit cost, privacy, and exit-plan review.
- **Observability:** capture operational metadata and errors with redaction. Never log access tokens, cookies, connection strings, raw consultation notes, client identifiers, or photos.
- **Global readiness:** design for locale, time zone, currency, and market configuration as explicit data, not hard-coded assumptions. Regulatory availability and payment rules require market-by-market review.

## Architecture workflow

For every architecture request:

1. Establish exact repository SHA and read the relevant authority files.
2. Define decision drivers and hard invariants.
3. Search the find-skills ecosystem for relevant specialist skills; inspect candidate source and trust signals before recommending them.
4. Read the required installed skills and use them as process guidance, not as evidence of product facts.
5. Research official platform/provider documentation and record citations/versions.
6. Compare options against the same criteria and state trade-offs.
7. Make one explicit recommendation with conditions and reconsideration triggers.
8. Draw the system boundaries and identify trust/data flows.
9. Define failure behavior, offline policy, tenancy model, and migration/update compatibility.
10. Map every decision to repository evidence, authoritative sources, and unresolved verification work.
11. Write only the authorized architecture artifact. Do not implement the next skill or runtime feature.
12. Independently verify the exact diff, changed-file count, Markdown structure, required decision sections, and CI evidence.

## Acceptance checklist

- [ ] Current main SHA and applicable repository instructions are recorded.
- [ ] Capacitor, React Native, and native options are compared against the same criteria.
- [ ] Exactly one current mobile packaging decision is explicit, with trade-offs and reconsideration triggers.
- [ ] Web/PWA, Android, iOS, API, identity, and database responsibilities are clear.
- [ ] API is the only client-to-database boundary.
- [ ] Offline allowlist and denylist are explicit.
- [ ] Formula/safety validation is online-only and fail-closed.
- [ ] Database choice is based on actual repository implementation and migration cost.
- [ ] Tenant isolation is database-enforced and includes negative tests.
- [ ] API and schema evolution preserve supported older clients.
- [ ] Store binary updates and compatible web-bundle updates are distinguished.
- [ ] Costs, vendor dependencies, privacy, and operational risks are documented.
- [ ] Sources are primary, versioned where relevant, and linked.
- [ ] Every settled architecture decision has both authoritative source evidence and reproducible verification evidence; otherwise it is `UNKNOWN` / `BLOCKED`.
- [ ] Each layer has one responsibility and documented contracts; no cross-layer bypass exists.
- [ ] ADR-001 remains `BLOCKED` until device-level proof and explicit Product Owner approval supersede the current PWA-first decision.
- [ ] The 2027 luxury brand gate passes design review, real-device screenshots, RTL/LTR, accessibility, and staff task tests.
- [ ] All missing or failed required checks are reported as `BLOCKED`, never silently downgraded.
- [ ] No production code, migration, deployment, provider setting, or feature gate was changed.

## Skills and discovery sources used

### Installed skills read and applied

- `sdlc-pm` — repository-scoped planning, authority-first workflow, decision traceability, and human approval boundaries.
- `research` — prioritize official primary sources; record alternatives, uncertainty, citations, and decision impact.
- `create-a-backend` — choose backend architecture from workload and existing project constraints rather than selecting a provider by habit.
- `code-verification` — independently verify scope, evidence, repository state, and residual unknowns.
- `supabase` — supplementary comparison only; its RLS/security guidance informed the provider comparison, but no Supabase migration was selected.

### find-skills protocol

- Read the official `find-skills` instructions: https://github.com/vercel-labs/skills/blob/main/skills/find-skills/SKILL.md. Followed its sequence: identify the needed domains, inspect the skills.sh leaderboard, search candidate skills, then assess install count/source reputation/GitHub stars and inspect candidate scope before recommending anything.
- Attempted `npx skills find "mobile architecture Capacitor React Native offline sync"`; the CLI timed out in this environment. The official instructions and skills.sh discovery pages were still inspected, but the CLI search result itself is unavailable. No skill was installed by that command.
- skills.sh surfaced `wshobson/agents/react-native-architecture` as a relevant React Native/offline-first candidate. It was not adopted because the selected platform decision is Capacitor and the current repository is React DOM/Vite.
- Capacitor-specific results included `cap-go/capgo-skills/capacitor-app-upgrades` and `debugging-capacitor`; these are useful for later upgrade/debug tasks, not substitutes for this platform architecture decision.
- Search results are discovery leads, not proof of implementation quality. Re-check the exact source revision and security posture before installing or using any third-party skill.

## Research references

Use current versions of these primary sources; re-check before implementation:

### Capacitor

- Overview and existing web-app integration: https://capacitorjs.com/docs
- Getting started / add Android and iOS / sync: https://capacitorjs.com/docs/getting-started
- Camera API: https://capacitorjs.com/docs/apis/camera
- Push Notifications API: https://capacitorjs.com/docs/apis/push-notifications
- Local Notifications API: https://capacitorjs.com/docs/apis/local-notifications
- Preferences API and storage limitations: https://capacitorjs.com/docs/apis/preferences
- Filesystem API: https://capacitorjs.com/docs/apis/filesystem

### React Native and platform alternatives

- React Native performance: https://reactnative.dev/docs/performance
- React Native native platform modules/components: https://reactnative.dev/docs/native-platform
- React Native New Architecture / JSI: https://reactnative.dev/architecture/landing-page

### Offline and OS lifecycle

- Android offline-first architecture: https://developer.android.com/topic/architecture/data-layer/offline-first
- Apple Background Tasks: https://developer.apple.com/documentation/backgroundtasks

### Neon and database security

- Neon connection pooling: https://github.com/neondatabase/website/blob/main/content/docs/connect/connection-pooling.md
- Neon RLS multi-tenant guide: https://github.com/neondatabase/website/blob/main/content/guides/rls-multi-tenant-apps.md
- PostgreSQL Row Security Policies: https://www.postgresql.org/docs/current/ddl-rowsecurity.html
- PostgreSQL 17 schema definition and DDL reference: https://www.postgresql.org/docs/17/ddl.html

### Supabase comparison

- Supabase Row Level Security: https://supabase.com/docs/guides/database/postgres/row-level-security
- Supabase multi-tenant isolation: https://supabase.com/kb/faqs/database/multi-tenant-isolation

### Compatibility and updates

- Capacitor CLI and platform updates: https://capacitorjs.com/docs/cli/commands/update
- Google Play policy center: https://support.google.com/googleplay/android-developer
- Apple App Store Review Guidelines: https://developer.apple.com/app-store/review/guidelines/

## Required delivery report

When this skill is used, report:

1. Exact repository base SHA and changed file(s).
2. Decisions made and rejected alternatives.
3. Evidence links and any unavailable source/skill.
4. CI and verification results; never infer a pass.
5. Production operations deliberately not performed.
6. Remaining architecture risks and explicit reconsideration triggers.

Do not create or start the next skill until the Product Owner explicitly chooses it.
