# Learning Intelligence Contract — From Service Outcomes to Staff Guidance

Status: proposed implementation contract; no predictive or chemical recommendation release is authorized by this document  
Decision date: 2026-11-28  
Product: Colorist / initial integration: Elgon Moda & Styling

## 1. Product behavior

Colorist is an evidence-learning system. Real service outcomes enter its governed evidence pipeline; the system evaluates them, learns population-level patterns, and uses validated knowledge to help interpret a new consultation. The product is not merely a form, case archive, or formula calculator.

The intended loop is:

1. **Capture the case:** consultation diagnosis, requested result, professionally reviewed plan, actual work, and observed result are recorded as distinct, versioned artifacts.
2. **Validate the evidence:** structural integrity, linkage, units, provenance, completeness, measurement quality, duplicate/replay checks, and consent are assessed.
3. **Protect and minimize:** private salon records stay inside the tenant boundary. Only explicitly permitted, allow-listed, minimized fields may enter a separately governed learning pipeline.
4. **Build knowledge:** eligible observations are grouped into appropriate populations and summarized as descriptive evidence. The system records sample size, coverage, missingness, uncertainty, date range, and known limitations.
5. **Interpret a new case:** the request-time consultation is compared with validated knowledge using relevant attributes and compatible product/catalog versions.
6. **Return useful guidance:** staff receive relevant evidence, confidence/limitations, missing checks, and an explicit abstention when the evidence does not support an answer.
7. **Close the loop:** the actual service and observed outcome are captured and can later improve the evidence base, subject to consent and quality gates.

This loop is the product's learning brain. The brain is a governed evidence pipeline plus validated interpretation—not an unconstrained language model inventing formulas.

## 2. Three separate knowledge layers

### A. Authoritative technical knowledge

Contains manufacturer documentation, verified catalog data, approved technical rules, and their exact versions and applicability.

- Manufacturer evidence is the authority for product instructions.
- Every rule must retain source identity, version, applicability, and review status.
- Outcome observations cannot silently edit this layer.
- Unknown or ambiguous manufacturer facts remain unknown and blocked.

### B. Observed practice evidence

Contains consent-eligible, quality-checked observations about what professionals actually did and what was observed afterward.

- Planned work and actual work are separate.
- Measured values are distinguished from estimates and missing values.
- Observed outcome is distinct from client satisfaction and stylist opinion.
- Each contribution retains provenance and quality status.
- Global learning receives only the approved minimized allow-list; it never receives raw client records, names, contact details, free-text notes, photo bytes, or photo references.

### C. Validated intelligence

Contains reviewed descriptive patterns and, only after separate validation and release gates, advisory estimates.

- Every insight is versioned and traceable to its source population and evaluation.
- Insights carry sample count, population definition, date range, missingness, uncertainty, quality indicators, and limitations.
- Insights are not manufacturer instructions and are never represented as causal proof.
- A weak, sparse, incompatible, stale, or out-of-distribution match must abstain.

## 3. Evidence pipeline contract

A case may progress through these states:

- `captured`: private service artifacts exist; no learning eligibility is implied.
- `structurally_valid`: schema, units, linkage, and required artifact checks pass.
- `consent_eligible`: service-record and secondary-learning permissions are current and independently valid for the relevant jurisdiction and purpose.
- `quality_eligible`: measurements, provenance, completeness, duplicate checks, and quality thresholds pass.
- `minimized`: only the approved contribution fields remain; direct and indirect identifiers and prohibited fields are removed.
- `accepted_for_cohort`: server-side ingestion has re-checked current authorization and accepted the contribution.
- `excluded`: the case is retained privately where permitted but is not used for learning; a reason code is recorded.
- `withdrawn`: future use is stopped and downstream deletion/recalculation procedures are triggered as required.

Transitions must be explicit and auditable. Client-side flags are never sufficient authorization. Consent revocation must be checked server-side at ingestion and before future cohort recomputation.

## 4. Minimum evidence quality

Before an observation contributes to a cohort, the pipeline must verify:

