---
name: colorist-observability-ops
description: Define and verify privacy-safe monitoring, diagnostics, alerting, health checks, incident response, and operational readiness for Colorist's PWA, API, database, and providers. Use before adding telemetry, alerts, health endpoints, runbooks, or operational claims.
---

# Colorist Observability & Operations

**Skill status:** REVIEW_REQUIRED

## 1. Mission

Make it possible to answer, with evidence:
- Is the Colorist experience available to salon staff?
- Which user-visible workflow or dependency is failing?
- When did it start, which exact release/configuration is affected, and how broad is the impact?
- Who is notified, what safe action should they take, and how is recovery verified?

Observability is not a dashboard collection. It is the ability to infer system behavior from privacy-safe telemetry and to operate the service safely.

This skill defines engineering practice and verification. It does not choose a paid monitoring provider, authorize a deployment, set production SLOs, change provider configuration, or claim live monitoring is active.

## 2. Evidence-or-UNKNOWN / BLOCKED

Every operational decision needs:
1. **Authority:** current repository contract, approved SLO/operational requirement, official provider docs for the deployed version, or an approved incident policy.
2. **Verification:** reproducible evidence from the exact code, CI, configured provider, deployed service, or tested notification path.

Without both, mark **UNKNOWN** and the affected operational capability **BLOCKED**. Record owner, impact, and unblock condition. Do not infer production health from source code, a local dev server, mocked provider, a green CI run, a public static page, or a single health endpoint.

Distinguish explicitly:
- Instrumentation exists in source.
- Instrumentation is included in the built artifact.
- Provider/collector is configured.
- The deployed version is emitting data.
- Dashboards and alert rules are active.
- A real notification reached its intended responder.
- An incident/recovery drill passed.

## 3. Mandatory intake

Before implementing or reviewing observability:

1. Record exact repository, base/head SHA, deployment/environment, and changed surface.
2. Read `AGENTS.md`, `docs/PWA_PRODUCT_ARCHITECTURE.md`, `docs/BACKEND_API_CONTRACT.md`, `docs/BACKEND_SECURITY_MODEL.md`, `docs/TENANT_WORKSPACE_AND_HISTORY.md`, and `docs/NEON_FUNCTION_DEPLOYMENT.md` when relevant.
3. Inspect current health routes, middleware, API client, database access, deployment workflows, runtime provider, package lock, environment variable declarations, and existing logs/metrics/traces.
4. Identify every service and dependency actually deployed. Do not invent queues, workers, object storage, analytics, native apps, or providers.
5. Read installed Neon, Vercel, OpenTelemetry, SRE, and code-verification guidance as applicable. Confirm provider product, region, plan, limits, and exact deployed version from current official docs.
6. Establish who receives alerts, who owns incidents, and what actions are authorized. If no owner or destination is approved, paging is BLOCKED.
7. Do not add a paid/usage-billed service without explicit approval. Prefer existing provider capabilities and portable open standards.

## 4. Colorist operational topology

The current repository architecture describes:
- Arabic-first responsive PWA delivered as static web assets.
- Separate Hono API on a Neon Function.
- Neon PostgreSQL with tenant-scoped authorization and RLS.
- Neon Managed Auth for user identity.
- Browser-to-API HTTPS requests.

Reconfirm this at the exact target SHA and in the actual deployment. A source diagram is not deployment inventory.

For each confirmed component, record:
- Service name and owner.
- Environment and region.
- Exact deployed SHA/version.
- User-facing dependencies and upstream/downstream dependencies.
- Health/readiness signal.
- Logs, metrics, traces, and correlation mechanism.
- Data sensitivity and redaction policy.
- Alert owner, runbook, rollback/recovery path.

If the live topology cannot be inspected, mark live topology **UNKNOWN**.

## 5. Signals and instrumentation

### 5.1 User-facing service indicators

Start with the Google SRE four golden signals for each confirmed user-facing service:
- **Latency:** successful and failed requests separately; use distributions/percentiles where the backend supports them.
- **Traffic:** request volume and important workflow demand.
- **Errors:** explicit failures and semantically incorrect/partial outcomes, not only HTTP 5xx.
- **Saturation:** constrained resources and proximity to actual limits (database connections, compute, storage, quotas, queues only if present).

Instrument only measurements with an operational purpose. Every metric must have a documented name, unit, type, owner, labels, and intended dashboard/alert use.

