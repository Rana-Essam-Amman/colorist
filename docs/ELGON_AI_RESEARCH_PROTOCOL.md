# Elgon multi-model research and evidence adjudication protocol

**Status:** Research intake protocol; no chemistry or formula is activated by this document.  
**Product scope:** Elgon Moda&Styling first. Other Elgon product lines are separate evidence tracks.  
**Research principle:** Ask independent AI systems to find and critique evidence; never treat model consensus as proof.

## 1. Why this protocol exists

The Colorist formula layer must be precise, explainable, source-backed, and conservative. Independent AI systems can help locate primary documents, compare technical tables, identify contradictions, and challenge assumptions. Their generated answers are **research leads**, not manufacturer evidence and not a vote.

A statement repeated by seven models is still unverified if none provides a traceable primary source. A single valid manufacturer instruction can outweigh multiple unsupported model answers. General hair-science evidence must never be silently converted into an Elgon product rule.

## 2. Research tracks

Run each track independently so that a broad answer cannot hide missing technical evidence:

1. Current Elgon Moda&Styling catalog, product identifiers, shade labels and current packaging.
2. Elgon Oxi-Cream: available concentrations/volumes, product compatibility, mixing convention and market variants.
3. Standard deposit, darkening, lift and high-lift boundaries.
4. Correctors: exact named product identities, numbered chart interpretation, neutralisation percentage denominator, intensification quantities, oxidant recalculation.
5. Grey/white hair coverage, resistant hair, natural-base proportions and limits.
6. Processing times by product, zone, oxidant and application sequence.
7. Roots, mid-lengths and ends: separate assessment and product/application boundaries.
8. Hair science: melanin, underlying pigment, oxidative dye chemistry, porosity, damage, color build-up, artificial pigment and color removal.
9. Hair history and safety: prior oxidative/direct dyes, henna/metallic salts/unknown products, scalp status, allergy alert testing and strand testing. Distinguish cosmetic manufacturer instructions from medical advice.
10. Market applicability: Italy source versus products/instructions sold in Jordan; package/INCI/technical sheet equivalence and local requirements.
11. Edge cases and failure modes: uneven canvas, banding, resistant grey, high porosity, previous black/dark artificial color, color correction, high lift, pre-lightening and re-pigmentation.
12. Cross-model adversarial review: find contradictions, unsupported assumptions, ambiguous source labels and unsafe extrapolations.

## 3. Source hierarchy

Every claim must be classified:

- **Manufacturer primary:** current Elgon manufacturer technical sheet, package insert, official catalog, official product page, or written manufacturer technical confirmation.
- **Regulatory primary:** applicable official legislation/regulator material, only for the jurisdiction and question it governs.
- **Official distributor:** useful corroboration, but not automatically equivalent to manufacturer instructions or another market.
- **Peer-reviewed / academic:** general chemistry or hair-fiber science, not an Elgon-specific mixing instruction.
- **Professional secondary:** experienced colorist education or technical publications; useful context, not manufacturer authority.
- **Inference / model synthesis:** hypothesis only; never executable.

For every source capture URL, title, publisher, access date, document revision/date, exact PDF page/table/section, and a short excerpt or faithful summary. If a source is inaccessible, say so. Never invent a citation, revision, quote, product name, or page number.

## 4. Existing known evidence and unresolved issues

The repository currently records the user-supplied 12-page Italian chart with SHA-256 `c82faa26d39bb899a59472c1e4d28e7b096998d08ed5ab4f78257a30fdb0523e`. Its embedded metadata is dated 2022-01-25, but it is not a controlled publisher revision. The catalog has 101 visually transcribed labels; this is not a current manufacturer catalog certification.

The technical chart dataset is `in_review` and `executionEnabled: false`. It transcribes the chart's 81 Oxi-Cream selector intersections, page-11 application blocks, white-hair grid and corrector tables. The current unresolved questions include:

