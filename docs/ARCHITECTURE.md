# Architecture decision record — implemented baseline

**Status:** Implemented source baseline; production release remains separately gated  
**Last reconciled:** 2026-11-30

## Principles

- Domain-first, brand-isolated design.
- Deterministic formula calculations stay separate from UI and persistence.
- Safety policy can block or require review; it must never silently downgrade a warning.
- Every technical rule has provenance, version, effective date, market applicability, and review status.
- Persist service artifacts as versioned snapshots for auditability.
- No secrets in source control; environment configuration is validated at startup.
- Prefer free/open tooling initially, but never trade data security or correctness for a free tier.

## Implemented stack

- React 19 + TypeScript + Vite for the Arabic-first responsive PWA.
- `vite-plugin-pwa` generates the installable manifest and static application-shell precache.
- Domain-first TypeScript modules for diagnosis, service workflow, outcome capture, brand/catalog evidence, and safety contracts.
- Vitest for unit/domain/database tests; Playwright for browser journeys.
- Neon PostgreSQL 17 in Frankfurt with Neon Managed Auth for identity and sessions.
- Hono API source targets a Neon Function running Node.js 24; the only recorded live Function deployment predates the current source, and its source SHA is unknown. The API source uses the restricted Colorist database runtime role.
- GitHub Actions applies migrations 0001–0013 to disposable PostgreSQL and verifies database, API runtime, browser integration, typecheck, and production build.

The source repository contains the authenticated tenant workspace, salon-case API, pseudonymous client directory/history, consent and retention boundaries, trusted learning-ingestion path, fixed-shape aggregate-only learning insights reader, and a default-off per-stylist formula-request/outcome lock foundation. CI verifies these against disposable PostgreSQL and synthetic identities. This does **not** prove that the current live Neon Function is running the latest source or that any production feature gate is enabled.

## Live-release boundary

- The last recorded read-only live schema snapshot (2026-11-30) recorded only migrations 0001–0003. Migrations 0004–0012 were not verified as applied in that historical snapshot; the live migration ledger must be re-read before any operational decision.
- The recorded Function deployment is deployment ID 3, Node.js 24, created 2026-11-29. Its metadata exposes no source SHA and it predates the later case, consent, retention, learning-ingestion, client-history, aggregate-insights, and JWT changes.
- The production frontend origin and successful real Managed Auth authorization against the current source have not been verified. The current deployment workflow still supplies a localhost CORS origin.
- Case storage, retention deletion, learning governance, quality review, trusted learning ingestion, and aggregate insights remain server-gated and unreleased. Formula generation, chemical execution, AI prediction, and learning-driven technical-rule changes remain disabled. The formula-request API records only a diagnosis/request envelope and cannot emit or authorize a formula; retention integration and UI integration remain incomplete.

## Brand boundary

A brand adapter owns its catalog, supported product lines, technical rules, oxidant compatibility, timing rules, and source references. The generic engine may execute only a normalized, validated rule contract; it must not infer one brand's rules from another.

The initial product scope is Elgon Moda&Styling 125 ml. No second brand is in scope until the Elgon acceptance gates are met.

## Data boundary

Client identity and salon records are tenant-scoped. Authorization is enforced server-side using verified identity, tenant context, and forced PostgreSQL RLS—not only hidden UI controls. Learning contributions are a separate minimized data plane and cannot mutate manufacturer technical rules. Formula/service snapshots must retain exact catalog/rule versions where those rules are legitimately approved.

The global insight reader exposes only fixed-shape descriptive cohorts from accepted contributions. It requires authenticated salon membership and a separate default-off server gate. Cohorts below 20 and outcome distributions containing rare or incomplete categories are suppressed. These controls are defense-in-depth, not a guarantee of anonymity; query differencing and broader privacy review remain release concerns.

## Remaining architecture decisions and release evidence

- Obtain the current controlled Elgon chart revision, independent shade review, qualified professional technical review, and market-specific approval.
- Reconcile migrations 0004–0012 against the current live ledger; obtain explicit approval before applying any pending migration, then deploy the matching Neon Function source under separate approval.
- Configure and verify the exact production frontend trusted origin and real Managed Auth membership/revocation behavior.
- Complete production backup/restore, retention, export/deletion, privacy/legal, monitoring, and incident-response review.
- Define a separately consented, privacy-reviewed learning feature schema before attempting product- or formula-specific insights; current contribution v1 supports only coarse descriptive cohorts.
- Select and verify the frontend hosting target and production rollout process. No production deployment is implied by CI success.