For Colorist, consider only where the corresponding route/dependency exists:
- API request count, duration, status class, and route template.
- Authentication and membership-resolution failures (without tokens or identity payloads).
- Database connection/query latency, pool exhaustion, and transaction failures.
- Readiness failures and dependency availability.
- Critical workflow outcomes such as consultation submission or case-history read failures, as bounded aggregate counters only.
- PWA shell load/update failures and client-side unhandled errors, with strict data minimization.

Do not invent numeric thresholds. SLOs, latency budgets, availability targets, and alert thresholds remain **UNKNOWN** until approved from product expectations and representative measurements.

### 5.2 Logs

- Use structured, timestamped, severity-tagged logs with stable event names.
- Include deployment/version, environment, service, route template, status, duration, and opaque request/correlation ID when useful.
- Do not log request/response bodies, authorization headers, cookies, JWTs, passwords, secrets, connection strings, client names/contact details, photos, consultation notes, diagnosis payloads, formula data, or raw user input.
- Do not use tenant IDs, client references, user IDs, email addresses, or arbitrary request values as high-cardinality metric labels. If a security investigation requires a tenant-scoped identifier, keep it in a protected audit channel with an approved retention policy.
- Redact before export. Do not rely on vendor-side masking after sensitive data has already left the process.
- Keep security audit events distinct from application diagnostics and performance logs.
- Ensure logs do not reveal internal stack traces, SQL, schema, credentials, or cross-tenant record existence to clients.

### 5.3 Metrics

- Prefer counters for events, gauges for current state, and histograms/distributions for latency/size.
- Use bounded dimensions: service, environment, route template, method, status class, and approved dependency name.
- Never label by raw URL/path IDs, query strings, user/client/tenant identifiers, email, token, or exception message.
- Monitor telemetry pipeline health, dropped data, scrape/export failures, and stale signals; missing telemetry is not healthy telemetry.
- Avoid duplicate instrumentation and metric names whose unit/type semantics change.
- Define sampling and cardinality budgets before production enablement.

### 5.4 Traces and correlation

- Use W3C Trace Context/OpenTelemetry-compatible propagation where supported across browser/API/dependency boundaries.
- Generate or validate trace context at trusted boundaries; do not treat trace IDs as authorization credentials.
- Propagate trace/span correlation without copying sensitive request payloads or identity claims into span attributes.
- Instrument meaningful server spans and dependency calls; avoid recording raw SQL parameters or PII.
- Confirm trace sampling does not systematically hide error paths or expose sensitive sessions.
- Keep correlation IDs non-secret and safe to share with support only under approved policy.

### 5.5 Browser/PWA telemetry

- Browser telemetry is untrusted and may be blocked, delayed, duplicated, or forged.
- Capture only necessary error category, app version, route template, browser class, and a random correlation ID.
- Never collect DOM snapshots, session replay, typed fields, photos, clipboard content, local storage, auth state, or client records by default.
- Respect consent and applicable privacy policy before optional analytics.
- Do not let telemetry failure block salon work or alter authoritative workflow state.
- Test Arabic RTL and English LTR error states without capturing sensitive screen content.

## 6. Health, liveness, and readiness

Keep the semantics distinct:
- **Liveness** answers whether the process/event loop is alive enough to continue. It must not depend on every downstream dependency.
- **Readiness** answers whether the service can safely accept the class of traffic it claims to serve. It may check required dependencies such as database connectivity.
- **Synthetic workflow checks** validate a safe user-visible path and are separate from both endpoints.

The current API contract documents:
- `GET /health/live` — public process liveness.
- `GET /health/ready` — database connectivity, generic 503 on failure.

Re-read current source and deployment before relying on these facts. Verify response status, timeout, dependency failure, recovery, and absence of sensitive detail. Public health responses must not expose hostnames, versions that aid attack, database names, SQL errors, credentials, or tenant information.

Do not make readiness depend on optional services that are not required for safe request handling. Conversely, do not report ready if a required database or authorization dependency is unavailable.

## 7. Alerting and notification design

### 7.1 Alert only on actionable symptoms

- Page a human only for urgent, actionable, user-visible impact or imminent exhaustion with a clear response.
- Use dashboards/tickets for trends, low-severity anomalies, and diagnostic detail.
- Prefer SLI/SLO error-budget burn alerts when an approved SLO and sufficient traffic exist.
- For low-traffic salon usage, do not blindly copy high-volume burn-rate thresholds. Combine synthetic checks, dependency health, and a reviewed minimum-event strategy.
- Avoid alerting on every exception, every tenant, or every individual failed request.
- Group duplicate alerts, define suppression/inhibition carefully, and test that alerts unsuppress after recovery.
- Every alert must identify severity, condition, evaluation window, affected service, owner, runbook, and action.
- No alert is considered operational until the notification reaches the intended test destination and the responder can access the runbook.