- stable internal record identity and exact diagnosis/plan linkage;
- compatible schema, product line, catalog version, and rule provenance;
- valid units and physically plausible measured quantities;
- actual work recorded independently of planned work;
- outcome observation linked to zones actually worked;
- objective observations separated from subjective ratings;
- known measurement conditions where they materially affect interpretation;
- duplicate/replay and suspicious-pattern checks;
- current consent, jurisdiction eligibility, and allowed purpose;
- no prohibited identifier, raw note, image, or unapproved field in the contribution.

Unknown must remain unknown. Do not infer a missing developer, amount, timing, starting level, or result. Incomplete cases can remain in the private history but must not be silently upgraded to learning-eligible cases.

## 5. Request-time intelligence contract

A new consultation may request guidance only with a normalized, versioned context containing the relevant fields actually assessed, for example:

- service category and product/catalog version;
- starting depth and artificial-color history by zone where known;
- grey-percentage band where relevant;
- zone-specific porosity/condition and strand-test status;
- requested target depth/reflection and feasibility assessment;
- relevant safety/compatibility gates and provenance.

The interpreter must:

1. validate the request context and reject incompatible or unsafe inputs;
2. identify candidate evidence populations without exposing individual contributions;
3. require product/version and service compatibility;
4. apply minimum cohort, quality, freshness, and subgroup privacy gates;
5. compare only attributes supported by recorded evidence;
6. calculate and disclose uncertainty and missingness;
7. return an abstention reason if any mandatory gate fails.

No user-facing insight may imply that a historical case is an instruction to copy another stylist's formula.

## 6. Output contract for the employee

The eventual staff-facing result should be structured, readable, and actionable:

- **Assessment:** what the current consultation establishes and what remains unknown.
- **Relevant evidence:** a concise description of comparable population patterns, not raw cases.
- **Evidence strength:** eligible sample count, population, date range, quality/missingness, uncertainty, and limitations.
- **Professional checks:** missing measurements, strand-test requirements, zone differences, or reasons to pause for in-person assessment.
- **Recommendation status:** informational pattern, validated advisory estimate, or abstain/insufficient evidence.
- **Authority boundary:** clearly distinguish manufacturer-confirmed information from observed practice and advisory interpretation.
- **Audit trace:** insight version, evidence cohort version, catalog/rule version, and evaluation date.

The output must not invent numeric quantities or technical instructions. If the product evidence does not support a formula, developer, corrector, ratio, processing time, or lift claim, the system must say that it cannot determine it from approved evidence.

## 7. Intelligence maturity gates

### Level 0 — capture and private history
A salon can record the full service lifecycle in its own tenant. No cross-salon learning is required for this to work.

### Level 1 — trusted descriptive evidence
The system can explain what happened across sufficiently large, eligible cohorts. Global display uses the provisional minimum cohort of 20 from the Global Learning Hub architecture, with stricter rare-subgroup suppression and query/differencing protections. The threshold is not an anonymity guarantee.

### Level 2 — validated case interpretation
The system may identify comparable evidence and provide bounded advisory interpretation only after:
- pre-registered evaluation criteria and held-out time-based validation;
- external or independent professional review;
- performance, calibration, uncertainty, bias, drift, and abstention analysis;
- validation across relevant services, starting conditions, markets, and product/catalog versions;
- privacy and security approval for the actual deployed query path;
- explicit release approval and rollback capability.

### Level 3 — technical-rule change proposal
The system may prepare a human-review proposal only. It cannot write to the manufacturer catalog, technical rules, formula engine, or safety gates.

A technical-rule change still requires exact current manufacturer evidence, applicability verification, a new version, regression tests, qualified professional review, and explicit release approval.

## 8. Non-negotiable safety invariants

The learning system must never autonomously:
- create or authorize a chemical formula or service;
- infer missing Elgon shade/corrector mappings or doses;
- change mixing ratios, developer strength/quantity, processing time, lift claims, compatibility, or safety gates;
- convert correlation from salon outcomes into manufacturer instructions;
- bypass diagnosis, strand-test, scalp, or professional-review blockers.

Existing literal boundaries remain:
- formula generation: disabled;
- chemical execution: disabled;
- learning-driven technical-rule mutation: disabled.