- Current controlled revision and byte-for-byte match to the manufacturer's current chart.
- Whether Italian technical instructions and package formulation apply to Jordan-market product.
- The blank natural-base cell in the 0–40% white-hair row.
- The meaning of the current chart's numeric corrector labels 1–6 and their relationship, if any, to the named corrector swatches.
- The separate 4 g / 8 g / 12 g intensification table and its scope.
- Whether and how Oxi-Cream quantity changes when corrector is added.
- The colored-dot undertone matrix, which has no textual labels or calibrated color values.
- R / S / D markers: complete product-specific procedures, preconditions, timing and market applicability.
- Current technical documents for other Elgon lines; do not borrow their ratios/timings for Moda&Styling.
- Exact processing times and zone/application sequences for each product family and service.

Do not “resolve” any of these by majority vote, color-wheel inference, interpolation, or generic salon practice.

## 5. Required report format

Each model must return:
1. A concise executive disposition.
2. A source ledger with primary URLs, titles, publisher, revision/date, access date and exact locators.
3. Atomic claims, each linked to one or more source IDs.
4. A clear claim class: manufacturer rule, general science, regulatory requirement, professional practice, inference, or safety claim.
5. Confidence and limitations.
6. Conflicts with other known evidence and contradictions inside the source itself.
7. Missing documents or questions that only Elgon technical support / a qualified professional can resolve.
8. A strict “do not implement” list.
9. Machine-readable JSON conforming to `schemas/elgon-ai-research-report.schema.json`.

A report that has no source ledger or no precise locators is a discovery note only. An AI's self-reported confidence is not an approval status.

## 6. Cross-model adjudication workflow

1. Collect each model report as an immutable, separately identified submission. Never merge reports into one anonymous answer.
2. Validate report structure and preserve model/provider/version, generated timestamp, prompt version and raw submission checksum.
   - After JSON Schema validation, run `validateResearchReportReferences` to reject duplicate source/claim IDs, unsupported claim-source links, and conflicts that do not resolve to two known claims. This is referential-integrity validation only; it does not authenticate sources or approve claims.
3. Deduplicate source records by canonical URL plus document revision/checksum; preserve conflicting versions rather than overwriting them.
4. Normalize claims into atomic propositions. Keep each claim's scope: product line, product/SKU, source market, target market, service, hair zone, hair condition, oxidant, ratio, time and required inputs.
5. Compare model reports claim-by-claim. Record agreement, disagreement, missing citations, source conflicts and unsupported inference.
6. Independently retrieve the cited source and verify the cited passage/table. AI summaries do not substitute for reading the source.
7. Require a second independent human review for transcription and a qualified colorist/technical reviewer for professional suitability. Obtain manufacturer confirmation where the source is ambiguous or market applicability is uncertain.
8. Create a versioned evidence decision: accepted for educational display, accepted as source transcription only, professionally reviewed for a named market/scope, manufacturer-verified, rejected, or unresolved.
9. Only a separate, reviewed technical-rule release may add an executable rule. The AI report itself can never change the executable registry.

## 7. Conflict-resolution rules

- Primary manufacturer evidence wins over model synthesis and secondary advice, subject to revision and market scope.
- A current official source does not automatically override an older source unless the version/supersession is established.
- Conflicting manufacturer documents remain unresolved until the publisher confirms applicability.
- General scientific consensus may explain mechanisms but cannot specify Elgon ratios, grams, volumes, timing, or product compatibility.
- If models disagree and no primary evidence resolves the disagreement, preserve the conflict and block the affected recommendation.
- Do not average ratios, doses, processing times, or developer strengths.
- Do not use majority voting to approve safety, dosage, or market applicability.

## 8. Safety and product behavior

Until separate acceptance gates are approved, the app may:
- show source-backed catalog facts with their verification status;
- explain general hair-science concepts as education, clearly separated from brand instructions;
- collect consultation observations and outcomes under approved privacy controls;
- show that evidence is missing, conflicted, historical, or awaiting review.

The app must not:
- generate or execute a client formula;
- calculate corrector grams or developer quantity from an unresolved table;
- infer undertone-to-corrector mappings from chart dot colors;
- infer missing white-hair values;
- transfer ratios/timings across Elgon product lines;
- convert stylist outcomes or model consensus into manufacturer instructions;
- present unverified safety or allergy guidance as official.

## 9. Prompt pack — use with each AI system

Use the same master prompt in Grok, Meta AI, Gemini, Claude, ChatGPT, Perplexity and DeepSeek. Keep each result separate. Add the assigned independent review lens below; do not ask a model to imitate another model's answer.

