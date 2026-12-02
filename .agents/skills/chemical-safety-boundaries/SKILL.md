---
name: chemical-safety-boundaries
description: Enforce conservative chemical-service stop conditions, manufacturer-label compliance, allergy screening, and explicit BLOCKED states without inventing unsafe-mixture recipes.
---

# Chemical Safety Boundaries

**Skill status:** REVIEW_REQUIRED  
**Scope:** Skill 34 — chemical risk boundaries and stop-work governance.  
**Execution status:** Safety gate specification only; it is not medical diagnosis or a substitute for manufacturer instructions or local regulation.

## 1. Mission

Prevent an unsupported, incompatible, or potentially harmful chemical service from becoming a formula or staff work order.

The system must stop the proposed chemical action when:
- product identity or label is unknown;
- product instructions are missing, conflicting, stale, or not applicable to the market;
- the requested mixture is not explicitly permitted by the relevant manufacturer;
- product/developer compatibility is not established;
- client allergy history or scalp status raises an unresolved risk;
- prior chemical history creates an unknown compatibility risk;
- hair fibre condition is compromised or outside the tested protocol;
- a required patch/allergy test, strand test, or professional approval is missing;
- a proposed dose, ratio, oxidant, sequence, or time is guessed.

Do not attempt to repair an unsafe proposal by choosing a "milder" guessed alternative.

## 2. Hard stop conditions

Set the chemical action to BLOCKED when any of the following is true:

### Product and source
- Unverified product, shade, oxidant, or ingredient list.
- Missing current package leaflet / manufacturer instructions.
- Product line, market, or revision mismatch.
- Manufacturer sources conflict on a safety-critical ingredient or instruction.
- A retailer, video, or generic salon rule is the only evidence.

### Client and scalp
- Previous allergic reaction to the proposed dye or a relevant ingredient.
- Prior positive allergy / patch test for a relevant ingredient.
- Current concerning scalp irritation, wounds, swelling, or active symptoms.
- Relevant black henna / temporary tattoo reaction history.
- Product-specific contraindication or warning applies.
- Required manufacturer allergy test is not completed exactly as instructed.

### Hair and prior chemistry
- Unknown prior henna, metallic-salt, progressive dye, bleach, relaxer, smoothing, or other chemical history where compatibility matters.
- Hair fibre shows severe breakage, unusual weakness, or damage outside the validated protocol.
- Overlap or application sequence cannot be established.
- The requested developer, product, or chemical combination is not manufacturer-approved.

### Proposed operation
- Mixing different hair dye products or brands without explicit manufacturer permission.
- Substituting another brand's developer or lightener.
- Exceeding manufacturer time or concentration instructions.
- Reusing leftover mixed oxidative product.
- Applying a product to a zone or body area not allowed by its label.
- Any proposed formula that has missing or unapproved ingredient quantities.

## 3. No invented "burning recipes"

Do not publish lists of supposedly dangerous combinations as if the exact chemistry and risk are established when sources do not support them.

Instead, apply these rules:
- never combine products from different systems unless the exact manufacturer instruction explicitly permits it;
- never combine colour, bleach, relaxer, perm, metallic-salt, or smoothing products by inference;
- never alter developer strength, ratio, timing, pH, or application order;
- never overlap a chemical service onto a previously treated zone unless the applicable protocol explicitly permits it;
- if product history or compatibility is uncertain, block and refer for qualified professional review.

The FDA explicitly warns consumers not to mix different hair dye products because this can harm hair and scalp. That warning supports a conservative no-mixing default; it does not supply a detailed catalogue of every possible reaction.

## 4. Allergy and patch-test governance

Hair dye allergy is a real risk. PPD is a recognized hair-dye contact allergen, and other dye ingredients can also cause reactions.

Required workflow:
1. Ask and record prior reactions, relevant known allergies, prior positive tests, and black-henna history.
2. Read the current exact product package and manufacturer instructions.
3. Follow the manufacturer's specified allergy alert / patch-test protocol and timing exactly.
4. Record product, batch, test date, instructions version, result, observer, and any symptoms.
5. A positive or suspicious reaction means BLOCKED; do not apply the dye.
6. A negative test is not a guarantee of no later allergic reaction and does not override prior known allergy or a product contraindication.
7. Do not improvise a test concentration, site, timing, or procedure.
8. Do not diagnose allergy in the salon workflow; refer to an appropriate medical professional when indicated.

The FDA advises following package directions and performing a patch test before each use, with a two-day observation period in its consumer guidance. The exact product label and applicable local requirements remain essential. DermNet notes that a negative test does not guarantee no future reaction and that testing itself can sometimes induce sensitisation.

## 5. Critical official-source conflict — unresolved, global display block

The inspected official product pages show the claim and ingredient list on the same product page, not merely on two different product pages:

- **GET THE COLOR:** the English official page describes the product as "without PPD"; the INCI list displayed on that same page includes `p-PHENYLENEDIAMINE`.
- **10 MIN:** the same official page displays "PPD-FREE"; the INCI list displayed on that same page includes `p-PHENYLENEDIAMINE` and the page also says it contains phenylenediamines.

Therefore, the discrepancy cannot be explained away as a simple mix-up between GET THE COLOR and 10 MIN. The page content itself presents an internal claim/INCI conflict for each product. The available web evidence does not establish whether the claim is stale, the INCI is stale, the page combines different market/formulation data, or another explanation applies.

**Disposition: UNKNOWN / BLOCKED.** Only Elgon can resolve the product/market/batch applicability using current packaging and written manufacturer clarification.

