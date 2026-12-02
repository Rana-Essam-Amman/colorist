---
name: elgon-product-intelligence
description: Maintain an auditable, manufacturer-only Elgon product and shade catalog. Use when discovering, transcribing, reconciling, or updating Elgon product identities, shade codes, product families, packaging identifiers, developer compatibility, mixing ratios, or processing-time fields.
---

# Elgon Product Intelligence

**Skill status:** REVIEW_REQUIRED  
**Scope:** Skill 26 — manufacturer product identity and catalog intelligence only.  
**Authority:** Elgon / Pidielle manufacturer-published sources.  
**Execution status:** This skill does not approve chemical rules, generate formulas, or enable salon execution.

## 1. Mission

Build and maintain a complete, traceable inventory of Elgon professional technical products and their manufacturer-published shade/product identifiers. Capture, where explicitly published:

- Manufacturer product number / SKU / article code (keep distinct from a shade code).
- Exact product name and product-line / family.
- Exact shade code and printed shade name, when the item is a shade.
- Product type and package size.
- Developer / oxidant compatibility and strength, only where the manufacturer explicitly associates it with that product or shade family.
- Mixing ratio and processing time, only as manufacturer-published technical fields.
- Market, language, source revision, effective dates, and exact source locator.

The inventory is a product-identity and source-indexing capability. A value being present in this catalog does not make it a chemically approved rule. Skills 27–35 own scientific corroboration, diagnosis, calculation, safety, and lab validation.

## 2. Non-negotiable source policy

### 2.1 Allowed sources

Use only primary sources published or directly hosted by Elgon / Pidielle, including:

1. Official Elgon manufacturer product pages and official Elgon professional portals.
2. Official Elgon / Pidielle technical manuals, catalogues, shade charts, instruction leaflets, and product labels supplied by the manufacturer.
3. Official manufacturer documents hosted on an Elgon-controlled domain or an identifiable official manufacturer document/CDN location.
4. Written manufacturer clarification only when the original message/document, sender identity, date, and exact product/market scope are retained and independently checked.

Official entry points discovered for this skill (re-check before use; these links are discovery references, not proof that the linked content is current):

- Elgon Professional technical-product portal: https://elgoncosmetic.com/en/pages/elgon-b2b
- Elgon official product pages:
  - https://elgoncosmetic.com/en/products/moda-e-styling
  - https://elgoncosmetic.com/en/products/get-the-color
- Official Elgon document library / sales tools host: https://www.elgoncosmetic.net/

A link's domain alone is not sufficient. Confirm publisher identity, document title, product line, market, version/revision, publication context, and whether it is an actual manufacturer source.

### 2.2 Prohibited sources

Never use these to establish product identities or technical values:

- Retailers, marketplaces, wholesalers, distributor shops, salon shops, price-comparison sites, or user-generated listings.
- YouTube, social videos, influencers, forums, blogs, social posts, or AI-generated summaries.
- Search-result snippets as the sole evidence.
- Another brand's instructions or a generic industry convention.
- An old catalogue as proof of current availability without current manufacturer confirmation.
- A visually similar product, shade, packaging, or regional variant as a substitute.

Prohibited sources may not be used to fill gaps, corroborate a value, or silently resolve a conflict. Do not copy their values into the catalog.

## 3. Product identity model

Keep these entities distinct; do not collapse them into one string:

| Entity | Meaning | Required identity |
|---|---|---|
| Product line | Manufacturer's named technical range | Exact printed line name + market |
| Product | Sellable manufacturer product | Manufacturer product number/SKU when published; otherwise UNKNOWN |
| Shade | A shade within a specific product line | Exact printed shade code + exact printed name + parent product line |
| Family/series | Manufacturer-defined shade grouping | Exact manufacturer wording |
| Developer | Separate manufacturer product | Its own product identity and exact strength/label |
| Technical instruction | A product-scoped instruction | Product/line + market + exact source locator |

A shade code is not automatically a manufacturer SKU or product number. Never synthesize a product number from the shade code, barcode, page number, or internal database ID. If the manufacturer does not publish a product number, record UNKNOWN and preserve the shade code separately.

## 4. Required catalog record

For each product or shade, capture only fields supported by an allowed source:

