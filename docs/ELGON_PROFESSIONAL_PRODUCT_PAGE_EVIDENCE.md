# Elgon professional product-page evidence inventory

**Status:** Source-bounded transcription of official product-page statements only. Every claim remains non-executable; revision, market applicability, and qualified review are unestablished.

## Scope

This record extends the existing Elgon evidence registry for the nine non-Modа&Styling entries in the official B2B technical-product directory. It does not treat the directory description as technical instructions and does not transfer instructions between product lines.

All pages were retrieved on 2026-12-05. They are manufacturer-primary web pages, but no controlled publisher revision or market applicability is identified. The manufacturer states that ingredient lists may change and packaging is the most up-to-date reference.

## Source inventory and recorded observations

| Product | Official page | Page-level facts captured | Important boundary |
|---|---|---|---|
| LUMINUANCE | https://elgoncosmetic.com/en/products/luminuance | 50 shades; 1:1 with Oxi-Cream; 1:2 for super-highlifting; apply to dry, unwashed hair | Developer selection/time remain table-dependent |
| TONALIGHT | https://elgoncosmetic.com/en/products/tonalight | 35 shades; 1:1.5 with Tonactivator; dry, unwashed application | Tonactivator-specific; no transfer to other lines |
| GET THE COLOR | https://elgoncosmetic.com/en/products/get-the-color | 74 shades; 1:1.5 with Oxi-Cream; 1:2 high-lift | PPD-free marketing statement conflicts with p-PHENYLENEDIAMINE in the same page's INCI |
| GET THE COLOR DOLCE | https://elgoncosmetic.com/en/products/get-the-color-dolce | 54 shades; 1:1.5 with Oxi-Cream; marketed ammonia-free | Not evidence of PPD-free status |
| 10 MIN | https://elgoncosmetic.com/en/products/10min | 36 shades + Neutral; exclusive Oxi-Cream; page says preferably 20 Vol; regrowth 10 min; optional lengths/ends 5 min procedure | PPD-free badge conflicts with p-PHENYLENEDIAMINE in page INCI |
| OXI-CREAM | https://elgoncosmetic.com/en/products/oxi-cream-1 | Listed variants: 5, 10, 20, 25, 30, 35, 40 Vol | Availability is not selection guidance; ratios depend on specific use |
| TONACTIVATOR | https://elgoncosmetic.com/products/tonactivator | Listed variants: 7 and 13 Vol; exclusive use with TONALIGHT | Official page located in Italian; no market inferred |
| SCALP CLEANSER | https://elgoncosmetic.com/en/products/scalp-cleanser | Post-color rinse scalp mousse procedure | Cosmetic post-color cleansing, not color chemistry |
| ULTRA SILVER SHAMPOO | https://elgoncosmetic.com/en/products/ultra-silver-shampoo | Damp hair; leave 2–3 minutes; rinse; repeat if needed | Toning shampoo only; no color formula inference |

## Explicit conflicts

- `CNF-GET-COLOR-PPD-001`: marketing says without PPD; the same page's INCI names p-PHENYLENEDIAMINE.
- `CNF-10MIN-PPD-001`: page badge says PPD-free; the same page's INCI names p-PHENYLENEDIAMINE.

These are unresolved page-internal discrepancies, not conclusions about the currently supplied physical pack. Do not display either line as PPD-free or PPD-containing as a settled market/SKU conclusion. Obtain current package INCI and written manufacturer clarification for the exact SKU and market.

## Evidence model

- Sources are manufacturer-primary product pages with `revisionStatus: unknown`, `marketApplicability: []`, and `verificationStatus: content_verified`.
- Claims have exact page locators, `freshnessStatus: unknown`, `marketStatus: not_established`, `professionalStatus: not_reviewed`, and `executionStatus: not_executable`.
- A page statement is not a controlled technical manual, current market pack, professional review, or manufacturer confirmation of a disputed interpretation.
- No values from one line may be copied into another line.
- Do not infer operands, mass/volume basis, developer selection, timing, contraindications, patch-test rules, or safety behavior beyond the exact page text.
- Manufacturer packaging remains the latest ingredient reference where the page says ingredients may change.

## Outstanding manufacturer evidence

For every product line, obtain current controlled technical manuals/color charts and exact market packaging/SDS. Confirm revision, Jordan applicability, SKU/pack identity, complete mixing/developer/time matrices, safety/contraindication/patch-test instructions, and any discrepancies in product claims. Require qualified professional review and manufacturer representative confirmation before any promotion beyond source transcription.

## Execution boundary

`APPROVED_FOR_FORMULA_EXECUTION = false`, `formulaGenerationAllowed = false`, and `chemicalExecutionAllowed = false` remain unchanged. No formula engine, AWR, migration, production runtime, or release gate is modified.
