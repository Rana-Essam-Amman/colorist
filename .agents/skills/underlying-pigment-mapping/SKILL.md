---
name: underlying-pigment-mapping
description: Maintain evidence-backed underlying-pigment observations by starting level and achieved lift without inventing a universal level-to-undertone chart or Elgon corrector recipe.
---

# Underlying Pigment Mapping

**Skill status:** REVIEW_REQUIRED  
**Scope:** Skill 30 — evidence model for residual pigment by starting level and achieved lift.  
**Execution status:** Mapping and evidence governance only; no corrector, dose, formula, or lightening approval.

## 1. Mission

Determine what residual pigment is actually present after a documented lightening process, and whether an evidence-backed mapping exists for the exact hair/product conditions.

The requested "level 1–10 → underlying pigment" table is not assumed to be universal. It must be established through:
- an applicable Elgon manufacturer source for the exact product line and process;
- an independent scientific source supporting the pigment mechanism/observation;
- defined starting hair, prior colour history, achieved lift, fibre condition, and measurement method;
- repeatable controlled strand observations and professional review.

If these conditions are not met, the level entry remains UNKNOWN / BLOCKED. Do not populate a familiar salon chart from memory.

## 2. Scientific foundation

Human hair colour is influenced by eumelanin and pheomelanin. Published chemical analysis finds differing proportions of these pigments across naturally different hair colours. Oxidative lightening can alter natural melanin, while fibre condition and process conditions also change the observed result.

These findings explain why residual warmth may be observed during lightening, but they do not establish a universal sequence such as "level X always exposes orange" or an Elgon corrector/dose.

Keep separate:
- natural starting level;
- starting pigment composition (usually not directly measured in salon);
- artificial colour history;
- achieved lightness after processing;
- observed residual hue;
- measurement conditions;
- product and oxidant system.

Never infer an exact pigment composition from a visual level alone.

## 3. Mapping record contract

Each mapping observation must include:
- mappingId and immutable version;
- manufacturer, exact Elgon line/product and product revision;
- source market and target market applicability;
- starting natural level and how it was assessed;
- prior colour / bleach / chemical history;
- hair fibre condition and porosity evidence;
- exact manufacturer product instructions and source locator;
- exact oxidant identity/strength and manufacturer-approved ratio, or UNKNOWN;
- processing conditions only as manufacturer-published instructions;
- achieved level and method of measurement;
- residual hue observation under standardized lighting;
- calibrated colour measurement where available (instrument, illuminant, observer/geometry);
- strand sample identifier and replicate count;
- scientific source and exact claim it supports;
- Elgon source and exact claim it supports;
- independent reviewer, professional sign-off, date, and limitations.

A mapping row without product/market/process identity cannot be used as an Elgon rule.

## 4. Level-by-level status register

At the current inspected repository baseline, the available Elgon Moda&Styling catalogue lists shade depth labels, and its technical chart is marked in_review with executionEnabled=false. The supplied technical chart does not establish a complete, dual-source, level-by-level underlying-pigment mapping. The existing coloured undertone dots are not machine-transcribed because their colour values and legend are not sufficiently resolved.

Therefore the initial status for each requested depth is:

| Starting depth | Underlying pigment mapping | Status |
|---|---|---|
| 1 | UNKNOWN | BLOCKED |
| 2 | UNKNOWN | BLOCKED |
| 3 | UNKNOWN | BLOCKED |
| 4 | UNKNOWN | BLOCKED |
| 5 | UNKNOWN | BLOCKED |
| 6 | UNKNOWN | BLOCKED |
| 7 | UNKNOWN | BLOCKED |
| 8 | UNKNOWN | BLOCKED |
| 9 | UNKNOWN | BLOCKED |
| 10 | UNKNOWN | BLOCKED |

This is an explicit evidence-gap register, not a claim that the hair has no underlying pigment. Do not replace these values with conventional charts unless every row is independently supported by both required source legs and scoped to the exact Elgon product/process.

## 5. Residual hue versus corrective action

The observation "hair appears red/orange/yellow" is not equivalent to a validated instruction to add a named corrector.

The following must remain separate:
1. observed residual hue;
2. target hue;
3. proposed neutralising hue;
4. exact Elgon shade/corrector identity;
5. exact dose and dose basis;
6. resulting lightness and chroma;
7. fibre safety and compatibility.

A complementary-colour teaching model cannot provide product identity or dose. No correction may be proposed from this skill alone.

If Elgon's chart uses uncalibrated swatches or coloured dots, do not classify them through screenshot pixels, OCR, image-generation, or visual guesswork. Preserve the source image and mark the mapping unresolved.

## 6. Applicability and invalidation

A mapping is invalid for downstream use when:
- product line, formulation, market, or revision differs;
- starting hair is previously coloured but the record is virgin hair;
- the achieved level differs from the tested range;
- prior bleach, henna, metallic salts, or chemical history is unknown;
- fibre condition is outside the tested scope;
- source revision is stale or no longer confirmed;
- measurement lighting/instrument is missing;
- a scientific source supports only a general mechanism, not the mapped observation;
- either source leg is absent or conflicting.

Never transfer a mapping between Elgon families solely because both use a 1–10 depth scale.

## 7. Required verification and tests

For any future dataset, test:
- exactly ten depth keys exist when the product's manufacturer chart establishes a 1–10 scale;
- no depth row is auto-filled from adjacent rows or a generic chart;
- every non-UNKNOWN mapping has both Elgon and scientific source IDs;
- the Elgon source matches product, market, and revision;
- scientific evidence supports the exact pigment claim, not merely the existence of melanin;
- starting level and achieved level are distinct fields;
- prior artificial colour invalidates a natural-hair mapping unless explicitly studied;
- uncalibrated swatches cannot produce a machine-approved hue mapping;
- a mapping without professional approval cannot satisfy formula prerequisites;
- a blocked mapping cannot activate a corrector, formula, or execution control.

For this documentation-only PR, no level-specific chemical mapping is claimed as tested or approved. Dataset and runtime tests remain NOT_TESTED.

## 8. Sources

### Elgon manufacturer sources
- MODA&STYLING official product page / colour chart: https://elgoncosmetic.com/en/products/moda-e-styling
- GET THE COLOR official product page / colour chart: https://elgoncosmetic.com/en/products/get-the-color
- Official professional technical portal: https://elgoncosmetic.com/en/pages/elgon-b2b
- Existing repository technical chart: data/elgon/italy/moda-styling.technical-chart.json (in_review; executionEnabled=false)
- Existing repository catalog: data/elgon/italy/moda-styling.catalog.json (in_review)

### Scientific sources
- Chemical analysis of eumelanin and pheomelanin across human hair colours: https://pubmed.ncbi.nlm.nih.gov/22077870/
- Comprehensive review of mammalian pigmentation and hair-colouring mechanisms: https://pmc.ncbi.nlm.nih.gov/articles/PMC9953601/
- Study of hair porosity and oxidative-bleach fibre damage: https://pubmed.ncbi.nlm.nih.gov/18818850/

The scientific references support pigment biology and fibre effects. They do not publish or validate the requested Elgon-specific level 1–10 residual-pigment table. That gap remains explicit.

## 9. Platform safety

This skill must not activate formula generation, corrector selection, chemical execution, AI prediction, or manufacturer-rule mutation.

Missing mapping data must not stop diagnosis capture, consultation, or other platform workflows. The formula action remains disabled and displays exactly:
"غير متوفرة - بانتظار بيانات Elgon الرسمية"
