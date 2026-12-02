---
name: colorist-consultation-workflow
description: Govern the safe, auditable salon consultation journey from diagnosis and goal through feasibility, plan review, execution record, and outcome.
---

# Colorist Consultation Workflow

**Skill status:** REVIEW_REQUIRED

## Mission
Make consultation a controlled sequence: gather diagnosis evidence, understand the requested result, assess feasibility, review an approved plan, record actual work, and capture outcome. No navigation shortcut, refresh, retry, role change, or AI suggestion may skip a safety prerequisite.

This skill does not provide medical advice, diagnose scalp conditions, create chemical formulas, or authorize chemical execution.

## Evidence-or-UNKNOWN / BLOCKED
Every state, required field, transition, and safety stop needs an approved product rule, manufacturer source where relevant, repository contract, or applicable standard plus a reproducible test. Missing authority or test means UNKNOWN/BLOCKED. Do not invent salon protocols or chemical rules.

## Current Colorist evidence
The architecture describes client → diagnosis → service/goal → feasibility → staged plan → review → staff work order → outcome capture. The API distinguishes consultation, diagnosis preview, formula request envelope, service case, and actual outcome. Diagnosis preview is non-persisted and formula/chemical execution remain false. Formula request is a lifecycle envelope, not a formula. Case submission requires diagnosis review, validated service data, explicit consent decisions, idempotency, and server-owned catalog version. Session drafts are held in React memory; tenant change clears them; browser storage/offline persistence is not authorized. Case submission and server gates are default-off. Verify current code and tests at exact SHA.

## State machine
Use explicit typed states, not loosely related booleans. Candidate stages (not a claim that every stage exists):
1. Intake: authorized opaque client reference and consultation context.
2. Diagnosis: required structured observations; preserve unknowns.
3. Goal: requested result and service scope, without promising feasibility.
4. Safety/feasibility: approved policy and evidence; unresolved safety facts stop progression.
5. Plan review: only a plan whose technical fields have approved source provenance.
6. Professional approval: authorized reviewer, exact artifact/version.
7. Work record: only if separately enabled; record actual actions and measured products.
8. Outcome: observed result and deviations within approved minimization/consent.
9. Held/cancelled/closed: explicit terminal state and reason.

Actual state vocabulary, mandatory diagnosis fields, safety rules, and role permissions are UNKNOWN unless present in current approved code/policy. Do not implement this illustrative sequence as production behavior without that source.

## Transition invariants
- Validate every transition server-side; frontend navigation cannot bypass it.
- Unknown/incomplete safety inputs block approval and execution.
- A later stage cannot complete while a prerequisite is missing, denied, expired, or conflicting.
- Make transitions idempotent or protect against duplicate submissions.
- Preserve tenant, actor, policy/schema versions, and audit provenance.
- Retries replay the same immutable payload/key; edits require fresh validation and key.
- Refresh restores only server-authorized persisted state; do not invent local recovery storage.
- Tenant switch, membership revocation, or role downgrade invalidates drafts and in-flight requests.
- AI output, if separately approved, is advisory and cannot move state or override professional judgment.

## Safety stop
A stop must be visible, explain the missing evidence without exposing sensitive data, and give an approved next action. Never show fabricated formula, green ready state, or generic confidence score when evidence is unavailable. No skip/override path without documented authority and auditable approval.

## Required verification
Test every valid/invalid transition: incomplete diagnosis, missing safety facts, conflicting evidence, expired catalog context, wrong market/product line, unauthorized role, revoked membership, tenant switch, expired session, direct API bypass, manipulated fields, stale client state, duplicate click, retries, changed-payload replay, concurrent updates, refresh, re-authentication, offline, and browser navigation. Verify no formula/chemical execution while flags are false; incomplete diagnosis cannot yield completed outcome; audit provenance records actor/tenant/state/policy without raw notes/secrets. Use synthetic data and disposable database tests.

## Sources
Repository: docs/PWA_PRODUCT_ARCHITECTURE.md; docs/BACKEND_API_CONTRACT.md; docs/TENANT_WORKSPACE_AND_HISTORY.md; docs/BACKEND_SECURITY_MODEL.md; AGENTS.md.
Official: OWASP ASVS (https://owasp.org/www-project-application-security-verification-standard/); OWASP API Security Top 10 (https://owasp.org/API-Security/editions/2023/en/0x11-t10/); WCAG 2.2 (https://www.w3.org/TR/WCAG22/).

## Stop and handoff
Any bypass of diagnosis, evidence, consent, professional review, or authorization blocks release. Report exact transition, precondition, test, SHA, and UNKNOWNs. This skill never enables formula generation or chemical execution.
