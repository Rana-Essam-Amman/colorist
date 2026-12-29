---
name: colorist-learning-governance
description: Govern evidence-based learning without inventing Elgon formulas, changing manufacturer rules, or using real salon/client data without approved gates.
---

# Colorist Learning Governance

**Skill status:** REVIEW_REQUIRED

## Mission
Allow only descriptive, quality-reviewed patterns from explicitly eligible evidence while preserving manufacturer authority, client privacy, and salon control. Learning must never invent a formula, corrector mapping, dose, developer strength/quantity, ratio, lift claim, compatibility, processing time, or safety rule. It must never rewrite or outrank Elgon/manufacturer instructions. Statistical association is not chemical authority.

This skill does not authorize real-data ingestion, model training, provider activation, or manufacturer-rule mutation.

## Authority hierarchy
1. Current applicable manufacturer-issued technical documentation and approved catalog/rule versions.
2. Explicitly approved professional/regulatory evidence and verified reviewer decisions in exact scope.
3. Approved application policy and schema.
4. Salon observations, only after consent, tenant, jurisdiction, provenance, quality, and privacy gates pass.
5. Statistical summaries/model output, descriptive only.

Lower levels cannot override higher ones. Missing, ambiguous, expired, conflicting, or out-of-scope manufacturer evidence means UNKNOWN/BLOCKED. Never infer from history or model confidence.

## Evidence-or-UNKNOWN
Every learning claim needs an authoritative source and reproducible verification. Record dataset/model/version provenance, scope, eligibility, transformations, cohort definition, suppression policy, validation, reviewer, and rollback. Distinguish source, migration, live migration, gate, deployment, ingestion, aggregate reader, training, evaluation, and UI release states. Missing evidence is UNKNOWN and blocks the affected capability.

## Mandatory intake
Read AGENTS.md, docs/BACKEND_SECURITY_MODEL.md, docs/BACKEND_API_CONTRACT.md, docs/PWA_PRODUCT_ARCHITECTURE.md, docs/TENANT_WORKSPACE_AND_HISTORY.md, and docs/NEON_FUNCTION_DEPLOYMENT.md. Inspect learning ingestion, aggregate reader, migrations 0006–0012 and later changes, tests, RLS/grants, policy versions, and deployment workflow. Read installed code-verification, QA, security/privacy, Neon/Postgres, and AI/ML skills. Record exact SHA/environment; historical live snapshots are not current proof.

## Current Colorist boundary
Repository source documents separate salon participation and jurisdiction event histories; participation is not legal approval. Professional review uses server-side identity/credential checks and exact market/product-line scope. Ingestion builds a minimized candidate from persisted case data; the endpoint does not accept client-supplied contribution data. Learning tables have no tenant/client/staff identifiers and no application runtime table grants. At most one contribution is stored per case. Missing quality review may be retryable; missing/denied/revoked/late non-quality evidence is withheld and cannot be historically backfilled. Consent/governance changes can invalidate contributions. Aggregate insights are descriptive-only with minimum cohort and rare-category suppression; a threshold is not an anonymity guarantee. Learning gates are independent and default off. Reconcile against current source and live deployment.

## Eligibility: all conditions required
Server independently verifies active membership and tenant-scoped case; salon participation and agreement version; jurisdiction declaration and separately approved applicable jurisdiction; valid consent at the required event time; approved catalog/service applicability and manufacturer provenance; professional review by a currently verified reviewer with exact scope; schema/policy versions; minimization, suppression and anti-reidentification controls; idempotent receipt and concurrency-safe processing. Browser input never establishes identity, tenant, consent, jurisdiction, provenance, review, or eligibility. No later inference backfills missing consent.

## Synthetic-only development
Until all real-data gates are approved and tested, use deterministic synthetic fixtures only. Never copy production cases, photos, notes, identifiers, or payloads into tests, notebooks, prompts, model providers, or development environments. Do not train, fine-tune, evaluate, embed, or prompt against real customer data. Synthetic fixtures must not masquerade as real records or manufacturer-approved formulas.

## Permitted outputs
After approval, only aggregate descriptive observations with cohort size, time window, applicable scope, uncertainty, limitations, and suppression explanation. Assess linkage and differencing attacks, not only row anonymity. Prohibited: personalized chemical recommendations, generated formulas, inferred ratios/doses/timing, automated diagnosis, product substitution, safety approval, and manufacturer-rule updates. Such proposals require a separate manufacturer-backed evidence program and professional/product approval.

## Required tests
- Negative eligibility matrix for every missing, denied, revoked, late, out-of-scope, expired, or invalid prerequisite.
- Reject/ignore client-supplied eligibility claims; server evidence remains authoritative.
- Deny cross-tenant access and direct learning-schema runtime access.
- Same-key ingestion is idempotent; changed payload conflicts; one case yields at most one contribution.
- Concurrent revocation, retention deletion, and ingestion preserve lock ordering.
- Inspect contribution allow-list for identifiers, free text, photo references, product quantities, and exact timestamps.
- Test cohort thresholds, rare-category suppression, small-cell and differencing attacks.
- Verify revocation removes eligible contributions and prevents prohibited re-ingestion/backfill.
- Formula generation and chemical execution remain false in every learning path.
- Model evaluation uses synthetic or separately authorized data and includes memorization/leakage and unsafe-output tests.

## Sources
Repository: AGENTS.md; docs/BACKEND_SECURITY_MODEL.md; docs/BACKEND_API_CONTRACT.md; docs/NEON_FUNCTION_DEPLOYMENT.md; docs/PWA_PRODUCT_ARCHITECTURE.md.
Official: NIST AI RMF (https://www.nist.gov/itl/ai-risk-management-framework); NIST Privacy Framework (https://www.nist.gov/privacy-framework); OWASP ASVS (https://owasp.org/www-project-application-security-verification-standard/); PostgreSQL RLS (https://www.postgresql.org/docs/current/ddl-rowsecurity.html).

## Stop and handoff
Missing manufacturer source, scope, consent, jurisdiction approval, privacy gate, reviewer credential, or reproducible test blocks learning. Report exact gate, source, synthetic fixture, SHA, and evidence. REVIEW_REQUIRED or green docs CI never authorizes data ingestion or model training.
