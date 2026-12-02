---
name: colorist-formula-engine
description: Govern future Elgon formula resolution and calculation using manufacturer-backed, versioned, scope-matched evidence only.
---

# Colorist Formula Engine

**Skill status:** REVIEW_REQUIRED

## Mission and absolute safety boundary
A formula is a professional chemical instruction. Colorist must not invent, infer, autocomplete, extrapolate, interpolate, or statistically guess any ingredient, shade code, corrector, dose, developer strength/quantity, mixing ratio, lift, compatibility, application order, processing time, or safety instruction.

Only current, applicable Elgon/manufacturer source material whose product line, market, version, date, and claim scope are verified can authorize technical output. Salon outcomes, AI models, search results, forums, screenshots, and similar shades are not substitutes. This skill does not enable formula generation or chemical execution.

## Evidence-or-UNKNOWN / BLOCKED
Every output field must trace to an approved source claim and deterministic tested rule. Missing or ambiguous source, scope, mapping, version, reviewer, or test means the field is UNKNOWN and the operation BLOCKED. No defaults, common-practice assumptions, model output, or human memory may fill gaps.

## Current implementation boundary
Repository contract describes diagnosis preview with server-owned market/product-line evidence readiness; product-line readiness is not diagnosis-specific evidence, and diagnosis-to-claim mapping is not configured in the documented contract. Preview flags formulaGenerationAllowed and chemicalExecutionAllowed remain false. Formula-request endpoints record a structured request envelope and actual/outcome evidence; they do not generate formulas, calculate quantities, or authorize application. Separate gates and catalog/rule-set versions are required. Reconcile with current source, migrations, tests, and live deployment.

## Mandatory intake
Read AGENTS.md, docs/BACKEND_API_CONTRACT.md, docs/BACKEND_SECURITY_MODEL.md, docs/PWA_PRODUCT_ARCHITECTURE.md, docs/TENANT_WORKSPACE_AND_HISTORY.md, and the current formula/catalog registry and tests. Read installed code-verification, QA, security/privacy, and relevant manufacturer skills. Obtain current official Elgon documentation through an authorized source. Record exact title, revision/hash, market, product line, page/section, retrieval date, and approved claim scope. If it cannot be verified, do not substitute informal sources.

## Evidence model
Each claim must record immutable source reference/revision, exact product family and market, claim ID and page/section, validity/supersession, original and normalized values/units, transformation rule/test vector, reviewer identity/qualification/scope/decision/time, and catalog/rule-set version. Do not combine claims across product lines or markets unless the manufacturer explicitly establishes compatibility. Conflicts remain conflicts.

## Deterministic engine contract
A future engine requires an independently approved specification for complete diagnosis/service inputs; exact manufacturer claim for every output field; versioned diagnosis-to-claim mapping; deterministic arithmetic and units/rounding supported by the source; compatibility/exclusions/safety stops; professional review; and source withdrawal/invalidation behavior. No generative completion, nearest-neighbor formula lookup, model-generated mapping, hidden fallback, or implicit default. Provenance is field-level.

## Fail-closed workflow
Validate complete diagnosis and safety fields; resolve tenant server-provisioned market/product-line/catalog context; resolve diagnosis-specific mapping; verify reviewer credential, scope, and validity; evaluate every required field and safety rule. If any fact is missing, conflicting, expired, or out of scope, return a structured blocked result and no partial executable formula. Keep both formula and chemical execution authorization false until separate gates are explicitly approved and tested.

## Required tests
- Golden test vectors transcribed from approved manufacturer references and independently reviewed.
- Negative vectors for missing, expired, superseded, conflicting, wrong-market/product-line/scope claims.
- Property tests for units, rounding, numeric bounds, deterministic replay, and serialization.
- Mutation tests prove source/rule changes invalidate outputs.
- Client-supplied source IDs, catalog versions, reviewer status, market, or evidence status cannot override server values.
- Product-line readiness alone never satisfies diagnosis-specific mapping.
- Formula/chemical flags remain false on missing, conflict, partial, error, and success-shaped preview paths until approval.
- Synthetic diagnosis fixtures only; field-level source-to-output trace review.

## Sources
Repository: AGENTS.md; docs/BACKEND_API_CONTRACT.md; docs/BACKEND_SECURITY_MODEL.md; docs/PWA_PRODUCT_ARCHITECTURE.md.
Official: Elgon/manufacturer technical documentation for the exact product line/market (must be obtained and versioned, otherwise UNKNOWN); OWASP ASVS (https://owasp.org/www-project-application-security-verification-standard/); NIST AI RMF (https://www.nist.gov/itl/ai-risk-management-framework).

## Stop and handoff
No verified manufacturer source, diagnosis mapping, reviewer verification, deterministic vector, or approved safety policy means no formula. A recorded request or historical outcome is not a generated recommendation. Report missing claims as UNKNOWN and the operation as BLOCKED.
