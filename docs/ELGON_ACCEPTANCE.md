# Elgon Moda & Styling 125 ml — Acceptance Gates

Status: Open. No production formula engine is approved yet.

## Authority decision
- The canonical product catalog for the first Elgon implementation is the **Italian Elgon manufacturer source**: https://elgoncosmetic.com/products/moda-e-styling
- Its linked Italian photographic color chart is the canonical catalog artifact: https://cdn.shopify.com/s/files/1/0643/9390/4380/files/Moda_Styling_Cartella_Colore_Fotografica_Digitale_new_FINAL.pdf?v=1672736722
- The Italian manufacturer page currently states 101 nuances, 125 ml, 1:1 standard mixing, and 1:2 for super-lighteners.
- Canadian or other regional distributor catalogs are comparison evidence only and must not be merged into the canonical catalog without explicit manufacturer confirmation.
- This decision establishes catalog authority; it does not automatically establish that every technical rule applies to products sold in Jordan or to every package revision.

## Gate 1 — Source-of-truth catalog
- Download and archive the exact Italian chart artifact; record retrieval date and file checksum.
- Verify every shade code, displayed name, family, depth, reflection, and product-line membership against the chart.
- Reconcile the chart's actual shade entries with the manufacturer's stated count of 101; document any non-shade items and counting convention.
- Verify corrector names and current product packaging. Do not assume a generic color-wheel name maps directly to a product SKU.
- Record source URL/document title, revision/date if available, chart page/locator, and verification status for every shade.
- Do not mark the catalog complete until every entry is accounted for and independently reviewed.

## Gate 2 — Manufacturer technical rules
Verify from current Elgon manufacturer instructions:
- Standard shade mixing ratio and compatible Oxi-Cream strengths.
- High-lift shade mixing ratio, supported strengths, application restrictions, and expected lift.
- Corrector dosage method and oxidant calculation.
- Processing time by shade family and oxidant.
- Grey coverage instructions, resistant-grey guidance, and any additive compatibility.
- Allergy alert test, strand test, application, and rinse instructions.
- Product-specific exclusions and contraindications.
- Treat older manuals and distributor materials as supporting evidence only unless current applicability is confirmed.

## Gate 3 — Deterministic formula math
- Use decimal-safe arithmetic (integer milligrams or decimal library), not floating-point rounding as a source of truth.
- Explicitly define whether ratios are color:oxidant or another convention.
- Preserve the requested target mass and show any rounding remainder.
- Round display quantities to a documented increment only after calculation.
- Validate non-negative quantities, compatible products, and exact mass balance within tolerance.
- Never invent a corrector quantity where the manufacturer schedule is absent.

## Gate 4 — Consultation and safety
- Capture natural level, artificial color history, henna/metallic salts/unknown products, hair condition, porosity, grey percentage, scalp status, and prior reactions.
- High-risk or unknown history routes to a blocked/review-required state, not a generated lift formula.
- Distinguish a strand test from an allergy alert test; neither is silently marked complete.
- Record professional override with reason and audit event; do not allow override of hard safety blocks.

## Gate 5 — Root and lengths/ends
- Each zone has its own assessment, target, product, oxidant, ratio, and application plan.
- Prevent accidental reuse of root oxidant or formula for lengths/ends.
- Require an explicit overlap/application plan and timing review.

## Gate 6 — Verification
- Unit tests for every rule and boundary.
- Property tests for mass balance and scaling.
- Integration tests for catalog/rule version compatibility.
- E2E tests for safe, review-required, and blocked journeys.
- Independent professional review before production use.

## Release rule
No formula recommendation may be labelled manufacturer-approved unless its exact rule is supported by current manufacturer documentation and reviewed. Unsupported stylist heuristics remain disabled or clearly labelled as unverified educational notes.
