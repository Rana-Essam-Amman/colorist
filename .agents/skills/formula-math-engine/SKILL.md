---
name: formula-math-engine
description: Perform deterministic, unit-safe arithmetic only on independently approved Elgon formula inputs; never invent ratios, quantities, zone splits, or product rules.
---

# Formula Math Engine

**Skill status:** REVIEW_REQUIRED  
**Scope:** Skill 31 — deterministic arithmetic, unit handling, and calculation validation.  
**Execution status:** Arithmetic specification only. Formula generation and chemical execution remain disabled.

## 1. Mission and boundary

This skill is a calculator, not a colourist and not a source of chemical knowledge.

It may calculate only after every ingredient and instruction has passed:
- product identity and manufacturer provenance (skill 26);
- dual-source claim verification (skill 27);
- colour/diagnosis/pigment applicability (skills 28–30);
- developer, grey coverage, and safety rules (skills 32–34);
- required professional and lab approval (skill 35).

If any prerequisite is missing, conflicted, stale, not market-applicable, or not approved, return BLOCKED. Do not fill the missing field with a default or a learned average.

## 2. Typed input contract

Every formula input must be an immutable, versioned, approved record with:
- exact Elgon manufacturer and product line;
- product identity and shade identity;
- market and current manufacturer revision;
- ingredient amount and unit;
- mixing ratio and exact ratio basis (mass, volume, or manufacturer-defined measure);
- developer product and strength;
- zone (regrowth / lengths / ends / other manufacturer-defined zone);
- application order and time, only if manufacturer-published;
- diagnosis and strand-test references;
- dual-source claim IDs and independent professional approval;
- formula version, author, reviewer, timestamp, and provenance.

Reject:
- unknown ratio basis;
- mixing of grams and millilitres without a manufacturer-supported conversion;
- a generic developer substituted for a named Elgon developer;
- an ingredient with missing identity or compatibility;
- a ratio copied from a different Elgon product line;
- a quantity chosen solely from hair length, density, or an AI estimate.

## 3. Ratio semantics

Represent a ratio as:
- colour part count;
- developer part count;
- basis and unit;
- exact manufacturer source and scope.

For an approved ratio A:B and colour quantity C in the same explicitly approved basis:
- developer quantity = C × (B / A);
- combined quantity = C + developer quantity.

These equations are arithmetic only. They do not prove that the ratio is appropriate for a client or product.

### Manufacturer observations currently available

The inspected official Elgon product pages currently publish:
- MODA&STYLING: 1:1 with Oxi-Cream; 1:2 for high-lift lighteners.
- GET THE COLOR: 1:1.5 with Oxi-Cream; 1:2 for high-lift lighteners.
- 10 MIN: exclusive use with Elgon Oxi-Cream; the page gives specific product instructions, including a 20-volume preference for coverage.

Do not turn those statements into one universal Elgon ratio. Confirm exact product, market, shade family, source revision, and technical table before use. The repository's Italy Moda&Styling technical chart is in_review, has unknown publisher revision, and has executionEnabled=false.

The public product pages state mixing ratios but do not, by themselves, establish that every ratio is to be measured by mass in grams. Therefore:
- ratio basis = UNKNOWN unless the exact manufacturer instruction defines it;
- gram-to-millilitre conversion = BLOCKED without validated product density / manufacturer conversion;
- no gram formula is executable from a ratio string alone.

## 4. Worked arithmetic — not a salon recipe

The following is a symbolic calculator test, not a recommendation for any Elgon product:

Given:
- approved colour quantity = C units;
- approved ratio = 1:R;
- ratio basis explicitly confirmed as the same unit for both parts.

Then:
- developer = C × R;
- total mixture = C × (1 + R).

Example test vectors:
- for R = 1: developer = C; total = 2C;
- for R = 1.5: developer = 1.5C; total = 2.5C;
- for R = 2: developer = 2C; total = 3C.

Do not label these outputs grams unless the manufacturer confirms mass basis. Do not convert a volume ratio into grams using an assumed density.

## 5. Precision, rounding, and scale resolution

