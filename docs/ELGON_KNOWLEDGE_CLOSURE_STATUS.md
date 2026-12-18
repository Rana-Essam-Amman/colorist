> Decision status: ADOPTED_INTERNAL_RULE. Decision source: INTERNAL_ENGINEERING_DECISION. This is an adopted internal decision, not an official Elgon instruction.

# Elgon knowledge closure status

**Audit date:** 2026-12-06  
**Repository:** `Rana-Essam-Amman/colorist`  
**Status:** Evidence coverage materially improved; knowledge closure is **not complete**.

This document is a status ledger, not an approval to generate or execute formulas. All evidence claims remain non-executable unless separately approved through the governed review process.

## Product-line evidence coverage

| Product line | Manufacturer evidence currently registered | Structured inventory status | Remaining limitation |
|---|---|---|---|
| Moda&Styling | English product page, English Sales Tools PDF, multilingual 12-page chart PDF; owner-supplied excerpt attributed to Elgon Canada Manual | 95 shade entries + 6 auxiliary corrector labels = 101 printed labels; separate owner-adopted grey table (ml) and Intensify working rule | The 86/101 source-count basis and revision remain unresolved. The second-source excerpt is not attached or independently authenticated; owner-adopted grey values and Intensify precedence remain non-executable. Market/revision and independent professional review remain incomplete. |
| LUMINUANCE | Official English page and linked chart PDF | 50 printed chart labels enumerated; labels checked against the chart image | Source bytes/SHA not persisted; independent professional review, market, and revision not established. |
| TONALIGHT | Official English page and linked chart PDF | 34 numeric code strings + separate CLEAR SHINE label; 35 labels cross-checked against PDF text and chart image | Source bytes/SHA not persisted; market/revision and professional review not established. |
| GET THE COLOR | Official English page and linked 11-page chart PDF | 74 extracted labels: 73 unambiguous code strings and one unresolved token, `102` | PDF image for the ambiguous final-page token unavailable; do not infer `10.2`. Source bytes/SHA, market, revision, and professional review remain unresolved. |
| GET THE COLOR DOLCE | Official English and Italian product pages; official English sales tool; Italian page's Dolce-named chart link | 54 exact code strings enumerated from the official sales tool across 13 printed series | English page links to a Moda&Styling PDF while Italian page links to a Dolce-named PDF. The Dolce chart PDF itself is inaccessible; sales-tool list is not a chart transcription. Market/revision and professional review unknown. |
| 10 MIN | Official English page and linked four-page 2025 chart PDF | 36 shade labels transcribed by eight printed families; separate 0.0 Neutral variant linked to the chart's NEUTRO / NEUTRAL section; source-only application labels, Neutral refresh block, and three gray-hair table rows captured | Assistant transcription is unreviewed; source bytes/SHA unavailable; market/revision and professional review unknown. The 7.28 colour-wheel label conflicts with 7.82 in the Beige family and remains unresolved. |
| I | LIGHT | Official English product page | 16 page-level shades (13 colorful shades + 3 filters); no individual code enumeration | Separate direct-color line, not part of the ten-card B2B directory snapshot. Market/revision and professional review unknown. |
| Oxi-Cream | Official linked 12-page Moda&Styling PDF and structured selector matrix | 81 selector cells are present in the structured comparison; the source PDF digest matches the registered artifact | Assistant visual consistency check is not a human transcription or independent professional review. The review manifest must remain unapproved until authenticated independent events exist. |

## Official technical-products collection snapshot — 2026-12-06