### 7.2 Alert categories

Define only when backed by actual signals:
- Service unavailable / synthetic journey failure.
- Sustained user-impacting API error or latency regression.
- Required database unavailable, connection exhaustion, or severe query degradation.
- Authentication/JWKS or membership resolution failures.
- Deployment failure or unexpected version/configuration drift.
- Telemetry pipeline failure or stale critical signal.
- Security events requiring investigation (rate-limited, high-signal, privacy-safe).
- Backup/restore or retention/deletion job failure, only if such jobs are deployed.

A single generic `/health/ready` alert is not sufficient coverage.

### 7.3 Alert tests

For every rule, create synthetic input/time-series tests for:
1. Below threshold — no alert.
2. Above threshold for the specified evaluation window — alert fires.
3. Recovery — alert resolves.
4. Missing/stale telemetry — alert becomes unknown/critical as designed, never silently healthy.
5. Routing — correct severity/destination/owner/runbook.
6. Duplicate and correlated dependency failure — noise is controlled without suppressing independent incidents.

Test notifications using a safe test channel. Never send test pages to real customers or on-call staff without explicit approval.

## 8. SLOs and service objectives

- Define service-level indicators from real user journeys, not infrastructure availability alone.
- Candidate indicators include successful authenticated workspace entry, tenant membership resolution, consultation workflow availability, and service-history reads only when these are approved/live.
- Define numerator, denominator, eligible traffic, exclusions, window, target, and data source.
- Separate availability from latency and correctness.
- Do not declare an SLO, SLA, uptime percentage, or support commitment without explicit Product Owner approval and sufficient measurement evidence.
- Keep a visible record of the current SLO decision: approved value/source, or **UNKNOWN / BLOCKED**.
- A successful liveness endpoint does not establish a successful salon workflow.

## 9. Dashboards and diagnosis

A useful service overview should answer quickly:
- Current user impact and recent incident state.
- Traffic, error rate, successful/failed latency, and saturation.
- Deployment SHA/version and recent configuration changes.
- Dependency health, especially auth and database.
- Alert state, telemetry freshness, and links to safe runbooks.

Provide separate diagnostic views for API, database, browser/PWA, and provider dependencies when those signals exist. Do not create vanity dashboards or fabricated traffic/KPI charts.

Use consistent UTC timestamps in machine-readable events; present local time only with an explicit timezone. Preserve correlation IDs across alert → dashboard → logs → trace → incident record.

## 10. Incident response and recovery

For each production-critical service, maintain a runbook with:
- Service owner and escalation path.
- User-visible symptoms and safe confirmation steps.
- Current architecture/dependency diagram.
- Dashboard, logs, traces, and deployment links.
- Known failure modes and diagnostic decision tree.
- Mitigation options and explicit authorization boundaries.
- Rollback/roll-forward compatibility notes.
- Data integrity and tenant-isolation checks after recovery.
- Customer/salon communication owner and approved wording.
- Recovery verification and post-incident review.

Incident procedure:
1. Acknowledge and establish incident lead.
2. Determine scope using privacy-safe signals.
3. Preserve exact deployment/configuration evidence.
4. Mitigate only through pre-authorized safe actions; ask for explicit approval before deployment, migration, credential rotation, data changes, or customer notification where required.
5. Verify user-facing recovery with synthetic accounts and safe journeys.
6. Confirm no cross-tenant exposure, duplicate writes, data loss, or stale cached state.
7. Record timeline, impact, root cause confidence, contributing factors, and follow-up actions.
8. Add regression tests, alert tests, or runbook improvements where evidence shows a gap.

Never paste secrets or real customer records into incident tickets, PRs, public issues, or chat.

## 11. Backup, restore, and deletion operations

- Inventory the actual backup mechanism, retention, access, encryption, region, restore procedure, and owner from provider configuration and official docs.
- Test restore only in an isolated target with synthetic data and a documented approval.
- Verify tenant boundaries and application compatibility after restore.
- Understand that restore may reintroduce records previously deleted from the primary database; run the approved deletion/retraction reconciliation before reopening access.
- Do not claim backups exist, are restorable, or meet an RPO/RTO until direct provider evidence and a restore drill support it.
- RPO/RTO values are **UNKNOWN** until approved and tested.
- Do not run destructive, load, chaos, or restore tests against production without a separate approved plan.

## 12. Operations and cost controls

