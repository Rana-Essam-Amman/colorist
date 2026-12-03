# AWR-140–AWR-143 — General Educational Technique Screens

**Scope:** General educational technique screens, Elgon project only. These rules are based exclusively on the user-supplied educational text. They are not Elgon manufacturer instructions, product recipes, product compatibility statements, or independent scientific verification.

## AWR-140 — Base Builder prerequisite

When the observed hair is yellow at level 8 or higher and the target finish is silver, pearl, or lilac, Base Builder must be recorded as completed before the final colour step. If it is not completed, return BLOCKED. Missing or invalid level, hue, or target data returns BLOCKED/UNKNOWN. This rule does not define Base Builder ingredients, products, ratios, amounts, or timing.

## AWR-141 — Dark corrector quantity ceiling

For unwanted red or orange only, choose the complementary hue from AWR-023:
- RED → GREEN
- ORANGE → BLUE

The qualitative maximum is one finger joint. A larger amount is REJECTED. A mismatched hue is REJECTED and the AWR-023 complementary hue is suggested. The finger-joint description is not converted into grams, percentages, product SKUs, or a formula. No product identity or dose is inferred.

## AWR-142 — Two-stage lift

For a target level of 9–10, require two distinct stages in this order:
1. LIFT
2. TONER

A missing, combined, or reversed sequence is BLOCKED. This rule does not specify lightener, developer, ratio, processing time, or any Elgon product.

## AWR-143 — Rinse screening

The supplied educational range is:
- Hair state: WET
- Oxidant concentration: 1.5%–3%
- Duration: 10–20 minutes

DRY hair or a duration above 20 minutes produces WARNING. Missing values or values outside the supplied concentration/time range return BLOCKED/UNKNOWN rather than an invented alternative. This is not an Elgon manufacturer protocol and does not establish product compatibility.

## Elgon shade-code regression

The existing Elgon parser already maps .2 = BEIGE, .7 = VIOLET, .8 = BROWN, and returns UNKNOWN for undefined level 2 or unsupported digits. Its implementation and existing tests are retained unchanged in this PR; no other-brand mapping is introduced.

## Evidence and execution boundary

The only source for AWR-140–143 is the user-provided general educational text. It is not admissible as an Elgon manufacturer source or an independent scientific source under the repository's dual-source verification policy. These rules are educational screening only.

- No other brand or salon recipe is imported.
- No Elgon SKU, formula, quantity, developer compatibility, ratio, or processing instruction is inferred.
- Existing protected AWR calculations remain unchanged.
- APPROVED_FOR_FORMULA_EXECUTION remains false.