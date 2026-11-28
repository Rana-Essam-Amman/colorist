# Backend Provider Assessment and Provisioning Gate

**Status:** Decision record; no provider selected or provisioned  
**Baseline:** `main` at `8ace2f16d672c38825bfd29583bf5336d899a21c`  
**Decision owner:** Product owner

## Executive decision

Do not connect Colorist to an existing FOX / Catch-app database. Do not place salon records in another product's project, even if the provider offers multiple databases or schemas.

For a free-first prototype, **Neon is the currently feasible candidate for an isolated Colorist database project**, subject to explicit owner approval and a fresh cost/limit check immediately before creation. Neon has an existing free organization and offers PostgreSQL in `aws-eu-central-1` (Frankfurt). Its published Free plan currently lists 1 GB storage per project, 100 CU-hours per month, 10 branches, and a 20 GB total storage cap. Compute suspends when Free plan usage limits are reached; therefore this is a prototype / controlled pilot option, not a production availability guarantee.

**Supabase remains the preferred integrated option if a dedicated free project slot becomes available or a paid plan is later explicitly approved.** It provides PostgreSQL, Auth, Storage, Edge Functions, and first-class Row Level Security integration. The connected Supabase organization is on the Free plan and currently has two active projects (Fox-marketplace and fox); the Free plan's two-project allowance is already occupied. Do not pause, repurpose, transfer, or alter either existing project to make room for Colorist.

## Verified account inventory (2026-11-28)

### Supabase

- Organization: `Catch-app`, Free plan.
- Existing projects:
  - `Fox-marketplace` — `eu-central-1`, ACTIVE_HEALTHY.
  - `fox` — `eu-central-1`, ACTIVE_HEALTHY.
- No Colorist project exists in the connected account.
- Supabase documentation says Free plan organizations receive two free projects; the allowance applies across organizations where the account is Owner or Administrator. Paused projects do not count, but this ADR does not authorize pausing anything.
- Supabase Free projects may be paused after seven days of low activity and can be restored within a 90-day window.
- Published Free quotas include 500 MB database size per project, 50,000 MAU, 1 GB Storage, 500,000 Edge Function invocations, and 5 GB cached + 5 GB uncached egress.

### Neon

- Connected organization: `RANA ESSAM`, Free plan.
- Existing projects include `catch-the-deals-project-1` in `aws-eu-central-1`, plus two Catch-app projects in `aws-us-east-2`.
- No project is designated as Colorist. Do not reuse any existing project.
- Neon Free documentation currently lists 1 GB Postgres storage per project, 100 CU-hours per month, up to 10 branches, and a 20 GB aggregate storage cap. Reaching compute/transfer limits suspends compute until the next billing period; exceeding storage limits can block writes.
- Neon offers PostgreSQL, branching, and optional Neon Auth / Functions capabilities. Auth maturity, operational fit, regional execution, backups, restore, and current limits must be revalidated before any production use.

## Provider comparison

| Requirement | Supabase | Neon |
|---|---|---|
| PostgreSQL | Yes | Yes |
| Integrated authentication | Mature Supabase Auth | Neon Auth available; revalidate maturity and integration |
| Tenant isolation | PostgreSQL RLS with Supabase Auth integration | PostgreSQL RLS; application must supply and securely validate identity context |
| Server-side trusted ingestion | Edge Functions | Separate trusted API/runtime integration required; validate current Functions offering |
| Free account capacity now | Two-project allowance already occupied | Free organization exists; create a separate project only after approval |
| Free database allowance | 500 MB/project | 1 GB/project |
| Regional option | Specific EU regions, including Frankfurt | Existing EU Central region is available in account |
| Free-tier operational risk | Projects can pause after inactivity | Compute suspends when monthly usage limits are reached |
| Production posture | Better integrated BaaS, but Free tier has availability/backup limits | Good PostgreSQL foundation, but more application-level integration and Free compute limits |

## Recommendation

