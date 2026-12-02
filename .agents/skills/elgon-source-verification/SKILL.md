---
name: elgon-source-verification
description: Verify Elgon chemical and technical claims against both an applicable official Elgon source and an independent scientific source before any downstream formula rule can be approved.
---

# Elgon Source Verification

**Skill status:** REVIEW_REQUIRED  
**Scope:** Skill 27 — dual-source verification and evidence adjudication.  
**Authority:** Applicable Elgon / Pidielle manufacturer evidence plus independent scientific evidence.  
**Execution status:** This skill does not activate formulas, chemical execution, or manufacturer-rule mutation.

## 1. Mission and hard gate

Verify every chemical or technical claim that may influence diagnosis, product selection, formula composition, developer choice, lift, coverage, application order, timing, or safety.

A claim is eligible for downstream review only when both independent evidence legs exist:

1. **Manufacturer leg:** an authentic, applicable, exact Elgon / Pidielle product label, official product page, technical manual, catalogue, chart, or written manufacturer clarification.
2. **Scientific leg:** a relevant peer-reviewed primary study, systematic review, recognized toxicology/dermatology source, or authoritative scientific/regulatory publication that supports the same underlying scientific proposition.

If either leg is absent, inaccessible, not applicable, contradictory, stale, or too general to support the exact claim:
- claim status = UNKNOWN;
- downstream-use status = BLOCKED;
- do not include it in a selectable formula;
- do not substitute a generic industry convention, another brand's manual, retailer content, video, blog, or AI summary.

The scientific source corroborates scientific plausibility/mechanism; it does not rewrite Elgon instructions. Elgon evidence defines product-specific instructions; it does not replace independent scientific corroboration under this project's strict dual-source policy.

## 2. Scope and claim granularity

Create one claim per independently testable fact. Do not bundle a product name, ratio, oxidant, timing, lift, and coverage assertion into one claim.

Claim classes:
- identity / ingredient / concentration;
- product-to-developer compatibility;
- mixing ratio and ratio basis;
- oxidant strength and use case;
- natural level, target level, lift, and underlying pigment;
- neutralisation / tone / corrector mapping and dose;
- grey coverage / natural-base fraction / pre-pigmentation;
- application zone, sequence, and processing time;
- fibre condition, damage, porosity, and chemical interaction;
- allergy, irritation, contraindication, and exposure control.

A purely arithmetic statement derived from already approved inputs is not a new chemical fact. Its input claims must still pass this gate, and the calculation must be independently tested.

## 3. Source admissibility

### 3.1 Elgon manufacturer evidence

Accept only:
- Elgon / Pidielle official product pages;
- Elgon professional portal and official downloadable catalogues, technical charts, manuals, package leaflets, and labels;
- manufacturer-authenticated written clarification retaining sender identity, date, exact product, and market.

For every source retain publisher, canonical URL, source title, product line, product identity, market, language, revision/date, retrieval timestamp, exact page/table/label locator, immutable artifact digest where downloaded, and transcription reviewer.

A page hosted by Elgon is not automatically market-applicable. The current Elgon storefront itself states Italy-only shipping on some pages; preserve that scope and never silently convert it into Jordan-market approval.

### 3.2 Scientific evidence

Prefer:
1. systematic reviews / consensus or authoritative scientific assessments;
2. peer-reviewed human or hair-fibre studies;
3. recognized dermatology / toxicology references;
4. government regulator material for safety requirements.

Capture full citation, DOI/PMID or stable URL, publication date, study type, population/material, tested formulation/exposure, limitations, and the exact passage/table supporting the claim.

A paper about generic oxidative dyes cannot validate an Elgon-specific 1:1.5 ratio, exact shade result, processing time, or named developer compatibility. It may support only the generic chemical mechanism it actually studied.

### 3.3 Prohibited evidence

Retailers, distributors' shops, marketplaces, YouTube, social media, influencer content, forums, blogs, salon anecdotes, competitor manuals, search snippets, and AI-generated summaries are not admissible as either leg. Do not use them to fill gaps or resolve conflicts.

## 4. Claim evidence record

Every claim must carry:
- claimId and stable version;
- exact normalized statement, preserving original units and conditions;
- claim class;
- product line / product / shade / market / hair condition / application zone scope;
- Elgon source ID, exact locator, artifact digest and revision status;
- scientific source ID, exact locator and evidence type;
- separate manufacturer and scientific verdicts;
- conflict / limitation notes;
- reviewer and review date;
- status and downstream-use decision;
- dependent rules and invalidation links.

Use only these evidence states:
- SOURCE_DISCOVERED: candidate located, not yet checked.
- VERIFIED_MANUFACTURER: exact Elgon statement transcribed and located.
- VERIFIED_SCIENCE: scientific proposition independently supported.
- DUAL_SOURCE_VERIFIED: both legs support the same scoped claim with no unresolved conflict.
- PARTIAL: one leg exists or scope is incomplete.
- CONFLICTED: admissible sources materially disagree.
- STALE: source revision/currentness is unresolved.
- UNKNOWN: claim cannot be established.
- BLOCKED: downstream use is prohibited.

Only DUAL_SOURCE_VERIFIED may enter professional review. Professional review is a separate approval, not implied by dual-source verification.

## 5. Adjudication rules