- manufacturer: Elgon / Pidielle, exactly as identified by the source.
- market: explicit country/market scope; do not infer worldwide applicability.
- productLine: exact manufacturer spelling and punctuation.
- productName: exact product name.
- productNumber: exact manufacturer article/SKU/code, or UNKNOWN.
- shadeCode: exact printed shade code, or NOT_APPLICABLE.
- shadeName: exact printed shade name, or UNKNOWN.
- family: exact printed series/family, or UNKNOWN.
- productType: manufacturer wording, or UNKNOWN.
- packageSize: value + unit exactly as published, or UNKNOWN.
- developerCompatibility: exact named Elgon developer/oxidant products and strengths only when explicitly stated; otherwise UNKNOWN.
- mixRatio: exact ratio, direction, and applicable product scope, or UNKNOWN.
- processingTime: exact duration/range and conditions (root/lengths/toning/etc.) or UNKNOWN.
- sourceIds: one or more immutable source records.
- sourceLocator: page, table, row, section, label panel, or manufacturer URL fragment sufficient to reproduce the observation.
- sourceRevision, retrievedAt, artifactSha256 where applicable.
- verificationStatus, marketApplicabilityStatus, freshnessStatus.
- supersedes / supersededBy links where manufacturer evidence establishes a revision.

Do not insert empty strings, guessed defaults, or null values that can be mistaken for an intentional zero. Preserve explicit UNKNOWN distinctly from NOT_APPLICABLE.

## 5. Evidence and status rules

Use the repository's existing Elgon evidence registry and catalog conventions before proposing a new schema. Current known repository surfaces include:

- data/elgon/evidence/initial-registry.json
- data/elgon/italy/moda-styling.catalog.json
- data/elgon/italy/moda-styling.technical-chart.json
- data/elgon/market-applicability/jordan-moda-styling.json

These existing artifacts are not blanket approval. Re-read them at the exact current base SHA. Preserve their provenance, market, revision, review, and execution states. Do not silently upgrade an existing record's status.

Use the following distinctions:

- source_discovered: candidate manufacturer source located, not yet transcribed/verified.
- source_verified: exact claim checked against the source with reproducible locator and artifact identity.
- manufacturer_currentness_unknown: manufacturer source is authentic but current revision/availability is not established.
- market_applicability_unknown: source market does not establish applicability to the requested salon market.
- conflicted: official sources disagree or the source itself is internally inconsistent.
- unknown: source does not state the field or the evidence is insufficient.
- blocked: field cannot be used for downstream technical decisions until the named evidence gap is resolved.

For every field, record provenance at field level where possible. A product page can support a product name and package size while failing to support a processing time. Do not give the whole record a stronger status than its weakest required field.

## 6. Catalog discovery and completeness

Completeness must be measured, not asserted.

1. Enumerate the current manufacturer technical-product categories and product-line links from the official Elgon professional portal.
2. Follow every official product-line page and official downloadable catalogue / shade chart linked from it.
3. Record each source artifact's URL, title, market, language, revision/date, retrieval date, page count, and SHA-256 for downloaded files.
4. Enumerate every visible product, shade, family, developer, and auxiliary technical product in the source.
5. Reconcile the transcribed inventory against the source's declared shade/product count, where a count is published.
6. Explain all count differences (e.g. auxiliary correctors, missing/duplicated labels, non-shade items, inaccessible pages); never force the numbers to match.
7. Mark the inventory incomplete when any product family, chart page, label, regional scope, or source revision cannot be checked.
8. Keep historical/discontinued candidates separate from current products unless Elgon explicitly confirms their current status.
9. Do not use a search-engine result count or a third-party listing to claim completeness.

A product portal's family list is a discovery index, not proof that every shade or SKU has been enumerated. An official catalogue can be authentic yet outdated. Both limitations must remain visible.

## 7. Extraction and transcription protocol

For every new source:

1. Preserve the original file. Compute a cryptographic digest for downloaded documents; never edit the evidence artifact.
2. Record the official source URL, retrieval timestamp, language, market, title, publisher, revision label, and exact page count.
3. Read the actual PDF pages / product labels. Search snippets and OCR output are navigation aids only.
4. Compare OCR/transcribed text against the rendered page, especially slash/comma/decimal shade notation, percent signs, units, and small table cells.
5. Preserve source spelling, punctuation, numeric precision, and units. Do not normalize away a distinction that could change product identity or formula math.
6. For a table, capture the row/column headers and conditions as well as the cell value. A number detached from its header is not usable evidence.
7. For charts that rely on color swatches or colored dots, do not infer a numeric code or undertone mapping from an uncalibrated image. Mark the mapping UNKNOWN / BLOCKED.
8. Record a second independent transcription review for ambiguous labels, critical identifiers, or any field that may feed chemical rules.
9. If a PDF page, image, table, or gated manufacturer resource cannot be accessed clearly, record the inaccessible locator and block the affected fields. Do not substitute a retailer's copy.

## 8. Conflicts, market scope, and change control

- Never merge data from different product lines, countries, language editions, or catalogue revisions merely because names look similar.
- Keep source market and target market separate.
- Project-owner confirmation is not manufacturer confirmation. It may document an operational assumption for review, but it must not grant manufacturer evidence status or enable formulas.
- A source published for Italy does not prove that the same SKU, developer, ratio, shade range, or instructions apply in Jordan, Saudi Arabia, Palestine, Lebanon, Syria, Kuwait, or another market.
- If official Elgon sources conflict, preserve both claims and locators, mark conflicted, and block the disputed field until Elgon resolves it.
- A newer publication does not automatically supersede an older one unless product identity and revision relationship are established.
- Keep historical source artifacts immutable. Add a new source/version and explicit supersession relation rather than rewriting the old evidence.

## 9. Formula and platform safety boundary

This skill is catalog-only.

- A manufacturer product name or shade code is not a formula.
- A catalog record is not a professional approval, scientific corroboration, safety assessment, or lab result.
- Do not calculate, recommend, or execute a formula here.
- Do not infer developer strengths, ratios, timing, lift, coverage, compatibility, corrector dose, or application order.
- Do not allow a partially populated product record to become a selectable formula ingredient if the required identity and compatibility evidence are missing.
- Preserve the existing default-off formula and chemical-execution gates.
- Missing Elgon data must not stop platform navigation, diagnosis capture, or other unrelated workflows.
- The formula action must remain disabled when required evidence is absent and show the approved user-facing state: "غير متوفرة - بانتظار بيانات Elgon الرسمية".
- A data gap is not a platform outage. Return an explicit unavailable/blocked evidence result; do not crash or fabricate a fallback.

## 10. Required tests and acceptance evidence

A catalog update is not complete until the following are checked against the exact candidate SHA:

### Source and provenance tests

- Every non-UNKNOWN product name, number, family, shade code, package size, developer, ratio, and time maps to an allowed official source and exact locator.
- Every source has publisher, URL, retrieval date, market/language scope, revision status, and artifact digest where applicable.
- No retailer, marketplace, YouTube, social, forum, or third-party source is used as evidence.
- Stale or market-inapplicable evidence cannot be silently promoted to current/applicable.

### Data integrity tests

- Product numbers and shade codes are separate fields.
- Duplicate identifiers are rejected within the same manufacturer + product line + market + revision scope unless the source explicitly documents the duplication.
- Numeric values retain units and precision; percentages, volumes, grams, millilitres, ratios, and minutes are not interchangeable.
- Missing, ambiguous, conflicting, or inaccessible source values remain UNKNOWN / BLOCKED.
- Source count reconciliation reports missing, duplicate, auxiliary, and unresolved entries without silently dropping them.
- Schema validation rejects unsupported statuses, missing provenance, invalid units, and invalid source references.

### Safety / failure-path tests

- An incomplete catalog does not crash the platform or block unrelated salon workflows.
- A product with unknown product number remains identifiable only by the explicitly verified fields; it is not assigned a fabricated SKU.
- A product with unknown developer compatibility, ratio, or processing time cannot satisfy downstream formula prerequisites.
- Formula generation and chemical execution remain false/off for incomplete or unapproved evidence.
- The formula action remains disabled and displays exactly: "غير متوفرة - بانتظار بيانات Elgon الرسمية" when required Elgon data is absent.
- Conflicting sources produce a blocked result, not a best-guess selection.
- A source revision change invalidates/requires re-review of dependent records according to the existing evidence/versioning contract.