Mandatory app rule:
- Do not display, infer, badge, filter, recommend, or otherwise represent **any Elgon product** as "PPD-free", "without PPD", or equivalent anywhere in the app until the exact product, market, current batch/package, and written Elgon clarification have been verified and approved.
- Treat PPD-free status for every Elgon product as UNKNOWN unless that exact product-specific evidence gate passes. This is a temporary global display prohibition, not a claim that every Elgon product contains PPD.
- Preserve the raw manufacturer claim and the raw INCI as separate conflicting evidence records; do not normalize one into the other.
- For GET THE COLOR and 10 MIN, status = CONFLICTED / UNKNOWN; do not permit PPD-free display.
- For all other Elgon products, status = UNKNOWN unless verified independently; do not permit PPD-free display.
- Any client with known PPD allergy or prior relevant reaction remains BLOCKED from an affected service pending qualified professional review and exact current product evidence.
- Require current market-specific package images/text, batch identification, and written Elgon clarification that explicitly addresses the ingredient list and PPD claim.
- Recheck the exact product and market before changing any status. No inference from product family, similar names, retailer listings, or older catalogues.

Sources:
- GET THE COLOR official page: https://elgoncosmetic.com/en/products/get-the-color
- 10 MIN official page: https://elgoncosmetic.com/en/products/10min
- Official professional portal: https://elgoncosmetic.com/en/pages/elgon-b2b

The same-page claim/INCI conflict is visible in the official pages cited above. This skill does not claim to know which page field is correct.

## 6. Oxidant and high-strength boundaries

The fact that Elgon sells Oxi-Cream in 10, 20, 30, and 40 Vol does not establish that each strength is suitable for every product or client.

- Do not infer fixed lift counts or coverage from volume labels.
- Do not use 40 Vol merely because it exists in the catalogue.
- Require an exact current Elgon instruction for the exact product, zone, ratio, and timing.
- Require diagnosis, scientific corroboration, professional review, and any required strand validation.
- If any prerequisite is missing, mark the proposed use BLOCKED.

This is a system authorization rule. It does not assert that every use of a high-volume oxidant is universally prohibited.

## 7. Strand test and allergy test are different

Do not confuse:
- an allergy alert / patch test, which screens for possible skin sensitivity according to the product label; and
- a hair strand test, which evaluates the likely colour result and fibre response under a controlled product-specific protocol.

Passing one does not replace the other. Neither alone proves universal safety or guarantees the final head result.

A strand-test protocol must not invent a processing time. Use the exact Elgon instructions for the product/market; if no validated instruction is available, mark the procedure UNKNOWN / BLOCKED and require professional review.

## 8. Required BLOCKED response

For a risk condition, the user-facing result must be explicit:
"هاي التركيبة خطرة - BLOCKED"

For missing Elgon product/technical evidence without a specific confirmed hazard, use the separate unavailable state:
"غير متوفرة - بانتظار بيانات Elgon الرسمية"

Do not conflate an evidence gap with a confirmed hazard, but neither may permit formula execution.

## 9. Required tests

For future implementation, test:
- previous relevant allergic reaction blocks the dye service;
- positive or suspicious patch test blocks application;
- negative patch test never guarantees safety;
- missing manufacturer instructions blocks the product;
- PPD-free marketing claim conflicts with INCI listing and remains CONFLICTED;
- no Elgon product may display PPD-free status without exact current product/market/batch package evidence plus written manufacturer clarification;
- PPD-free status is never inferred from a family-level statement, a different product, or an incomplete INCI;
- product-line/market/label mismatch blocks the rule;
- mixing different hair dye products is rejected by default;
- unsupported developer substitution is rejected;
- unknown chemical history blocks incompatible service planning;
- compromised fibre state triggers professional review;
- 40 Vol cannot be selected without an exact approved protocol;
- strand-test approval cannot satisfy allergy-test prerequisites and vice versa;
- blocked safety state prevents formula and work-order creation;
- unrelated consultation and salon workflows remain available;
- the exact Arabic BLOCKED and unavailable messages are rendered correctly.

This documentation-only PR does not implement these tests. Runtime, clinical, and salon validation remain NOT_TESTED.

## 10. Sources

### Elgon manufacturer sources
- GET THE COLOR official page and displayed product description/INCI: https://elgoncosmetic.com/en/products/get-the-color
- 10 MIN official page and displayed product description/INCI: https://elgoncosmetic.com/en/products/10min
- OXI-CREAM official page: https://elgoncosmetic.com/en/products/oxi-cream-1
- Official professional portal: https://elgoncosmetic.com/en/pages/elgon-b2b

### Scientific / regulatory safety sources
- FDA, Cosmetics Safety Q&A: Hair Dyes: https://www.fda.gov/cosmetics/resources-consumers-cosmetics/cosmetics-safety-qa-hair-dyes
- DermNet, Allergy to paraphenylenediamine: https://dermnetnz.org/topics/allergy-to-paraphenylenediamine
- Contact allergy to common ingredients in hair dyes (clinical patch-test study): https://pubmed.ncbi.nlm.nih.gov/23782356/
- COSMILE Europe, p-Phenylenediamine ingredient information and precautionary guidance: https://cosmileeurope.eu/inci/detail/10060/p-phenylenediamine/

Scientific sources support general allergen and safety facts; they do not replace Elgon package instructions or local regulatory review.

## 11. Platform safety

Formula generation, chemical execution, AI chemical prediction, and manufacturer-rule mutation remain disabled unless separate approvals are recorded.

Safety blocking must not crash or stop unrelated platform functionality. A BLOCKED formula remains unavailable and cannot be bypassed by a router, assistant, manual override, or learned prediction.
