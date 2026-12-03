# AWR-140–AWR-143 — General Educational Technique Screens

**Scope:** General educational technique screens, Elgon project only. These rules are based exclusively on the user-supplied educational text. They are not Elgon manufacturer instructions, product recipes, product compatibility statements, or independent scientific verification.

## AWR-140 — Base Builder prerequisite

When the observed hair is yellow at level 8 or higher and the target finish is silver, pearl, or lilac, Base Builder must be recorded as completed before the final colour step. If it is not completed, return BLOCKED. The current/target inputs remain numeric Elgon codes only. A numeric target code does not, by itself, prove one of the three named finish categories; for level 8+ without an established numeric target-to-finish mapping, return BLOCKED/UNKNOWN. This rule does not define Base Builder ingredients, products, ratios, amounts, or timing.

For the numeric input 5.0, the current level is 5 and the .0 reflection digit is Natural. AWR-140 is NOT_APPLICABLE because level 5 is below its level-8 threshold. A recorded Base Builder completion remains informational only and does not widen the rule. The current level/reflection facts are recorded separately; this statement does not claim that a complete commercial 5/0 shade SKU is listed.

## AWR-141 — Numeric reflection screening and quantity ceiling

AWR-141 covers unwanted reflections generally, but a numeric reflection may be mapped only when its relationship to an existing AWR-023 category is explicitly established. The explicit numeric bridges are .3 → existing AWR-023 yellow-complement path (violet corrector), .4 → orange-complement path (blue corrector), and .5 → red-complement path (green corrector). The AWR-023 implementation itself is not changed. Numeric reflection digits without an explicit AWR-023 category bridge remain BLOCKED_UNKNOWN; no mapping is inferred. The technique input contract does not accept named current-hair hues, target-finish names, or unwanted-reflection names.

The owner-supplied educational quantity ceiling is 4g:
- 3g: ALLOWED_SCREEN_ONLY.
- 4g: boundary value, ALLOWED_SCREEN_ONLY.
- Above 4g (including 5g): REJECTED.

This 4g ceiling is not an Elgon manufacturer dose, does not identify a product/SKU, and is not an executable formula. AWR-141 remains a screen only. A missing, non-positive, or invalid quantity is BLOCKED_UNKNOWN.

## AWR-142 — Two-stage lift

For a target level of 9–10, require two distinct stages in this order:
1. LIFT
2. TONER

A missing, combined, or reversed sequence is BLOCKED. This rule does not specify lightener, developer, ratio, processing time, or any Elgon product. For a MIXING target, each shade code is retained as a separate component; an applicable level-9 component still requires the two-stage sequence.

## AWR-143 — Rinse screening

The supplied educational range is:
- Hair state: WET
- Oxidant concentration: 1.5%–3%
- Duration: 10–20 minutes

DRY hair or a duration above 20 minutes produces WARNING. Missing values or values outside the supplied concentration/time range return BLOCKED/UNKNOWN rather than an invented alternative. This is not an Elgon manufacturer protocol and does not establish product compatibility.

## Elgon shade-code regression

The existing Elgon parser and catalog remain authoritative for Moda&Styling code identity. Verified target components used by the current scenario are 8.3 (catalog 8/3) and 9.1 (catalog 9/1); the MIXING target keeps both components separate and validates each independently. No unlisted code such as 9.21 is accepted by inference. The current hair 5.0 is interpreted as level 5 plus reflection digit 0 (Natural), based on the separately documented level and reflection scales; this does not assert that a full 5/0 product SKU exists.

## Evidence and execution boundary

The only source for AWR-140–AWR-143 is the user-provided general educational text. It is not admissible as an Elgon manufacturer source or an independent scientific source under the repository's dual-source verification policy. These rules are educational screening only.

- No other brand or salon recipe is imported.
- No Elgon SKU, formula, quantity, developer compatibility, ratio, or processing instruction is inferred.
- Existing protected AWR calculations remain unchanged.
- APPROVED_FOR_FORMULA_EXECUTION remains false.
