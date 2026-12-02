---
name: developer-oxidant-logic
description: Gate Elgon oxidant selection by exact manufacturer product instructions and scientific evidence; never infer universal lift or grey-coverage behaviour from volume labels.
---

# Developer / Oxidant Logic

**Skill status:** REVIEW_REQUIRED  
**Scope:** Skill 32 — Elgon oxidant identity, strength, applicability, and safety gate.  
**Execution status:** No oxidant recommendation or formula execution is enabled.

## 1. Mission

Determine whether an exact Elgon oxidant is documented for an exact product line and service. The volume label alone is not a recipe.

This skill must not:
- select 10 / 20 / 30 / 40 volume from a generic salon chart;
- promise a fixed number of lift levels;
- infer grey coverage from volume alone;
- substitute a third-party developer;
- convert volume labels to peroxide percentages unless the applicable Elgon label/source states the conversion;
- infer a safe or unsafe exposure time.

## 2. Manufacturer evidence available

The official Elgon OXI-CREAM page currently lists strengths:
5 vol., 10 vol., 20 vol., 25 vol., 30 vol., 35 vol., and 40 vol.

The official 10 MIN product page states:
- use exclusively with Elgon Oxi-Cream;
- preferably 20 volumes for optimal coverage;
- apply to regrowth;
- leave for 10 minutes;
- a distinct lengths/ends refresh instruction uses a 5-minute process.

These are product-specific published statements, not a universal developer chart. The page is an Italy storefront and current market applicability must be verified before Jordan use.

The repository's Moda&Styling Italy technical chart contains a 40 Vol entry for its ultra-blonde protocol and a 1:2 ratio, but the dataset is marked in_review, publisher revision is unknown, and executionEnabled=false. It is not an approved live instruction.

## 3. Strength-by-strength evidence register

| Elgon Oxi-Cream label | What is established from current manufacturer evidence | Default decision |
|---|---|---|
| 10 Vol | Product strength is listed; no generally applicable product/use mapping is established here | UNKNOWN / BLOCKED |
| 20 Vol | Product strength is listed; 10 MIN page prefers it for that line's optimal coverage | Product-specific evidence only; not a universal recommendation |
| 30 Vol | Product strength is listed; no generally applicable product/use mapping is established here | UNKNOWN / BLOCKED |
| 40 Vol | Product strength is listed; existing Moda&Styling chart contains an in-review ultra-blonde entry | UNKNOWN / BLOCKED pending exact current source and approval |

The table intentionally does not assign generic lift counts, coverage percentages, or application conditions.

## 4. Dual-source requirement

Every chemical statement about oxidant action must have:
1. an applicable official Elgon source for the exact product, strength, market, and service; and
2. an independent scientific source supporting the same chemical proposition.

A scientific article about hydrogen peroxide or oxidative dyes does not establish that Elgon recommends a particular volume for a particular shade or client. A manufacturer page naming a volume does not by itself prove a scientific lift result or client-specific safety.

Use skill 27's field-level source record. If the two evidence legs do not support the same scoped claim, status remains UNKNOWN / BLOCKED.

## 5. What can and cannot be inferred

### Allowed general explanation

Oxidative hair-colouring and lightening systems use an oxidising agent in a chemical process. Scientific literature describes hydrogen peroxide's role in oxidative dye chemistry and natural melanin oxidation. Oxidative treatment can also alter hair-fibre structure and porosity.

### Not allowed without exact evidence

Do not infer:
- that 10 Vol always deposits only or gives zero lift;
- that 20 Vol always gives a fixed one/two-level lift;
- that 30 Vol always gives a fixed three-level lift;
- that 40 Vol always gives a fixed four-level lift;
- that a given volume guarantees grey coverage;
- that volume alone determines processing time;
- that the same volume behaves identically across Elgon product lines, bleach products, hair conditions, or markets.

These are common oversimplifications and are not accepted as Elgon instructions.

## 6. 40 Vol control

The existence of an Oxi-Cream 40 Vol product is not permission to use it.

The system must block a 40 Vol selection unless all of the following are true:
- the exact Elgon product line and service explicitly specify it in a current applicable manufacturer instruction;
- the ratio, application zone, sequence, and time are all documented for that same protocol;
- the independent scientific evidence supports the relevant chemical-risk proposition;
- the diagnosis confirms the hair history and fibre condition are within the approved scope;
- no manufacturer warning or safety exclusion applies;
- a qualified professional has reviewed and approved the case;
- any required strand/lab validation is complete.

If any item is missing, the 40 Vol option remains BLOCKED. This is a conservative product-governance gate, not a claim that every 40 Vol use is universally prohibited.

## 7. Selection decision sequence

1. Resolve exact Elgon product and market.
2. Retrieve its current label and technical instructions.
3. Confirm oxidant identity and exact strength from the manufacturer.
4. Confirm ratio and ratio basis; do not assume.
5. Confirm the use case and application zone.
6. Verify the chemical claim against independent scientific evidence.
7. Check diagnosis, prior chemical history, fibre condition, allergy warnings, and contraindications.
8. Require professional review and any mandated strand/lab validation.
9. Only then may a separate approved formula workflow consider the input.

Do not ask the model to "choose the closest volume" when the source is missing.

## 8. Required tests

For future executable logic, test:
- only strengths in the current applicable Elgon catalog can be selected;
- strength labels are not silently converted to percentages;
- a 20 Vol 10 MIN rule cannot leak into Moda&Styling or GET THE COLOR;
- 10 / 30 / 40 Vol without an exact approved protocol returns BLOCKED;
- an in_review technical-chart row cannot activate 40 Vol;
- an unapproved or third-party developer is rejected;
- missing ratio, market, time, or application zone blocks the selection;
- damaged/unknown fibre history triggers professional review;
- no fixed lift count or grey-coverage result is inferred from volume alone;
- blocked oxidant selection disables formula action but leaves unrelated workflows available.

This documentation-only PR does not implement these tests. Runtime and physical strand validation remain NOT_TESTED.

## 9. Sources

### Elgon manufacturer sources
- OXI-CREAM product page (listed strengths and general product identity): https://elgoncosmetic.com/en/products/oxi-cream-1
- 10 MIN product page (product-specific 20 Vol preference, application zones and published times): https://elgoncosmetic.com/en/products/10min
- MODA&STYLING product page: https://elgoncosmetic.com/en/products/moda-e-styling
- Official professional portal: https://elgoncosmetic.com/en/pages/elgon-b2b
- Repository chart: data/elgon/italy/moda-styling.technical-chart.json (in_review; executionEnabled=false)

### Scientific sources
- Comprehensive review of oxidative and non-oxidative hair-colouring chemistry: https://pmc.ncbi.nlm.nih.gov/articles/PMC9953601/
- General introduction to dye chemistry, including oxidative hair dyes and hydrogen peroxide developer: https://www.ncbi.nlm.nih.gov/books/NBK385442/
- Hair porosity measurement and oxidative-bleach damage study: https://pubmed.ncbi.nlm.nih.gov/18818850/

Scientific sources support general mechanisms and fibre effects; they do not supply a universal Elgon volume-to-lift table.

## 10. Platform safety

Formula generation, oxidant selection for a client, chemical execution, AI chemical prediction, and manufacturer-rule mutation remain disabled unless separate approvals are recorded.

Missing oxidant data must not stop the platform. Keep the formula action disabled and show exactly:
"غير متوفرة - بانتظار بيانات Elgon الرسمية"