## 9. Architecture and release prerequisites

This contract does not itself authorize a production release. The backend has been selected and provisioned as Neon Postgres with Neon Managed Auth. The current source implements server-derived identity and tenant membership, forced PostgreSQL RLS, versioned consent and revocation, retention deletion, minimized server-only trusted learning ingestion, idempotency, and withdrawal propagation. CI exercises these boundaries against disposable PostgreSQL with synthetic identities and data.

### Current learning contribution v1 capability boundary

The current trusted contribution is intentionally coarse. Its allow-listed feature set is limited to jurisdiction, service key, catalog version, starting-level band, observed calendar month, professional target-result category, and zone-evenness category; the database also records an accepted quality band and contribution version. It does **not** retain exact shade codes, formula ingredients, product quantities, developer strength, processing time, stylist identity, client identity, photos, or raw case payloads.

Consequently, a future aggregate reader over contribution v1 can support only descriptive cohort summaries over those retained dimensions. It cannot validly learn which exact shade/formula/developer produced a result, and it must never present shade-specific or formula-specific recommendations from this dataset. Any richer technical learning requires a separately versioned feature schema, explicit purpose-specific consent, salon/IP and privacy review, minimum-cohort and differencing analysis, professional governance, and independent validation before implementation or release.

**Source implementation is not production activation.** The last read-only live snapshot (2026-11-30) recorded only migrations 0001–0003; migrations 0004–0011 have not been verified as applied to live Neon. The recorded Neon Function deployment predates the later case, consent, retention, learning-ingestion, client-history, and JWT changes. Production trusted origins, real Managed Auth tenant authorization, live deletion/retention behavior, and policy approvals have not been verified. All production data and learning gates remain closed by default.

Before enabling real persistence or cross-salon ingestion:

- review and explicitly authorize the live migrations and deploy the matching Function;
- configure the exact production frontend trusted origin;
- verify real Managed Auth tokens, active/revoked membership, cross-tenant denial, and transaction-context cleanup against the deployed service;
- approve jurisdiction-specific privacy/legal basis, consent wording, retention/tombstone policy, and professional quality governance;
- complete backup/restore, deletion, incident-response, access-audit, and operational monitoring reviews;
- test inference/differencing resistance for any future aggregate query surface;
- obtain explicit release approval for each gate.

Until those production conditions are completed, the PWA has no enabled production case persistence and no production global learning ingestion. Aggregate-only insight retrieval is not yet implemented.

## 10. Acceptance criteria for the first real intelligence release

- A valid case can be traced from diagnosis through plan, actual work, and observed outcome.
- Consent and quality decisions have explicit reason codes and cannot be bypassed by the browser.
- The contribution payload is allow-listed and demonstrably excludes prohibited fields.
- A contribution cannot be ingested twice or after consent revocation.
- No tenant can read another tenant's operational or contribution-level records.
- Global responses contain aggregate insights only and disclose sample size and limitations.
- New-case interpretation can abstain and explains why.
- Manufacturer technical rules are immutable to the learning pipeline.
- Tests prove the above invariants; CI and security review pass before release.


## Jurisdiction isolation and trusted authorization

Every descriptive cohort is scoped to an exact approved jurisdiction code in addition to service, catalog version, and starting-level band. The trusted eligibility evaluator is documented in `docs/TRUSTED_LEARNING_ELIGIBILITY.md`. It requires server-sourced salon participation, current case-scoped client consent, jurisdiction approval, staff governance approval, catalog approval, and professional quality review. A later opt-in never backfills an older case; current denial or revocation excludes it.

The evaluator and domain adapter are now connected to a server ingestion boundary in source. Database-backed authorization, ingestion receipts, minimized contribution persistence, and transactional withdrawal propagation are implemented and exercised in disposable-database CI; they remain unavailable operationally until the matching live migrations, Function deployment, policy versions, and release gates are approved and verified. Aggregate-only retrieval remains unimplemented. No production learning is active.


Initial contribution time is minimized to a calendar-month bucket; exact observation timestamps are not part of the learning contribution or insight period range.