### Master prompt

You are an independent technical research auditor supporting a professional hair-colorist software project. Research Elgon Moda&Styling first, while separately explaining relevant general hair-science mechanisms. Your job is to find verifiable evidence, identify gaps and challenge assumptions — not to invent formulas.

Hard rules:
- Search for the newest manufacturer-primary Elgon documents first. Distinguish the manufacturer from regional distributors.
- For every factual claim provide the exact source URL, title, publisher, revision/date, access date, and PDF page/table/section. If you cannot access or verify it, label it unavailable; never fabricate a citation.
- Separate manufacturer rules, regulatory requirements, peer-reviewed/general science, professional secondary advice, and inference.
- Never infer a product mixing ratio, developer strength, grams, percentage, processing time, product compatibility, corrector identity, or application sequence.
- Never convert a generic color wheel or hair-science principle into an Elgon instruction.
- Do not assume Italy instructions apply in Jordan. Compare product names, packaging, INCI, market documentation and local applicability; state what needs written manufacturer confirmation.
- Investigate and explicitly challenge: 101 versus 102 shade count; numeric corrector labels 1–6; their relation to BLUE / ANTI-RED / ORANGE / RED / VIOLET / 0/0; 4 g / 8 g / 12 g intensification values; the 0–40% grey row's blank natural-base cell; Oxi-Cream selector cells and R/S/D markers; corrector denominator and oxidant recalculation; product-line-specific ratios and processing times; high-lift and pre-lightening limits; re-pigmentation; artificial-color history; porosity/damage; allergy alert and strand-test distinction.
- Treat the supplied chart as a historical user-supplied artifact with SHA-256 c82faa26d39bb899a59472c1e4d28e7b096998d08ed5ab4f78257a30fdb0523e; its controlled revision and current CDN byte identity are not established.
- Identify contradictions, ambiguous tables, unsupported assumptions and evidence that would falsify your conclusions.
- Do not prescribe a client-specific formula. Do not output an invented “example mix”.
- Return a structured source ledger and atomic claim ledger. Include an explicit list of what must remain blocked.
- Return JSON conforming to the report contract at schemas/elgon-ai-research-report.schema.json, followed by a concise narrative. If you cannot produce valid JSON, explain why and keep the evidence ledger readable.

Research tasks:
1. Manufacturer current catalog and product line scope.
2. Oxi-Cream technical specifications and exact compatibility.
3. Shade numbering/reflection codes only where explicitly documented.
4. Corrector identity, neutralisation/intensification tables and denominators.
5. Grey coverage and resistant-grey rules.
6. Processing time and zone-specific application sequence.
7. General hair science explaining underlying pigment, oxidative dye chemistry, hair fiber condition, porosity and artificial color history — clearly marked non-Elgon-specific.
8. Safety and market applicability, with source jurisdiction.
9. A contradiction matrix against the known unresolved issues above.
10. What evidence must be requested directly from Elgon technical support.

### Independent review lenses

- **Grok:** adversarial contradiction hunt. Assume the current report may contain errors; try to falsify every formula-relevant conclusion and find primary documents that contradict it.
- **Meta AI:** manufacturer-source discovery and source provenance. Focus on official Elgon pages, technical PDFs, package inserts, product identifiers, revision history and market differences.
- **Gemini:** document/table audit. Independently transcribe and compare shade labels, page-11 technical blocks and every page-12 Oxi-Cream cell; flag ambiguous cells without filling them.
- **Claude:** safety and systems review. Identify unsafe edge cases, missing consultation inputs, hidden assumptions and requirements for a conservative block/review state.
- **ChatGPT:** cross-domain synthesis. Separate general chemistry from Elgon instructions, normalize claims, and identify what evidence is still missing.
- **Perplexity:** citation-first research. Prioritize primary manufacturer sources and trace every claim to exact page/section and current revision.
- **DeepSeek:** independent technical consistency review. Check units, denominator definitions, mass-balance implications and internal contradictions without proposing an operational mixture.

## 10. Decision rule

No formula, dose, oxidant, timing, correction mapping or chemical execution becomes active because an AI report says it is correct. Activation requires verified primary evidence, exact scope and revision, independent review, qualified professional approval, market applicability, complete tests, and a separate release decision.
