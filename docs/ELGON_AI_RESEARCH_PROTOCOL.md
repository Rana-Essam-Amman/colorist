> Decision status: ADOPTED_INTERNAL_RULE. Decision source: INTERNAL_ENGINEERING_DECISION. This is an adopted internal decision, not an official Elgon instruction.

# Elgon single-provider research and evidence governance protocol

**Status:** Active research-intake protocol. This document does not approve chemistry, formula calculation, or chemical execution.  
**Research workspace:** Perplexity Computer with Deep Research is the single external AI research workspace for this project.  
**Engineering and verification authority:** GPT-6 coordinates repository engineering, evidence review, traceability checks, and acceptance recommendations. Human professional review and manufacturer confirmation remain separate authorities.  
**Reference market:** Italy (`IT`) is the adopted Elgon project baseline. Other markets are separate applicability comparisons and never replace the Italian baseline.

## 1. Purpose and operating model

Colorist is building one governed Elgon knowledge base and one decision system. Research must accumulate into that canonical knowledge base; it must not produce competing AI reports, parallel model opinions, or repeated summaries that lose provenance.

Use one continuing Perplexity Computer research workspace and one canonical research package. Perplexity is a research assistant, not a source of truth, manufacturer authority, professional approver, or formula engine. Its internal model routing, if any, does not create additional project research authorities.

GPT-6 is the engineering coordinator and evidence reviewer in this workflow. It must validate structure, inspect cited primary sources where accessible, identify contradictions and gaps, map accepted records to repository contracts, and reject unsupported claims. GPT-6 review does not replace a qualified colorist/technical reviewer or Elgon manufacturer confirmation.

The governing principles are:

- Primary source evidence outranks any AI-generated explanation.
- Every technical claim has traceable provenance and a defined scope.
- General hair science is not an Elgon product instruction.
- Italy remains the reference baseline; market transfer requires explicit evidence.
- Research can be incomplete, contradictory, or unresolved. Preserve that state.
- Research outputs never activate formulas or chemical execution.
- New research updates the existing canonical package; it does not create another competing package or report series.

## 2. Single-provider workflow

1. Maintain one Perplexity Computer workspace for Elgon research.
2. Keep the master mission and research instructions stable. Change the research scope only when a specific gap, new source, contradiction, product-line addition, or requested verification justifies it.
3. Ask Perplexity to update the existing canonical knowledge package and its ledgers, retaining stable IDs and prior provenance. Do not request a fresh standalone report for every research track.
4. Keep original source files, downloaded manufacturer documents, source locators, and raw research outputs as immutable evidence artifacts. A revised interpretation creates a new version or decision record; it does not silently overwrite the prior evidence.
5. Submit the unified package to the repository's quarantine intake. Validate the complete document with `schemas/elgon-research-audit-package.schema.json`, then run `validateResearchAuditPackage` for ordered schema and cross-dataset relationship validation as defined by `docs/ELGON_RESEARCH_AUDIT_PACKAGE_CONTRACT.md`.
6. Independently verify original source artifacts, exact document revisions/checksums, claim locators, and market scope. Record missing access as unavailable; never reconstruct a source from an AI summary.
7. Route formula-relevant claims for qualified professional review. Record an internal engineering decision when source meaning, revision, product identity, or market applicability is ambiguous.
8. Only a separate, reviewed technical-rule release may make a rule eligible for execution. Research intake and package validation cannot do this.

Do not run parallel research through Grok, Gemini, Claude, DeepSeek, Meta AI, or another AI service. Do not ask multiple models to vote or produce adversarial reports. Contradiction checks are performed against source documents, the existing claim ledger, deterministic validation, GPT-6 review, and qualified human review.

## 3. Research scope

Research the Elgon system comprehensively, keeping each product line and market distinct.

### 3.1 Manufacturer catalog and product identity

