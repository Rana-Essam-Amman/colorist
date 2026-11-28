# Outcome learning system — product and safety contract

Status: approved product direction; implementation contract  
Decision date: 2026-11-28

## Objective

Colorist should improve its diagnostic support and result predictions from real salon outcomes over time. Learning is a first-class product capability, not merely a service-history archive.

The system must learn from recorded observations while preserving professional control and manufacturer-rule integrity.

## What each service should capture

Capture only fields needed for service quality and learning:

- Baseline diagnosis: natural level, artificial-color history, grey percentage, zone-specific condition/porosity, and the relevant assessment fields already defined by the diagnosis workflow.
- Requested result: target depth/reflection, reference image if supplied, and feasibility assessment.
- Planned work: approved rule/catalog version, zone-specific work plan, formula snapshot if one was legitimately approved, application sequence, developer, timing, and any professional override with reason.
- Actual work: actual product/shade quantities, actual developer and strength, zone/application sequence, processing duration, deviations from plan, and who recorded the service.
- Outcome: observed level/reflection by zone, grey coverage assessment where relevant, warmth/unwanted reflect, evenness, condition assessment, client satisfaction, stylist assessment, and corrective follow-up.
- Evidence: optional before/after images only with explicit, recorded client consent; record capture date, consent scope, and retention policy.

Do not force every field when it is unknown. Distinguish not-recorded, not-applicable, and measured values. Preserve units and provenance.

## Learning stages

### Stage 1 — reliable outcome ledger

Create immutable, versioned service outcome records linked to the exact diagnosis, planned work, actual work, and rule/catalog versions. Corrections should be append-only amendments with actor, timestamp, and reason; do not overwrite history silently.

### Stage 2 — descriptive analytics

Provide transparent, aggregate reports such as:
- planned vs observed result by starting level and service type;
- root/mid-lengths/ends differences;
- expected vs actual grey coverage;
- outcome distribution and client/stylist satisfaction;
- common reasons for deviation or corrective follow-up.

Always show sample count, date range, missing-data rate, and the population represented. Suppress small cohorts to reduce re-identification risk.

### Stage 3 — decision support

Only after adequate data quality and validation, show advisory estimates such as likely outcome ranges or cases that deserve an extra strand test / professional review. Every insight must show:
- what data it used and which population it represents;
- sample size and uncertainty;
- model/ruleset version and evaluation date;
- known limitations and an abstain state when evidence is weak.

The stylist remains responsible for diagnosis and service decisions.

### Stage 4 — controlled improvement proposals

The learning system may identify candidate improvements for review. It must never directly modify:
- manufacturer mixing ratios;
- shade or corrector mappings;
- corrector or additive quantities;
- developer strength or quantity;
- lift claims;
- processing times;
- chemical compatibility or safety gates.

Any change to a technical rule requires exact source evidence, a new version, automated regression tests, qualified professional review, and explicit release approval. Historical outcome correlations are not manufacturer instructions.

## Privacy, consent, and tenant isolation

- Separate consent for service record, optional photography, and use of de-identified outcomes for product improvement.
- No secondary learning use by default without explicit opt-in.
- Respect withdrawal, deletion, export, and retention rules; record consent version and timestamp.
- Do not train on identifiable client photos or notes by default.
- Do not pool salon data across tenants unless the relevant salons have explicitly opted in and a documented aggregation/privacy review approves it.
- Enforce tenant isolation server-side; never rely on UI filtering.
- Minimize identifiers in analytics; use pseudonymous service identifiers and suppress small groups.
- Restrict access by staff role and audit access to sensitive records.

## Quality and anti-bias controls

- Track missingness, duplicate records, measurement consistency, device/lighting conditions when photos are used, and differences in stylist recording practices.
- Separate objective observations from client and stylist subjective ratings.
- Do not treat a low satisfaction score alone as proof of a technical formula failure.
- Evaluate recommendations on held-out time periods and across relevant hair starting conditions and service categories.
- Monitor drift and disable an insight when validation or data quality falls below its documented threshold.
- Never present correlation as causation or promise a guaranteed color result.

## Initial release boundary

The first implementation should deliver the outcome schema, consent-aware capture contract, immutable linkage to service snapshots, and descriptive analytics foundations. It should not ship predictive formula recommendations or automated formula adjustment.

## Acceptance criteria

- Every outcome links to the exact service, diagnosis, actual work, and rule/catalog versions where available.
- Planned and actual quantities are separate; actual work never overwrites the planned formula.
- Unknown values remain unknown; no synthetic values are inferred.
- Consent scope is explicit and independently enforceable.
- Aggregate insights display sample size and limitations.
- No learning process can write to technical-rule or formula-generation data.
