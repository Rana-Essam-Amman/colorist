# Architecture Decision Record — Initial Direction

Status: Proposed baseline (implementation decisions remain reviewable).

## Principles
- Domain-first, brand-isolated design.
- Pure deterministic formula calculations separated from UI and persistence.
- Safety policy can block or require review; it must never silently downgrade a warning.
- Every technical rule has provenance, version, effective date, and review status.
- Persist formula inputs and outputs as immutable service snapshots for auditability.
- No secrets in source control; environment configuration is validated at startup.
- Prefer free/open tooling initially, but never trade data security or correctness for a free tier.

## Initial stack
- TypeScript + React + Vite for the web client.
- TypeScript domain packages for catalog, formula math, safety policy, and brand adapters.
- Vitest for unit/integration tests; Playwright for critical end-to-end journeys.
- Supabase/PostgreSQL for authentication and salon/client/service records, subject to a separate project and security review.
- GitHub Actions for CI.
- Deployment provider selected after build-size, security, privacy, and free-tier constraints are verified.

## Suggested repository shape
```
apps/
  web/
packages/
  domain/
  brand-elgon/
  formula-engine/
  safety-engine/
  shared/
docs/
  decisions/
  sources/
  PRODUCT_VISION.md
  ARCHITECTURE.md
  ELGON_ACCEPTANCE.md
  SAFETY_POLICY.md
tests/
  fixtures/
  integration/
```

## Brand boundary
A brand adapter owns its catalog, supported product lines, mixing rules, oxidant compatibility, timing rules, and source references. The generic engine may execute a normalized, validated rule contract; it must not infer one brand's rules from another.

## Data boundary
Client identity and salon records are tenant-scoped. Authorization must be enforced server-side using database policies, not only hidden UI controls. Formula snapshots record the exact catalog/rule version used.

## Decisions still required
- Confirm the Elgon market/region and exact catalog revision.
- Confirm whether the first client is a responsive web app or installable PWA.
- Confirm retention, export, and deletion policy for salon/client records.
- Select Supabase region and project only after the user approves the separate Colorist project.