- All Elgon product lines in the agreed scope.
- Product names, SKUs, sizes, packaging, shade codes, shade names, families, depth and reflection labels where explicitly documented.
- Product-line membership and product-to-shade relationships.
- Current Italian manufacturer catalog and technical documents.
- Product identity changes, discontinued items, replacement products, and revision history where evidenced.

### 3.2 Product-specific technical instructions

For each product line independently, investigate only what its own sources establish:

- Compatible developer/Oxi-Cream products and strengths.
- Mixing convention and ratio.
- Standard deposit, darkening, lift and high-lift boundaries.
- Corrector identity, dosage method, denominator, and oxidant recalculation.
- Grey/white hair coverage and resistant-hair instructions.
- Processing times and application sequence.
- Root, mid-length and ends requirements.
- Pre-lightening, re-pigmentation, color removal and correction procedures.
- Product exclusions, warnings, and compatibility restrictions.

Never transfer a ratio, timing, developer strength, corrector mapping, or application procedure from one Elgon product line to another without direct evidence for that target line.

### 3.3 General hair and color science

Research the science needed for safe diagnosis and decision-making:

- Hair-fiber structure, cuticle, cortex and condition.
- Melanin, underlying pigment, level and reflect.
- Oxidative dye chemistry and artificial pigment behavior.
- Porosity, damage, color build-up and uneven canvas.
- Grey/white hair characteristics.
- Prior oxidative/direct dyes, henna, metallic salts and unknown chemical history.
- Color correction, removal, pre-lightening and re-pigmentation mechanisms.
- Limits of visual diagnosis and prediction.

Classify these as general science unless a separate Elgon manufacturer source establishes a product-specific instruction. Scientific explanation cannot create Elgon ratios, grams, timing, or compatibility rules.

### 3.4 Safety and jurisdiction

- Distinguish manufacturer cosmetic instructions from medical advice.
- Capture the source jurisdiction and product-market identity.
- Do not assume Italian packaging, formulation, technical instructions, or regulatory requirements apply to another market.
- Record allergy alert testing, strand testing, application precautions and warnings only as supported by the applicable manufacturer/regulatory source.
- Unknown or high-risk history must lead to review or abstention, not a guessed formula.

### 3.5 Professional scenarios

Maintain one scenario library with three explicit provenance classes:

1. Documented professional cases with permission and adequate provenance.
2. Manufacturer education examples with exact source locators.
3. Synthetic engineering test cases, always labelled synthetic and never represented as real client outcomes.

Cover normal, boundary, incomplete, contradictory, high-risk and unsupported cases. Each scenario must define inputs, applicable product/market scope, evidence dependencies, expected decision, reason, and test status. A scenario that lacks an approved rule must expect a review/blocked/abstention outcome, not an invented formula.

## 4. Source hierarchy and source ledger

Classify every source:

1. **Manufacturer primary:** current Elgon technical sheet, package insert, official catalog, official product page, or written manufacturer technical confirmation.
2. **Regulatory primary:** official legislation or regulator material, limited to its jurisdiction and question.
3. **Official distributor:** corroborating evidence only; not automatically manufacturer authority or equivalent to another market.
4. **Peer-reviewed / academic:** general chemistry or hair-fiber science, not an Elgon-specific mixing instruction.
5. **Professional secondary:** contextual practice evidence, not manufacturer authority.
6. **Inference / AI synthesis:** hypothesis only; never executable.

For every source, record where available:

- Stable source ID.
- Exact URL and canonical URL.
- Title, publisher, and source class.
- Market/jurisdiction and product-line scope.
- Publication/revision date and access date.
- Exact page, table, section, label, or package locator.
- Original file and checksum when a file is archived.
- Access/verification state and limitations.

If a source is inaccessible, mark it unavailable. Never invent a URL, title, revision, quote, page number, SKU, or document checksum. A search result or AI summary is not a verified source artifact.

## 5. Canonical knowledge package