- Preserve the exact source ratio; do not round the ratio itself.
- Calculate with decimal arithmetic, not binary floating-point approximations where avoidable.
- Keep full internal precision through all intermediate steps.
- Round only at the final weighing step, to the verified resolution of the actual calibrated scale and the manufacturer-approved tolerance.
- Record requested amount, unrounded result, rounded amount, scale resolution, and rounding delta.
- If the required quantity is below the scale's validated resolution, return BLOCKED rather than round upward/downward arbitrarily.
- Never hide a rounding delta that changes the approved ratio beyond tolerance.

No scale resolution or tolerance is assumed by this skill. Both remain UNKNOWN until equipment evidence is recorded.

## 6. Root, lengths, and ends

Treat each zone as a distinct calculation only when an applicable Elgon protocol defines:
- whether product is applied to that zone;
- exact product/mixture;
- order and timing;
- any separately specified amount or ratio.

Do not derive a universal root-versus-lengths split. Do not infer the percentage of mixture to allocate to each zone from hair length or density alone.

If Elgon defines a zone-specific application sequence but not a zone-specific amount, preserve the sequence and mark the quantity UNKNOWN. If no approved zone protocol exists, block that zone.

## 7. Scaling for length and density

Hair length, density, thickness, sectioning, and application technique can affect material consumption, but they do not supply a universal conversion factor.

A future quantity estimator may use salon-observed consumption only after:
- controlled, comparable service records exist;
- the same product and protocol are used;
- length/density categories are operationally defined;
- outliers and incomplete records are handled;
- independent professional review approves the estimator;
- the estimator is not allowed to modify ratios, ingredients, or chemical rules.

Until then, required amount = UNKNOWN. Do not infer grams from "short / medium / long" labels.

## 8. Calculation invariants

- Product identity is immutable during calculation.
- Ratio numerator/denominator and basis are explicit.
- No hidden conversion between mass and volume.
- Each zone has its own source-bound instructions.
- All ingredient amounts are non-negative and finite.
- Sum of ingredient quantities equals the reported batch total within documented precision.
- Scaling preserves the approved ratio.
- Changing the batch size cannot change the product, developer, shade, or timing.
- The calculation output is reproducible from its versioned inputs and algorithm version.
- Any changed source or diagnosis invalidates the dependent formula for re-review.

## 9. Required tests

Implement and run tests before enabling any calculator:
- exact arithmetic for ratios 1:1, 1:1.5, and 1:2 using same-basis symbolic inputs;
- property test: scaling colour input by k scales developer and total by k without changing ratio;
- reject unknown ratio basis;
- reject g/ml mixed inputs without an approved conversion;
- reject missing/blocked source claims and missing professional approval;
- reject a product/developer mismatch;
- reject negative, NaN, infinite, or out-of-range values;
- assert sum-of-parts invariant;
- verify final rounding is bounded by the calibrated scale resolution;
- ensure no arbitrary root/ends split is generated;
- ensure quantity estimator cannot change chemical instructions;
- ensure formula action remains disabled for blocked inputs while unrelated app functions remain available.

This documentation-only PR does not implement or execute those tests. Runtime and numerical implementation remain NOT_TESTED.

## 10. Sources

### Elgon manufacturer sources
- MODA&STYLING: https://elgoncosmetic.com/en/products/moda-e-styling
- GET THE COLOR: https://elgoncosmetic.com/en/products/get-the-color
- 10 MIN: https://elgoncosmetic.com/en/products/10min
- OXI-CREAM: https://elgoncosmetic.com/en/products/oxi-cream-1
- Existing repository technical chart: data/elgon/italy/moda-styling.technical-chart.json (in_review; executionEnabled=false)

### Scientific / measurement references
- NIST, SI units and measurement guidance: https://www.nist.gov/pml/owm/metric-si
- Comprehensive review of oxidative and non-oxidative hair-colouring chemistry: https://pmc.ncbi.nlm.nih.gov/articles/PMC9953601/
- Hair-fibre damage and porosity measurement study: https://pubmed.ncbi.nlm.nih.gov/18818850/

Scientific sources support unit discipline and general chemistry only. They do not supply an Elgon ratio, conversion factor, or quantity.

## 11. Platform safety

Formula generation and chemical execution remain false/off. Missing data must not crash or stop consultation, diagnosis, or unrelated salon workflows.

When a required calculation input is missing, keep the formula action disabled and show exactly:
"غير متوفرة - بانتظار بيانات Elgon الرسمية"