Use the repository's current schema and test commands. Do not invent a test command or claim a runtime test from static inspection. Record command, environment, exact SHA, exit status, and evidence. If the app-level disabled-state test cannot be run for this documentation-only PR, state that it is not tested here and keep it as a downstream acceptance requirement.

## 11. Current verified discovery baseline (not a complete catalog)

At the time this skill was authored, the official Elgon B2B portal exposed technical product families including:

- LUMINUANCE
- MODA&STYLING
- TONALIGHT
- GET THE COLOR
- GET THE COLOR DOLCE
- 10 MIN
- OXI-CREAM
- TONACTIVATOR
- SCALP CLEANSER
- ULTRA SILVER SHAMPOO

This is a discovery snapshot only. It is not a claim that the list is exhaustive, current in every market, or that each family has a complete SKU/shade catalog.

The official manufacturer product pages inspected for MODA&STYLING and GET THE COLOR publish family-level details and headline mixing ratios, but those pages alone do not provide a complete verified item-by-item SKU/shade inventory and do not resolve every market-specific instruction. Any product number, developer strength, or processing-time value not present in the exact applicable manufacturer source remains UNKNOWN / BLOCKED.

The repository already contains a Moda&Styling Italy catalog and technical-chart dataset, plus an evidence registry. Their recorded source revision is unknown and their review/execution states must be preserved; do not interpret their existence as current manufacturer confirmation or formula authorization.

## 12. Sources and repository authorities

### Manufacturer sources

- Elgon official professional technical-product portal: https://elgoncosmetic.com/en/pages/elgon-b2b
- Elgon official MODA&STYLING page: https://elgoncosmetic.com/en/products/moda-e-styling
- Elgon official GET THE COLOR page: https://elgoncosmetic.com/en/products/get-the-color
- Elgon / Pidielle official document host: https://www.elgoncosmetic.net/
- Example official Moda&Styling sales tool PDF: https://www.elgoncosmetic.net/public/Area%20Riservata/Documentazione/Dischi_Vendita/ENG/Moda-Styling_Inglese.pdf

### Repository authorities (read at exact current SHA)

- Agent engineering contract: https://github.com/Rana-Essam-Amman/colorist/blob/main/AGENTS.md
- PWA product architecture: https://github.com/Rana-Essam-Amman/colorist/blob/main/docs/PWA_PRODUCT_ARCHITECTURE.md
- Backend API contract: https://github.com/Rana-Essam-Amman/colorist/blob/main/docs/BACKEND_API_CONTRACT.md
- Backend security model: https://github.com/Rana-Essam-Amman/colorist/blob/main/docs/BACKEND_SECURITY_MODEL.md
- Existing Elgon evidence registry: https://github.com/Rana-Essam-Amman/colorist/blob/main/data/elgon/evidence/initial-registry.json
- Existing Elgon Moda&Styling catalog: https://github.com/Rana-Essam-Amman/colorist/blob/main/data/elgon/italy/moda-styling.catalog.json
- Existing Elgon Moda&Styling technical chart: https://github.com/Rana-Essam-Amman/colorist/blob/main/data/elgon/italy/moda-styling.technical-chart.json
- Existing Jordan market applicability record: https://github.com/Rana-Essam-Amman/colorist/blob/main/data/elgon/market-applicability/jordan-moda-styling.json

## 13. Required handoff

For each catalog batch, report:

1. Exact base and head SHA.
2. Product lines and markets examined.
3. Official source artifacts and revisions.
4. Counts: manufacturer-declared, transcribed, verified, duplicate, missing, ambiguous, and blocked.
5. Field-level UNKNOWN/BLOCKED values and their exact reason.
6. Test commands, environment, exit status, and test coverage gaps.
7. Whether catalog completeness is established (yes/no/unknown) and why.
8. Explicit statement that formula generation and chemical execution remain disabled unless separate downstream gates are approved.

Never report "all Elgon products collected" unless every current official product family and every relevant product/SKU/shade listing has been enumerated, reconciled, and independently reviewed for the target market. A partial official-source inventory must be labelled partial.