1. Compare exact product line, formulation, shade, developer, concentration, market, hair condition, zone, and application conditions.
2. Do not generalize a finding from one Elgon line to another line.
3. Do not generalize from one market to another.
4. Do not treat a scientific study of a different formulation or exposure as exact validation.
5. Keep contradictory claims side by side; never average or choose the more convenient value.
6. If a manufacturer source states a value but science does not support the matching proposition, preserve the manufacturer observation as source evidence but mark the chemical rule UNKNOWN / BLOCKED.
7. If science supports a mechanism but Elgon does not publish the product-specific instruction, the product-specific instruction remains UNKNOWN / BLOCKED.
8. An owner's market attestation is not a manufacturer source and cannot satisfy the manufacturer leg.
9. A source's silence is not evidence of zero, prohibition, compatibility, or equivalence.
10. A newer source supersedes an older source only when identity and revision lineage are established.

## 6. Current Elgon evidence boundary

Official pages inspected for discovery include:
- MODA&STYLING: https://elgoncosmetic.com/en/products/moda-e-styling
- GET THE COLOR: https://elgoncosmetic.com/en/products/get-the-color
- 10 MIN: https://elgoncosmetic.com/en/products/10min
- OXI-CREAM: https://elgoncosmetic.com/en/products/oxi-cream-1
- Official professional portal: https://elgoncosmetic.com/en/pages/elgon-b2b

These pages currently expose different line-level statements. For example, MODA&STYLING publishes 1:1 with Oxi-Cream and 1:2 for high-lift lighteners; GET THE COLOR publishes 1:1.5 and 1:2 for high-lift lighteners; 10 MIN states exclusive use with Elgon Oxi-Cream and recommends 20 volume for optimal coverage, with a 10-minute regrowth process and a distinct 5-minute lengths/ends refresh instruction. OXI-CREAM lists 5, 10, 20, 25, 30, 35 and 40 volumes.

These are manufacturer-page observations, not blanket dual-source approvals, not a complete catalogue, and not automatic Jordan-market instructions. The repository's Italy Moda&Styling technical chart is marked in_review, its publisher revision is unknown, and executionEnabled is false. The Jordan applicability file is a project-owner attestation, explicitly not manufacturer confirmation, and it does not approve formula execution.

Do not copy the above examples into a live formula merely because they appear on a product page. Each exact claim still requires its own scientific evidence, scope review, and professional approval.

## 7. Scientific source register (discovery references)

Use the source only for the proposition it actually supports:
- A comprehensive review of mammalian pigmentation and hair-colouring chemistry, including oxidative versus non-oxidative dye mechanisms: https://pmc.ncbi.nlm.nih.gov/articles/PMC9953601/
- Chemical analysis of eumelanin and pheomelanin across human hair colours: https://pubmed.ncbi.nlm.nih.gov/22077870/
- Hair-fibre porosity measurement and oxidative-bleach damage study: https://pubmed.ncbi.nlm.nih.gov/18818850/
- Hair-colour wheel / colour-space analysis that cautions against universal brand-independent coding: https://doi.org/10.1002/col.22818
- PPD contact-allergy clinical reference: https://dermnetnz.org/topics/allergy-to-paraphenylenediamine
- FDA hair-dye safety precautions: https://www.fda.gov/cosmetics/resources-consumers-cosmetics/cosmetics-safety-qa-hair-dyes

These references are starting points, not proof that every claim in this skill has passed. Re-check the full article, version, limitations, and exact claim fit before assigning DUAL_SOURCE_VERIFIED.

## 8. Required tests

Run tests against the exact candidate SHA and record command, environment, exit code, and evidence:
- schema rejects a claim missing either evidence leg;
- a scientific source cannot satisfy the Elgon manufacturer leg;
- a retailer / video / competitor source cannot satisfy either leg;
- product-line, market, shade, developer, and zone mismatches fail applicability;
- generic science cannot validate a product-specific ratio or time;
- source conflict, stale revision, inaccessible locator, or missing market scope yields UNKNOWN / BLOCKED;
- formula prerequisites reject PARTIAL, CONFLICTED, STALE, UNKNOWN, and BLOCKED claims;
- only DUAL_SOURCE_VERIFIED plus independent professional approval can satisfy a technical-rule gate;
- removal or supersession of either source invalidates dependent approvals;
- evidence gaps do not crash the app or disable unrelated consultation workflows.

For a documentation-only change, do not claim that runtime gate tests passed. State that app-level enforcement remains NOT_TESTED here until executable tests are run in the implementation repository.

## 9. Platform safety and user-facing state

This skill must not activate any feature. Preserve:
- formula generation = false;
- chemical execution = false;
- AI chemical prediction = false;
- manufacturer-rule mutation = false.

When required Elgon evidence is missing, the formula action remains disabled and displays exactly:
"غير متوفرة - بانتظار بيانات Elgon الرسمية"

The rest of the platform remains available. A blocked chemical rule is a bounded feature state, not a platform outage.

## 10. Repository authorities

Read the exact current main revision of:
- AGENTS.md
- .agents/skills/elgon-product-intelligence/SKILL.md
- data/elgon/evidence/initial-registry.json
- data/elgon/italy/moda-styling.catalog.json
- data/elgon/italy/moda-styling.technical-chart.json
- data/elgon/market-applicability/jordan-moda-styling.json
- docs/PWA_PRODUCT_ARCHITECTURE.md
- docs/BACKEND_API_CONTRACT.md
- docs/BACKEND_SECURITY_MODEL.md

Never upgrade the repository's in_review / executionEnabled=false data based on this skill alone.