- Start with already configured provider-native logs/metrics and standards-based instrumentation where supported.
- Do not add a new vendor, paid tier, usage-billed API, or telemetry SDK without explicit approval.
- Check quotas, retention, sampling, ingestion volume, and alert limits before enabling collection.
- Bound metric cardinality and log volume. Do not solve missing instrumentation by exporting all request data.
- Keep observability failure isolated from core salon operations where safe; never fail open on authorization because telemetry is unavailable.
- Do not make a provider migration or deploy a collector as part of a documentation-only skill task.

## 13. Required verification matrix

| Claim | Minimum direct evidence |
|---|---|
| Liveness works | Process-up and process-down test; bounded response and no sensitive details |
| Readiness is truthful | Required DB up/down test; correct 200/503 and recovery |
| User workflow is observable | Synthetic authenticated workflow with correlation through API and dependency |
| Logs are safe | Sentinel secrets/PII injected in synthetic requests and absent from exported logs |
| Metrics are useful | Expected counters/histograms update; bounded labels and correct units |
| Traces correlate | Trace context preserved across supported service boundary without PII |
| Alerts work | Rule evaluation and safe notification routing tested, including recovery |
| Dashboards diagnose | Exact deployed SHA, dependencies, traffic/errors/latency/saturation visible |
| Incident response works | Tabletop or controlled drill with timeline, owner, runbook, and recovery verification |
| Backup/restore works | Isolated restore with integrity and post-restore deletion reconciliation |

For each test record exact SHA, environment, tool/version, command or steps, timestamp, result, evidence reference, and gaps. Mocks, local runs, provider configuration, deployed telemetry, and real notification delivery are separate evidence classes.

## 14. Sources and installed skills

### Repository authorities
- https://github.com/Rana-Essam-Amman/colorist/blob/main/AGENTS.md
- https://github.com/Rana-Essam-Amman/colorist/blob/main/docs/PWA_PRODUCT_ARCHITECTURE.md
- https://github.com/Rana-Essam-Amman/colorist/blob/main/docs/BACKEND_API_CONTRACT.md
- https://github.com/Rana-Essam-Amman/colorist/blob/main/docs/BACKEND_SECURITY_MODEL.md
- https://github.com/Rana-Essam-Amman/colorist/blob/main/docs/NEON_FUNCTION_DEPLOYMENT.md

### Official technical sources
- Google SRE Book — Monitoring Distributed Systems: https://sre.google/sre-book/monitoring-distributed-systems/
- Google SRE Workbook — Monitoring: https://sre.google/workbook/monitoring/
- Google SRE Workbook — Alerting on SLOs: https://sre.google/workbook/alerting-on-slos/
- OpenTelemetry concepts and context propagation: https://opentelemetry.io/docs/concepts/
- W3C Trace Context: https://www.w3.org/TR/trace-context/
- Neon logs documentation / agent reference: https://neon.com/docs/ai/skills/neon/references/logs-loki.md
- Neon Function logs and operations: https://neon.com/docs/

### Installed skills used as procedures
- `sdlc-qc` and `code-verification`: evidence, test traceability, exact SHA, negative tests, and truthful blocked states.
- `neon`: branch-scoped Neon Function/Object Storage logs and provider-specific operational boundaries.
- `vercel` observability-related skills only if the actual deployed runtime uses Vercel; do not import Vercel assumptions into the Neon runtime.

Third-party skill discovery follows the official find-skills process (leaderboard, CLI search, then source/reputation/security review). If a step cannot be completed, document it; do not claim a skill was vetted or install one just to satisfy a checklist.

## 15. Completion checklist

- [ ] Exact source SHA and deployed version are recorded.
- [ ] Actual runtime topology, owners, and dependencies are inventoried.
- [ ] Golden signals are instrumented with useful units and bounded dimensions.
- [ ] Logs, metrics, traces, and browser telemetry are privacy-reviewed.
- [ ] Liveness, readiness, and synthetic workflow checks have distinct semantics.
- [ ] Approved SLOs/thresholds exist, or remain UNKNOWN/BLOCKED.
- [ ] Alert rules, routing, deduplication, and recovery are tested.
- [ ] Dashboards identify exact version and support diagnosis.
- [ ] Incident owner, runbooks, and escalation paths are known.
- [ ] Backup/restore and deletion reconciliation are tested where claimed.
- [ ] Provider settings and real deployed telemetry are independently verified.
- [ ] No paid provider or usage-billed feature was added without approval.
- [ ] Product Owner approved any production instrumentation, alert routing, or operational change that requires approval.

If telemetry is absent or not proven live, report the exact capability as **UNKNOWN / BLOCKED**. Never say "we will know if it goes down" until an end-to-end notification test proves it.