Use the collections and relationship contract already defined in `docs/ELGON_RESEARCH_AUDIT_PACKAGE_CONTRACT.md` and the package-level JSON Schema at `schemas/elgon-research-audit-package.schema.json`. The schema validates required core fields while allowing additional record metadata to be preserved. Do not invent a competing package format or silently change its schema.

The canonical collections are:

- `sources`
- `productLines`
- `products`
- `shades`
- `claims`
- `rules`
- `contradictions`
- `gaps`
- `manufacturerQuestions`
- `safetyRequirements`

Maintain a unified scenario library and decision-dependency matrix alongside these collections only through repository-approved schemas/contracts. If a required schema does not yet exist, record it as a schema gap and propose a separately reviewed schema change; until then, keep the material in the research archive rather than importing unvalidated fields into the canonical package.

The research workspace should maintain a navigable master index for:

- Product lines and products.
- Shade catalog and technical tables.
- Hair science and diagnosis concepts.
- Atomic claims and their sources.
- Candidate technical rules.
- Safety requirements.
- Professional and synthetic scenarios.
- Contradictions, gaps and manufacturer questions.
- Decision dependencies and review state.

Stable IDs must survive edits. Preserve original wording, source context, uncertainty, and unrecognized source fields in the quarantine archive. When a claim changes, retain the previous version and record what changed, why, and which new evidence supports the change. Never overwrite conflicting source revisions.

Every rule candidate must remain explicitly non-executable. The current package contract requires `approved_for_formula_execution: false`; any missing or true value must fail intake.

## 6. Claim normalization and evidence decisions

Normalize each claim as one atomic proposition. Preserve all relevant scope dimensions, including:

- Product line and exact product/SKU.
- Reference/source market and intended target market.
- Service and hair zone.
- Hair condition and required diagnostic inputs.
- Developer/Oxi-Cream identity and strength, if explicitly supported.
- Ratio, denominator, quantity, timing, sequence, and exclusions, only when explicitly sourced.
- Source revision and exact locator.

Distinguish these evidence states in the research and review process:

- Discovery lead — not verified.
- Source located — source identity captured, claim not yet verified.
- Source verified — exact passage/table checked.
- Transcription reviewed — transcription independently checked against the source.
- Professionally reviewed — suitability reviewed for a named scope.
- Manufacturer confirmed — confirmation recorded with provenance.
- Rejected.
- Unresolved / blocked.

These states are not interchangeable. In particular, schema-valid, source-located, or AI-confident does not mean manufacturer-verified or approved for formula execution.

## 7. Contradictions, gaps and decision dependencies

When evidence conflicts:

1. Preserve each original source and claim.
2. Record the exact conflicting passages and their product, market, and revision scope.
3. Check whether one source formally supersedes the other; do not assume recency alone proves supersession.
4. Identify what evidence would resolve the conflict.
5. Record a manufacturer question or professional-review dependency where required.
6. Block every affected executable decision until the conflict is resolved by appropriate authority.

Do not average ratios, quantities, percentages, developer strengths, or processing times. Do not interpolate blank cells, infer color mappings from uncalibrated dots, or convert generic color theory into product instructions.

A gap is a first-class record, not a reason to guess. A decision dependency must identify the exact claims, inputs, approvals, and tests required before a downstream decision can be made.

## 8. Existing known evidence and unresolved issues

The repository records a user-supplied 12-page Italian chart with SHA-256 `c82faa26d39bb899a59472c1e4d28e7b096998d08ed5ab4f78257a30fdb0523e`. Its embedded metadata is dated 2022-01-25, but it is not established as a controlled current publisher revision. The catalog's 101 visually transcribed labels are not, by themselves, a current manufacturer catalog certification.

The technical chart dataset is `in_review` and `executionEnabled: false`. It transcribes the chart's 81 Oxi-Cream selector intersections, page-11 application blocks, white-hair grid and corrector tables. The following remain unresolved until primary evidence and review settle them:

- Current controlled revision and byte-for-byte match to the manufacturer's current chart.
- Whether Italian technical instructions and package formulation apply to products sold in other markets.
- The blank natural-base cell in the 0–40% white-hair row.
- The meaning of numeric corrector labels 1–6 and their relationship, if any, to named corrector swatches.
- The separate 4 g / 8 g / 12 g intensification table and its scope.
- Whether and how Oxi-Cream quantity changes when corrector is added.
- The colored-dot undertone matrix, which has no textual labels or calibrated color values.
- R / S / D markers: complete product-specific procedures, preconditions, timing and market applicability.
- Current technical documents for other Elgon lines; do not borrow their ratios/timings for Moda&Styling.
- Exact processing times and zone/application sequences for each product family and service.

Do not resolve these issues by AI synthesis, majority vote, color-wheel inference, interpolation, or generic salon practice.

## 9. Product behavior and hard safety boundaries

Until the relevant independent acceptance gates are approved, the app may:

- Show source-backed catalog facts with their verification status.
- Explain general hair-science concepts as education, clearly separated from brand instructions.
- Collect consultation observations and outcomes only under approved privacy and tenant controls.
- Show that evidence is missing, conflicted, historical, or awaiting review.
- Return a reasoned review-required, blocked, or insufficient-evidence decision.

The app must not:

- Generate or execute a client formula.
- Calculate corrector grams or developer quantity from an unresolved table.
- Infer undertone-to-corrector mappings from chart dot colors.
- Fill missing white-hair values.
- Transfer ratios, timings, or procedures across product lines or markets without evidence.
- Convert stylist outcomes, statistical patterns, or AI conclusions into manufacturer instructions.
- Present unverified safety or allergy guidance as official.
- Allow an AI response, package import, or schema validation to enable formula execution.

Manufacturer-backed rules remain authoritative. Statistical learning is descriptive only and must never invent, rewrite, or override manufacturer rules.

## 10. Required Perplexity deliverable

Maintain one evolving, unified knowledge package, not one report per model or a new narrative report per research track.

The deliverable must include:

1. Package-level scope, reference market `IT`, version, update timestamp, and completion state only where the current package schema supports them. If the schema has no manifest contract, record that as a schema gap instead of inventing an accepted package shape.
2. The canonical collections required by the package contract, with stable IDs and valid relationships.
3. Original source artifacts or durable source references, exact locators, and checksums where available.
4. Atomic claims classified as manufacturer rule, general science, regulatory requirement, professional practice, inference, or safety claim.
5. Product-line and market applicability boundaries.
6. A contradiction ledger and unresolved-gap ledger.
7. Manufacturer questions that cannot be resolved from accessible evidence.
8. A scenario library with provenance class and expected decision.
9. A decision-dependency matrix showing what evidence and approvals each downstream decision requires.
10. A strict list of rules and decisions that must remain disabled.

Do not submit a prose-only summary in place of the package. Do not fabricate completeness. Mark each collection and research track complete, partial, blocked, or not started with a short evidence-based reason. A missing source or unresolved manufacturer question is an explicit result, not a failed research report.

## 11. Acceptance and execution boundary

A research package may pass structural intake only when:

- Every individual dataset passes its dedicated JSON Schema.
- `validateResearchAuditPackageReferences` passes the canonical relationship, uniqueness, Italian reference-market, and non-executable rule-candidate checks.
- All source/claim links resolve and all stable identifiers are unique within their collections.
- No rule candidate is marked executable.
- Original artifacts and source claims remain quarantined until independent verification is documented.

Structural intake is not source authentication, technical correctness, professional approval, manufacturer confirmation, or formula authorization.

A technical rule can become eligible for a separately governed release only after verified primary evidence, exact product and market scope, required transcription and professional review, resolved dependencies, complete boundary/safety tests, and an explicit release decision. Formula calculation and chemical execution remain disabled until their own acceptance gates are separately approved.

The final quality target is complete traceability and coverage of the agreed bounded scenario matrix, with zero unsupported chemical rules enabled. This is not a guarantee of 100% real-world color outcome accuracy across every hair history and condition.
