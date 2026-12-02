---
name: grey-coverage-rules
description: Govern Elgon grey/white-hair coverage claims and block natural-base fractions or pre-pigmentation rules that lack current dual-source evidence.
---

# Grey Coverage Rules

**Skill status:** REVIEW_REQUIRED  
**Scope:** Skill 33 — grey/white hair diagnosis linkage and Elgon coverage evidence.  
**Execution status:** No grey-coverage formula, Natural/N percentage, or pre-pigmentation recipe is approved.

## 1. Mission

Distinguish:
- the client's measured/estimated grey percentage and distribution;
- a manufacturer's general coverage claim;
- a product-specific application instruction;
- a formula rule for a particular percentage, target shade, and hair condition.

A marketing statement such as "up to 100% coverage" is not a guaranteed result for every client, shade, grey percentage, resistant area, or application. It cannot supply a Natural/N fraction, developer, ratio, time, or pre-pigmentation step.

## 2. Current Elgon manufacturer statements

The official MODA&STYLING page currently states that the line offers up to 100% white-hair coverage and says the colour can achieve 100% coverage even without adding the base colour.

The official 10 MIN page currently states 100% grey coverage and specifies a product-specific process: exclusive Elgon Oxi-Cream use, preferably 20 Vol for optimal coverage, application to regrowth, and 10 minutes. It also describes a separate 5-minute lengths/ends refresh instruction.

The official GET THE COLOR page describes coverage of grey/white hair but does not, in the inspected page, provide a complete universal grey-percentage formula table.

These are product-page statements, not independent proof of client-specific performance. Reconfirm currentness, market, label, and exact product before any use.

## 3. Natural / N addition

No universal Elgon Natural/N addition percentage is established by this skill.

The repository's Moda&Styling Italy technical chart contains a white-hair grid with bands 0–40%, 40–70%, and 70–100%. The 0–40% natural-base cell is blank in the supplied transcription; other cells contain fractions. The chart is marked in_review, its publisher revision is unknown, and executionEnabled=false.

Therefore:
- Natural/N fraction for 0–40% grey = UNKNOWN / BLOCKED;
- Natural/N fraction for 40–70% grey = UNKNOWN / BLOCKED pending dual-source verification and professional approval;
- Natural/N fraction for 70–100% grey = UNKNOWN / BLOCKED pending dual-source verification and professional approval;
- do not fill the blank cell by interpolation;
- do not transfer these fractions to GET THE COLOR, 10 MIN, or another Elgon family.

The exact product, target shade, grey distribution, market, developer, ratio, and time must match the applicable manufacturer source. A generic salon rule or competitor manual cannot fill a missing Elgon cell.

## 4. Pre-pigmentation

Pre-pigmentation is a separate chemical procedure, not an automatic response to high grey percentage or porous hair.

No current, applicable Elgon source in the inspected repository establishes a universal pre-pigmentation trigger, product, ratio, dose, sequence, or timing for the target product lines.

Accordingly:
- trigger threshold = UNKNOWN / BLOCKED;
- product identity = UNKNOWN / BLOCKED;
- amount / ratio = UNKNOWN / BLOCKED;
- processing time = UNKNOWN / BLOCKED;
- eligibility by target shade or porosity = UNKNOWN / BLOCKED.

Do not recommend pre-pigmentation based on an industry convention or a formula copied from another brand.

## 5. Grey diagnosis inputs

Use skill 29's zone-based diagnosis. Record:
- grey percentage range per zone;
- distribution (uniform, concentrated hairline/temples, scattered, resistant areas);
- whether the zone is fully white or mixed with pigmented strands;
- natural level only where virgin hair exists;
- previous artificial colour and chemical history;
- fibre condition and porosity evidence;
- target level/reflection and requested coverage;
- uncertainty and professional reviewer.

Grey percentage is not sufficient by itself to select a formula.

## 6. Failure conditions

Mark the proposed grey-coverage rule UNKNOWN / BLOCKED when:
- grey percentage is not recorded or is contradictory;
- the source does not cover the product line / market / target shade;
- manufacturer currentness is unknown;
- Natural/N fraction is missing or ambiguous;
- the source grid is visually ambiguous;
- the scientific source supports general hair-dye chemistry but not the exact coverage claim;
- prior colour or fibre condition is outside the evidence scope;
- allergy, scalp, or safety gate is unresolved;
- no required strand/lab validation or professional approval exists.

Do not return a "best guess" formula. Preserve the consultation and show a clear formula-unavailable state.

## 7. Dual-source verification

For every proposed coverage rule, skill 27 requires:
1. an exact official Elgon source for the named product line, shade family, market, grey range, and procedure;
2. an independent scientific source supporting the underlying chemistry or coverage proposition.

Scientific literature on hair graying explains pigmentation loss and the role of oxidative dyes; it does not establish Elgon's N percentage or guarantee a particular grey-coverage percentage. A manufacturer claim does not replace professional review or case validation.

## 8. Required tests

For future implementation, test:
- manufacturer coverage claims are stored separately from case-specific predicted results;
- "up to 100%" cannot be rendered as guaranteed 100% for every client;
- no Natural/N fraction is inferred for an empty source cell;
- the in_review white-hair grid cannot satisfy formula prerequisites;
- grey bands cannot be copied between Elgon product lines;
- no pre-pigmentation rule is selected without a manufacturer source and scientific support;
- zone-specific grey distribution is preserved;
- unknown grey diagnosis or allergy status blocks formula generation;
- blocked grey rules do not block unrelated app workflows;
- formula-unavailable Arabic message is exact.

This documentation-only PR does not implement these tests. Runtime and salon validation remain NOT_TESTED.

## 9. Sources

### Elgon manufacturer sources
- MODA&STYLING official page (coverage claim): https://elgoncosmetic.com/en/products/moda-e-styling
- 10 MIN official page (product-specific coverage and timing instructions): https://elgoncosmetic.com/en/products/10min
- GET THE COLOR official page (grey/white hair coverage statement): https://elgoncosmetic.com/en/products/get-the-color
- Repository technical chart and white-hair grid: data/elgon/italy/moda-styling.technical-chart.json (in_review; executionEnabled=false)
- Official professional portal: https://elgoncosmetic.com/en/pages/elgon-b2b

### Scientific sources
- Human Hair Graying Revisited: Principles, Misconceptions, and Key Research Frontiers: https://doi.org/10.1016/j.jid.2023.09.276
- Comprehensive review of mammalian pigmentation and hair-colouring mechanisms: https://pmc.ncbi.nlm.nih.gov/articles/PMC9953601/
- General chemistry of oxidative hair dyes: https://www.ncbi.nlm.nih.gov/books/NBK385442/

Scientific references explain pigmentation and dye chemistry; they do not supply Elgon's Natural/N fractions or pre-pigmentation recipe.

## 10. Platform safety

Formula generation, grey-coverage prediction, chemical execution, AI formula suggestions, and manufacturer-rule mutation remain disabled unless separate evidence and professional approvals are recorded.

Missing grey-coverage data must not stop consultation, diagnosis, or unrelated platform workflows. The formula action remains disabled and displays exactly:
"غير متوفرة - بانتظار بيانات Elgon الرسمية"
