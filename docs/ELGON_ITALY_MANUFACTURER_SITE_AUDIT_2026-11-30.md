# Elgon Italy manufacturer-site evidence snapshot

- Snapshot date: 2026-11-30
- Scope: first-party Elgon / Pidielle product pages on `elgoncosmetic.com`
- Primary market represented by the site: Italy (the site states Italian domestic delivery in its terms)
- Evidence class: `MANUFACTURER_SITE_PRODUCT_PAGE`
- Rule activation: **NONE**. This document records published product-page claims; it does not approve formulas, chemical rules, market equivalence, or product compatibility.

## Source authority and limitations

The site's Terms and Conditions identify **Pidielle S.p.A.** as the site owner/seller, with its registered address in Nerviano, Italy:
https://elgoncosmetic.com/policies/terms-of-service

The product pages are first-party manufacturer/brand sources. They are not substitutes for current technical manuals, package labels, SDS, or written market-authorization statements. The site says ingredient lists may change and directs users to the product packaging for the most up-to-date ingredient list. It also warns that displayed product images/colours may differ from the real product.

The snapshot date records when this audit was performed; it is not a manufacturer revision date. No controlled revision/date was identified on the product pages. Recheck before every production import.

## Product-family inventory

Counts below are the counts **stated by the individual product pages**. They are not independently enumerated catalog counts and must not be treated as complete shade catalogs.

| Product line | First-party page claims captured | Mixing / use claims shown on page | Import disposition |
|---|---|---|---|
| Moda&Styling | Permanent high-intensity oxidative colour; 101 nuances; 125 ml | 1:1 with Oxi-Cream; 1:2 for super-lighteners; page says apply to dry, unwashed hair and refers to a table below | Existing Italy catalog remains `in_review`; no technical rule activation |
| Tonalight | Ammonia-free demi-permanent oxidative cream; 35 nuances; 100 ml | 1:1.5 with Tonactivator; page says apply to dry, unwashed hair and refers to a table below | Separate product line; no cross-line rule reuse |
| 10 MIN | Permanent colour; 36 nuances + Neutral; 100 ml | Page says use only with Elgon Oxi-Cream, preferably 20 Vol for coverage; regrowth application 10 min; optional lengths/ends with equal part Neutral and 5 min after adding Oxi-Cream 20 Vol | Product-specific instructions only; page does not establish a complete executable mixing contract |
| Get The Color | Permanent professional cream; 74 nuances; 100 ml | 1:1.5 with Oxi-Cream; 1:2 for super-lighteners; dry, unwashed hair | PPD claim conflict below blocks any PPD-free classification |
| Get The Color Dolce | Permanent oxidative cream, described as ammonia-free; 54 nuances; 100 ml | 1:1.5 with Oxi-Cream; dry, unwashed hair | Separate product line; no cross-line rule reuse |
| Luminuance | Permanent oil colour, described as ammonia-free and PPD-free; 50 nuances; 60 ml x 3 | 1:1 with Oxi-Cream; 1:2 for super-lighteners; dry, unwashed hair | Separate product line; PPD claim requires ingredient/label interpretation; no activation |
| I \\| LIGHT | Direct colour; 13 colour shades + 3 filters (16 total); 100 ml and 200 ml | Ready to use/no activator; apply to wet, towel-dried hair; 5–30 minutes depending on shade; page states gradual fading within 3–15 washes | Direct-colour family; page was accessed in the official English locale; preserve locale metadata |

### Oxidant products and explicit compatibility claims

The official Italian Haircolor collection lists eight products: the six oxidative colour families above plus OXI-CREAM and TONACTIVATOR. I | LIGHT is a direct-colour product listed separately from the Haircolor collection.

| Oxidant product | First-party page claims | Explicit compatibility boundary captured |
|---|---|---|
| OXI-CREAM | Professional oxidant cream; listed volumes: 5, 10, 20, 25, 30, 35, 40 Vol | Its page says it is mixed with cream colours or lightening powders according to each product's specific instructions and mixing ratios. This is not a complete per-line/per-shade compatibility matrix. Product pages for Moda&Styling, Get The Color, Get The Color Dolce, and Luminuance refer to Oxi-Cream; 10 MIN says to use it exclusively and prefers 20 Vol for coverage. Do not infer that every Oxi-Cream strength is valid for every line or service. |
| TONACTIVATOR | Professional oxidant cream; 7 Vol and 13 Vol; 1000 ml | The page says it is calibrated for Tonalight and must be mixed exclusively with Tonalight. This is a product-specific exclusivity statement, not a general-purpose developer. |
| I \\| LIGHT | The product page says no activation is required | Do not pair it with Oxi-Cream or Tonactivator based on this snapshot. |

