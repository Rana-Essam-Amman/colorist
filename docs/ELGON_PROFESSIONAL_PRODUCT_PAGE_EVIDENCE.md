# Elgon professional product-page evidence inventory

**Status:** Source-bounded transcription of official product-page statements only. Every claim remains non-executable; revision, market applicability, and qualified review are unestablished.

## Scope

This record extends the existing Elgon evidence registry for the nine non-Moda&Styling entries in the official B2B technical-product directory. It does not treat the directory description as technical instructions and does not transfer instructions between product lines.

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


## Official product-page download links followed

The following document URLs were reached by opening the download link on the corresponding official Elgon product page. CDN URLs are recorded only as linked child artifacts, not as independent discovery sources. File hashes were not computed in this review, and all revision and market applicability fields remain unknown.

| Official product page | Link target opened from that page | PDF pages | Registry relationship |
|---|---|---:|---|
| https://elgoncosmetic.com/en/products/luminuance | https://cdn.shopify.com/s/files/1/0643/9390/4380/files/Luminuance_Cartella_Colore_Fotografica_Digitale_final.pdf?v=1684331267 | 1 | `SRC-ELGON-LUMINUANCE-COLOR-CHART-PDF` linked from `SRC-ELGON-LUMINUANCE-EN-PAGE` |
| https://elgoncosmetic.com/en/products/get-the-color | https://cdn.shopify.com/s/files/1/0643/9390/4380/files/Cartella_Colore_Fotografica_DIGITALE_Get_The_Color_2022_low.pdf?v=1668436736 | 11 | `SRC-ELGON-GET-THE-COLOR-COLOR-CHART-PDF` linked from `SRC-ELGON-GET-THE-COLOR-EN-PAGE` |
| https://elgoncosmetic.com/en/products/10min | https://cdn.shopify.com/s/files/1/0643/9390/4380/files/10_MIN_Cartella_Colore_Digitale_2025_FINAL.pdf?v=1760628337 | 4 | `SRC-ELGON-10MIN-COLOR-CHART-PDF` linked from `SRC-ELGON-10MIN-EN-PAGE` |
| https://elgoncosmetic.com/en/products/tonalight | https://cdn.shopify.com/s/files/1/0643/9390/4380/files/Tonalight_Cartella_Colore_Fotografica_Digitale_FINAL.pdf?v=1672736885 | 1 | `SRC-ELGON-TONALIGHT-COLOR-CHART-PDF` linked from `SRC-ELGON-TONALIGHT-EN-PAGE` |
| https://elgoncosmetic.com/en/products/get-the-color-dolce | https://cdn.shopify.com/s/files/1/0643/9390/4380/files/Moda_Styling__Cartella_Fotografica_digitale_low.pdf?v=1662737554 | 12 | `SRC-ELGON-DOLCE-LINKED-MODA-CHART-PDF` linked from `SRC-ELGON-GET-THE-COLOR-DOLCE-EN-PAGE`; **target content identifies Moda&Styling, not Dolce** |

### GET THE COLOR DOLCE download-link discrepancy

The official GET THE COLOR DOLCE page's own chart-download link resolves to a PDF whose title and page content identify MODA&STYLING. The registry preserves the link relationship while assigning the artifact's product line according to the document itself. This PDF is **not** accepted as a GET THE COLOR DOLCE technical chart; the correct Dolce chart remains unavailable/unverified. No data may be transferred from this file to Dolce.


## Linked official color-chart claim extraction (2026-12-05)

Four product-specific chart PDFs were opened by following their download links from the corresponding official Elgon product pages. Their exact chart-level statements are now represented as separate source-backed claims in `data/elgon/evidence/initial-registry.json`. These are source transcriptions only; no technical claim has been professionally reviewed or approved for execution.

| Product | Linked chart | Captured chart-level facts | Claim count added |
|---|---|---|---:|
| LUMINUANCE | [Official linked PDF](https://cdn.shopify.com/s/files/1/0643/9390/4380/files/Luminuance_Cartella_Colore_Fotografica_Digitale_final.pdf?v=1684331267) | Four service rows with their printed ratio, developer label and time; chart's "without ammonia and without PPD" marketing statement | 5 |
| TONALIGHT | [Official linked PDF](https://cdn.shopify.com/s/files/1/0643/9390/4380/files/Tonalight_Cartella_Colore_Fotografica_Digitale_FINAL.pdf?v=1672736885) | 1:1.5 ratio; toning 5–20 minutes without heat; regrowth 20 minutes on a dry base | 3 |
| GET THE COLOR | [Official linked PDF](https://cdn.shopify.com/s/files/1/0643/9390/4380/files/Cartella_Colore_Fotografica_DIGITALE_Get_The_Color_2022_low.pdf?v=1668436736) | PPD-free marketing statement; 1:1.5 standard ratio; 1:2 high-lift ratio; 100% white-hair coverage claim | 4 |
| 10 MIN | [Official linked PDF](https://cdn.shopify.com/s/files/1/0643/9390/4380/files/10_MIN_Cartella_Colore_Digitale_2025_FINAL.pdf?v=1760628337) | 1:1 ratio; +5 minutes on 100% white hair for better coverage; warning not to mix with standard hair dyes | 3 |

The exact source locators and literal reported values are stored in the registry. PDF content was reviewed through the official page's link target, but the bytes were not downloaded into the repository during this pass; therefore the child-artifact SHA-256 fields remain null. Revision status and market applicability remain unknown for all four charts.

### Existing Moda&Styling chart link traced to the official product page

The official MODA&STYLING English product page's own "Download color chart" link was followed to the 12-page multilingual PDF. The existing `SRC-ELGON-MODA-MULTILINGUAL-LOW-PDF` record now explicitly identifies `SRC-ELGON-MODA-EN-PRODUCT-PAGE` as its parent source. The original supplied Library copy and this current linked URL have not been proven byte-identical; their digests remain separate/unknown unless independently recomputed from each exact artifact.

### PPD terminology boundary — LUMINUANCE

The LUMINUANCE chart markets the formula as without PPD. Its official product page's displayed INCI separately includes the exact ingredient name `N,N-BIS(2-HYDROXYETHYL)-P-PHENYLENEDIAMINE SULFATE`. This is recorded as a literal ingredient disclosure, not as proof that the marketing statement is false or that this ingredient is chemically equivalent to plain `p-PHENYLENEDIAMINE`. Manufacturer clarification and exact package INCI remain necessary.

### GET THE COLOR PPD conflict updated, not resolved

The GET THE COLOR linked chart also states "No PPD in the Formula". The product page's displayed INCI names `p-PHENYLENEDIAMINE`. The chart marketing statement is linked into `CNF-GET-COLOR-PPD-001`; the conflict remains unresolved, with no resolution source and no market/SKU conclusion.

### Dolce chart remains unavailable

The official GET THE COLOR DOLCE page's own chart-download link was followed and opens a 12-page document titled MODA&STYLING. The registry records the actual target as a child artifact linked from the Dolce page, but assigns the artifact's product line to Moda&Styling. It is not accepted as a Dolce chart and no data from it is transferred to Dolce.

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