1. Keep the application domain provider-neutral.
2. For the next implementation stage, build and test a persistence boundary and trusted-ingestion contract without creating a cloud resource or storing live salon data.
3. If the owner approves a dedicated free prototype resource, provision a **new Neon project in EU Central (Frankfurt)** only after rechecking its current quoted cost and limits. Do not use the existing Neon projects.
4. Before production or any real client records, perform a separate go-live review of backups/restore, uptime, data residency, consent/legal basis, processor terms, incident response, authentication, authorization, and deletion/export.
5. Revisit Supabase if a dedicated project slot becomes available or the owner explicitly approves a paid organization/project.

## Non-negotiable security architecture

- Browser clients never receive database owner credentials, service-role keys, or privileged tokens.
- All operational writes go through a trusted server-side boundary.
- Every operational row is tenant-scoped; enforce authorization in the database (RLS) and server, not only in UI filters.
- Salon operational data and global learning contributions live in separate logical data boundaries and access policies.
- Client secondary-learning consent is distinct from salon-record consent; consent is versioned, timestamped, rechecked at ingestion, and revocation blocks future contribution and triggers defined deletion/retention handling.
- Server ingestion derives tenant and staff identity from authenticated server-verified context, never from client-supplied approval flags.
- Ingestion is idempotent and replay-resistant; audit events record actor, action, scope, and outcome without copying raw notes or sensitive payloads.
- Global learning receives only a strict allow-listed minimized contribution after consent, tenant, jurisdiction, and quality gates pass.
- Cross-salon outputs are aggregate-only; provisional minimum cohort remains 20, with rare subgroup suppression and anti-differencing controls. This threshold is not an anonymity guarantee.
- No photos, direct identifiers, raw consultation notes, or salon-identifiable rankings in the initial global learning dataset.
- Manufacturer-authoritative technical rules remain separate and immutable by learning.

## First production schema boundary (provider-neutral)

- `tenants`: salon identity and status.
- `tenant_memberships`: user-to-salon membership and role; server-controlled role assignment.
- `service_cases`: private operational service case and immutable version metadata, tenant-scoped.
- `case_consents`: separate, versioned salon-record and secondary-learning decisions, including timestamp and revocation metadata.
- `learning_contributions`: minimized allow-listed contributions, no client or employee identity, no raw notes, no photo references.
- `ingestion_receipts`: idempotency key, validation result, policy version, and minimal audit metadata.
- `audit_events`: security-relevant actor/action/tenant/object metadata; never a duplicate of case content.

The schema is a conceptual boundary, not an approved migration. Exact fields, indexes, retention, deletion semantics, RLS policies, and jurisdiction rules require a separate reviewed design before implementation.

## Explicitly not authorized by this ADR

- Creating, pausing, transferring, or deleting any Supabase or Neon project.
- Enabling a paid plan, add-on, compute, branch, storage, or external service.
- Connecting Colorist to an existing FOX / Catch-app database.
- Deploying authentication, database schema, Edge Functions, Neon Functions, or production APIs.
- Persisting or transmitting real client, salon, or employee data.
- Enabling photos, global pooling, model training, prediction, formula generation, chemical execution, or learning-driven manufacturer-rule mutation.

## Source references

- Supabase Free plan and quotas: https://supabase.com/docs/guides/platform/billing-on-supabase
- Supabase Free project pausing: https://supabase.com/docs/guides/platform/free-project-pausing
- Supabase regions: https://supabase.com/docs/guides/platform/regions
- Supabase GDPR / data residency shared responsibility: https://supabase.com/docs/guides/security/gdpr-compliance
- Supabase RLS security guidance: https://supabase.com/docs/guides/database/postgres/row-level-security
- Neon Free plan quotas: https://neon.com/faqs/free-plan-limits-and-quotas
- Neon pricing and limits: https://neon.com/pricing
- Neon and Supabase Free comparison (secondary source; use vendor docs as authority): https://neon.com/guides/neon-vs-supabase-free-plan