Developer strengths are captured as page-stated product variants only. The exact allowed strength by shade, service, zone, or result remains dependent on the relevant current technical chart/manual.

### Source URLs

- Moda&Styling: https://elgoncosmetic.com/products/moda-e-styling
- Tonalight: https://elgoncosmetic.com/products/tonalight
- 10 MIN: https://elgoncosmetic.com/products/10min
- Get The Color: https://elgoncosmetic.com/products/get-the-color
- Get The Color Dolce: https://elgoncosmetic.com/products/get-the-color-dolce
- Luminuance: https://elgoncosmetic.com/products/luminuance
- I | LIGHT (official English locale): https://elgoncosmetic.com/en/products/i-light
- OXI-CREAM: https://elgoncosmetic.com/products/oxi-cream-1
- TONACTIVATOR: https://elgoncosmetic.com/products/tonactivator
- Haircolor collection: https://elgoncosmetic.com/collections/haircolor

## Critical source conflict: Get The Color / PPD

The Get The Color page describes the product as `senza PPD` (without PPD), but the INCI text on that same page includes both:

- `p-PHENYLENEDIAMINE`
- `N-PHENYL-p-PHENYLENEDIAMINE SULFATE`

This is an internal first-party source conflict. Do not classify Get The Color as PPD-free, do not use the marketing claim for allergy/safety decisions, and do not silently choose one side. Resolution requires written clarification from Pidielle and verification against the current physical package/INCI for the relevant SKU and market.

Luminuance is also marketed as PPD-free, while its displayed INCI includes `N,N-BIS(2-HYDROXYETHYL)-P-PHENYLENEDIAMINE SULFATE` and other oxidative dye intermediates. This is not automatically equivalent to listing free PPD; do not infer chemical equivalence or safety from the wording. Obtain the manufacturer's definition/clarification and current package evidence.

## Evidence and ingestion rules

1. Keep each product line in its own catalog, developer compatibility scope, technical rules, and evidence identity.
2. Treat page-stated shade counts as claims to reconcile against the linked chart; do not create shade rows from counts.
3. Preserve ratio strings exactly as published. Do not infer the ratio's operand order, mass basis, or developer-strength selection unless the source explicitly defines them.
4. Product pages that refer to a table below do not, by themselves, validate a flattened or OCR-extracted table. Preserve row/column coordinates and require independent review of the original chart.
5. Do not treat product-page marketing claims as SDS or allergy-safety evidence.
6. Do not transfer Italian product-page claims to Jordan. Italian source provenance does not establish Jordan product/package equivalence, distributor authorization, or local applicability.
7. Do not activate formula generation, developer selection, corrector mapping, processing protocols, or manufacturer-approved recommendations from this snapshot.

## Moda&Styling chart provenance boundary

The official Moda&Styling page links to this chart URL:

https://cdn.shopify.com/s/files/1/0643/9390/4380/files/Moda_Styling_Cartella_Colore_Fotografica_Digitale_new_FINAL.pdf?v=1672736722

The repository's existing 12-page chart audit records a user-supplied PDF SHA-256 of `c82faa26d39bb899a59472c1e4d28e7b096998d08ed5ab4f78257a30fdb0523e`, with publisher revision unknown. Do not claim those bytes are identical to the currently linked CDN PDF until the linked PDF is downloaded and its SHA-256 is compared. The existing chart audit also says the technical tables still need coordinate-preserving transcription and independent review.

## Required follow-up

- Download and hash each current manufacturer-linked colour chart.
- Inspect every chart page visually; preserve printed labels and table coordinates.
- Independently review each shade inventory and each technical table.
- Obtain current technical manuals, SDS, package INCI and developer compatibility documents per product line.
- Obtain written Pidielle clarification for the Get The Color PPD conflict and the Luminuance PPD-free claim terminology.
- Obtain written confirmation of Jordan market/product equivalence before any Jordan rule is approved.

## Status

`DOCUMENTATION_SNAPSHOT_ONLY` — safe for source tracking and research navigation; **not** an executable catalog/rule import.