The official [Elgon TECHNICAL PRODUCTS collection](https://elgoncosmetic.com/en/collections/technical-products) displayed **22 products** at retrieval. The first collection page exposed **16 visible product cards** and a pagination link to page 2. This is a dated storefront observation, not a complete inventory: the remaining entries were not fully enumerated in this review.

One visible card displayed the title `MODA&STYLING`, while its image alt text and description referred to a 10-minute coloring product. Preserve that source-display mismatch; do not silently normalize it into a verified product identity or merge it with the separate `10 MIN` product-page record.

The collection is presented in an Italy storefront context. It does not establish Jordan-market applicability, current SKU identity, product revision, technical instructions, or global portal completeness. The observation is registered as `SRC-ELGON-TECHNICAL-PRODUCTS-COLLECTION-EN` and `CLM-ELGON-TECHNICAL-PRODUCTS-COLLECTION-SNAPSHOT-2026-12-06`. `BLK-PRODUCT-PORTAL-COMPLETENESS` remains `bounded_unknown` until every page and linked official technical document is reproducibly enumerated for a stated market and retrieval date.

## Resolved structural observations

### Moda&Styling label count

The exact supplied 12-page PDF contains 101 printed labels, structurally classified as:

- 95 shade entries.
- 6 auxiliary Correctors labels: `0/0`, `BLUE`, `ANTI-RED`, `ORANGE`, `RED`, `VIOLET`.

This reconciles the PDF's printed-label inventory, but not the meaning of the manufacturer's “101 nuances” page statement. The official Sales Tools PDF separately states 86 nuances and 70 + 16 new ones. The sources do not establish whether these documents refer to the same revision or market. `CNF-MODA-COUNT-001` remains unresolved.

### Oxi-Cream selector

The registered original PDF SHA-256 is:

`c82faa26d39bb899a59472c1e4d28e7b096998d08ed5ab4f78257a30fdb0523e`

The PDF bytes re-read from the Library match the registry digest. The structured 81-cell comparison is a machine-checkable consistency aid, not proof of a qualified human transcription. No review event is fabricated.

### 10 MIN chart transcription

The linked four-page chart is now represented in `data/elgon/10min/technical-chart-transcription.json` and documented in `docs/ELGON_10MIN_TECHNICAL_CHART_TRANSCRIPTION.md`.

- The 36 chart shade labels are reconciled against the 36-label official page inventory.
- The separate `0.0` variant is mapped to the chart's printed `NEUTRO / NEUTRAL` section; this is a catalog identity mapping only.
- The page-3 `1:1`, `20 Vol`, and `10 MIN` labels, Neutral refresh block, gray-hair table, and cautions are retained as literal source transcription only.
- Eight additional source claims now cover the chart's developer and time labels, Neutral refresh block, all three gray-hair rows, and the two conflicting shade-like labels. The `7.28` colour-wheel label and Beige-family `7.82` swatch remain linked by unresolved conflict `CNF-10MIN-CHART-7-28-7-82`. The official product page's selectable variant list also includes `7.82`; this is recorded as a third source observation, not as a correction of `7.28`.
- PDF bytes were not acquired for hashing. Artifact SHA remains null; controlled revision and market applicability remain unknown.
- Independent human transcription and professional review remain outstanding. No formula or application instruction is activated.

## Open evidence conflicts and gates

1. **PPD marketing vs INCI:** GET THE COLOR and 10 MIN pages contain PPD-free marketing claims while the registered ingredient lists include p-phenylenediamine. Current package/SKU/market confirmation is absent. Conflicts remain unresolved.
2. **10 MIN chart label:** The colour wheel prints `7.28` while the Beige swatch family prints `7.82`; no manufacturer clarification or controlled revision resolves this. Both observations remain recorded and non-executable.\n
3. **Grey coverage:** The original chart's 0–40% Natural Base cell remains blank and its printed/visual conflict is not retroactively completed. A separate owner-adopted table attributed to the Elgon Canada Manual records 0–40% = 0/60 ml, 40–70% = 15/45 ml, and 70–100% = 30/30 ml (Natural/Target), with 60 ml Oxi. The excerpt is not attached or independently authenticated; preserve it as a user-supplied source excerpt, do not convert ml to g, and do not treat it as an executable manufacturer rule. The original chart, page-level coverage statement, and Sales Tools bands are not assumed equivalent.
4. **Recolor interval (AWR-061):** No verified official Elgon interval is registered. If the last-color date or an applicable Elgon interval is missing, the result must remain BLOCKED/UNKNOWN. No 7/14/21-day interval is invented.
5. **Market and revision:** Product-page language, source locale, or a CDN URL does not prove Jordan market applicability. All relevant manufacturer claims remain market-unestablished and revision-unknown until exact package/SKU/market/revision evidence exists.
6. **Independent professional review:** Assistant transcription, PDF text extraction, image comparison, and passing tests do not count as authenticated human review events.

## Non-negotiable execution state

- `APPROVED_FOR_FORMULA_EXECUTION = false`
- `formulaGenerationAllowed = false`
- `chemicalExecutionAllowed = false`
- All evidence claims and catalog entries remain non-executable.
- No external message has been sent to Elgon.
- No production database migration has been applied.
- No AWR, protected formula-engine logic, or execution gate has been relaxed.

## Knowledge closure criteria

Knowledge can be declared closed only when every applicable product line has:

1. A manufacturer-primary source with exact artifact identity, revision, and market applicability.
2. A complete, source-located catalog transcription with exact printed labels and explicit unresolved tokens.
3. Independent authenticated transcription/review events where required.
4. All source conflicts either resolved by applicable manufacturer evidence or explicitly retained as blocking unknowns.
5. AWR and formula-engine tests proving unresolved evidence cannot flow into formula execution.
6. Green CI on the final merged commit, not merely on an earlier PR head.

A gap with no available evidence is not “solved” by filling it with an assumption. It is closed operationally only when the system records the precise blocking reason and prevents unsafe use.


## Owner-adopted Moda&Styling closure decisions

The project owner has adopted a second-source grey table attributed to the *Elgon Canada Manual*, section COVERING GREY, and an Intensify depth-5 precedence rule. These are recorded in `data/elgon/italy/moda-styling-closure-decisions.json` and tested by `tests/catalog/moda-styling-closure-decisions.test.ts`.

- Grey table values are preserved in **ml**, with the source classified as `USER_SUPPLIED_SOURCE_EXCERPT`; the artifact is not attached and has no independently authenticated digest.
- Intensify precedence (depth 5 = 12 g; otherwise depth 4–7 = 8 g; depth 8–10 = 4 g) remains `ADOPTED_INTERNAL_RULE`, not a literal manufacturer priority statement.
- Neither decision authorizes formula generation or chemical execution. The source conflict itself remains unresolved until exact artifact authentication or a controlled manufacturer source is available in the repository.

### 2026-12-07 two-page enumeration

A fresh retrieval of the same official English collection displayed **19 products** across two pages. Page 1 exposed 16 cards; page 2 exposed 3 cards. All 19 visible cards were enumerated, and each card link was opened to its corresponding official Elgon product page.

Page 1:
- LUMINUANCE
- MODA&STYLING
- TONALIGHT
- GET THE COLOR
- GET THE COLOR DOLCE
- 10 MIN
- OXI-CREAM
- TONACTIVATOR
- SCALP CLEANSER
- ULTRA SILVER SHAMPOO
- SKIN GUARD
- LENITIVE CREAM
- STAIN REMOVER
- I | LIGHT
- WHITE PLUS
- ULTRAVIOLET

Page 2:
- SUPER 9
- EXTRA BLUE
- CREAM BLEACH

The 2026-12-07 count of 19 differs from the 2026-12-06 observation of 22. Both are retained as dated storefront observations; no inference is made that three products were discontinued, removed, or superseded. The current two-page collection-card enumeration is registered as `SRC-ELGON-TECHNICAL-PRODUCTS-COLLECTION-EN-2026-12-07` and `CLM-ELGON-TECHNICAL-PRODUCTS-COLLECTION-INVENTORY-2026-12-07`.

This completes enumeration of the 19 cards rendered in this collection snapshot only. It does not establish completeness of every global Elgon professional portal, all linked technical documents, Jordan-market applicability, current SKU identity, product revision, technical approval, or professional review. `BLK-PRODUCT-PORTAL-COMPLETENESS` remains `bounded_unknown` because linked-document coverage and market-scoped portal completeness remain unverified.

## TONALIGHT current page/chart revision conflict — 2026-12-07

The prior registry snapshot (2026-12-05) records **35 shades** and a separate one-page chart PDF. The current official English product page states **44 shades**; the current official Italian product page states **44 nuances**. Both pages link to the same nine-page PDF titled `Cartella Colore Fotografica DIGITALE_Tonalight_2026 low`.

The new PDF is registered as `SRC-ELGON-TONALIGHT-COLOR-CHART-PDF-2026`; the dated page observations and chart-link observation are registered as `CLM-TONALIGHT-SHADE-COUNT-2026-12-07` and `CLM-TONALIGHT-CURRENT-CHART-LINK-2026-12-07`. The previous 35-label transcription and one-page PDF remain preserved.

The new PDF bytes were not acquired for SHA-256, the `2026` filename label is not proof of a controlled revision, and the nine-page chart has not been transcribed or independently reviewed. Do not merge the 35- and 44-count observations, overwrite the older chart, or infer market applicability or supersession. `CNF-TONALIGHT-COUNT-001` remains `bounded_unknown` and non-executable.

