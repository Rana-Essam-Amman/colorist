> Decision status: ADOPTED_INTERNAL_RULE. Decision source: CROSS_BRAND_CONSENSUS. This is an adopted internal decision, not an official Elgon instruction.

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

**Working-rule status:** ADOPTED_INTERNAL_RULE.

This section records an adopted working rule for Moda&Styling based on the two distributor sources below. It is not a current confirmation from Elgon HQ and is not verified against the current Jordan catalogue. It does not authorize official customer execution.

### Adopted grey-percentage allocation

For a target shade with a reflection:

- **0% through 40% grey, inclusive:** Natural share = 0; target-shade share = 1.
- **Above 40% through 70% grey, inclusive:** Natural share = 1/4; target-shade share = 3/4. The natural component is the natural shade code at the same level as the target.
- **Above 70% through 100% grey, inclusive:** Intensive natural share = 1/2; target-shade share = 1/2. The intensive natural component is the same level with the `00` suffix.
- When the target level is fractional, distribute both the target-shade share and the applicable natural or intensive-natural share across the adjacent levels using the same fractional-level weights, preserving the requested weighted-average level.
- Every required natural or intensive-natural output code must exist in the current Moda&Styling catalogue. If any required code is absent, return `NOT IN CATALOG`; do not substitute another code.

These are working allocations, not official Elgon percentages. They apply only to the reflection-target rule described here; the existing natural target without a reflection remains on its current engine behavior.

### Source interpretation and limitations

- The percentage source is a **distributor guide**, not current confirmation from Elgon HQ or the current Jordan catalogue.
- The original table overlaps at the 40% and 70% boundaries. Assigning the boundaries as stated above is our adopted working interpretation.
- Using ordinary natural shades above 40% through 70%, and intensive natural shades above 70%, is a logical composition of the two sources; it is not one verbatim rule quoted from a single source.
- This rule is not `VERIFIED` and does not change or enable `approved_for_formula_execution`.
- The Moda&Styling Color Manual table states the quantities with 60 ml Oxi-Cream: 0–40% grey = 1/1; 40–70% grey = 45 ml Target Shade + 15 ml Natural Shade; 70–100% grey = 30 ml Target Shade + 30 ml Natural Shade. The adopted inclusive/exclusive boundaries above are our interpretation of the overlapping source bands.
- The Silker Complex 3 Plus presentation supports mixing natural shades with fashion colours to cover white hair, and states that intensive naturals 5/00 through 10/00 are suitable for resistant white hair from 70% to 100%.

### Distributor sources

1. **Moda&Styling Color Manual**, section **COVERING GREY**. Supplied source URL: `https://static1.squarespace.com/static/521f9a0ee4b070b588434e3a/t/5e260f965ec2f06b13649336/1579552717009/Moda%26Styling+Color+Manual.pdf`.
2. **Moda&Styling Silker Complex 3 Plus presentation**: https://haircosmetica.com.au/wp-content/uploads/2021/10/ModaStyling-Silker-Complex-3-Plus-EN.pdf

The sources support this adopted working interpretation only. They do not replace current Elgon HQ confirmation, current-market catalogue verification, dual-source review, professional approval, or any required product-specific validation.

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
"غير متوفرة — يلزم الرجوع إلى بيانات Elgon الرسمية عند توفرها"
