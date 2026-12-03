# AWR-050–AWR-053 — Elgon Olive-Shampoo Guard

**Status:** USER-SUPPLIED / EXPERIMENTAL / NOT MANUFACTURER-APPROVED  
**Scope:** Elgon-only consultation guard. No formula, dose, timing, SKU selection, or chemical execution is authorized.

## Evidence boundary

The Instagram Reel supplied for this request was not accessible for direct verification. The Elgon official product pages inspected describe SILVER SHAMPOO and ULTRA SILVER SHAMPOO as containing violet pigment. The published SILVER SHAMPOO INCI lists ACID VIOLET 43 and does not list a blue colorant. Therefore AWR-050 is conditional on the actual INCI establishing a blue pigment; it must not claim that every violet/silver shampoo contains blue.

Official manufacturer references:
- https://elgoncosmetic.com/en/products/silver-shampoo
- https://elgoncosmetic.com/en/products/ultra-silver-shampoo

The manufacturer warns that ingredient lists may change and directs consumers to the current package. The package INCI takes precedence for a specific product unit. No unverified product or SKU is inferred.

## Rules

- **AWR-050:** When the actual ingredient declaration establishes a blue pigment and the observed hair contains yellow, flag a possible green/olive cast. Do not claim this risk when blue is absent or unverified.
- **AWR-051:** Reject violet/silver shampoo suggestions on orange or dark-yellow hair.
- **AWR-052:** Analyze the actual ingredient declaration before any shampoo suggestion. Unknown or unverified composition is UNKNOWN/BLOCKED.
- **AWR-053:** A platinum target requires pre-lightening to very pale yellow before any light correction. Shampoo is not a lightening process and cannot turn orange hair platinum.

## Runtime boundary

The guard is educational and recommendation-gating only. It does not choose an Elgon product, calculate a dose, set processing time, or authorize application. `APPROVED_FOR_FORMULA_EXECUTION` remains false. AWR-050–AWR-053 do not alter any protected AWR implementation.

## Required vectors

1. Orange hair + an ingredient fixture containing both blue and violet pigments: olive-risk warning and rejection. This is a synthetic rule test, not a claim about a currently published Elgon shampoo SKU.
2. Very pale yellow hair + a light-violet ingredient fixture with no blue pigment: educational recommendation allowed, execution still false.
3. Elgon SILVER SHAMPOO published INCI containing ACID VIOLET 43: violet detected; blue is not inferred; AWR-051 still rejects it on orange/dark-yellow hair.
4. Missing/unknown INCI: UNKNOWN/BLOCKED.
