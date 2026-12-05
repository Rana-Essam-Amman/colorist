# Elgon official-source reconciliation — Moda&Styling

**Audit date:** 2026-12-05  
**Status:** Source observations registered; revision/count/market conflicts remain open. No technical rule is approved for execution.

## 1. Sources kept separate

| Source ID | Publisher / type | Artifact / page | Revision | Market |
|---|---|---|---|---|
| `SRC-ELGON-MODA-ITALY-PDF` | Elgon; manufacturer document | Salon-supplied 12-page Italian chart; SHA-256 `c82faa26d39bb899a59472c1e4d28e7b096998d08ed5ab4f78257a30fdb0523e` | Unknown | IT printed copy; applicability not independently confirmed |
| `SRC-ELGON-MODA-EN-SALES-TOOLS-PDF` | Pidielle SRL / Elgon; manufacturer document | English Sales Tools PDF; URL-only capture, no byte digest | Unknown | Not established |
| `SRC-ELGON-MODA-MULTILINGUAL-LOW-PDF` | Elgon; manufacturer document | Official multilingual 12-page PDF at the older `...Cartella_Fotografica_digitale_low.pdf` URL; URL-only capture, no byte digest | Unknown | Not established |
| `SRC-ELGON-MODA-EN-PRODUCT-PAGE` | Elgon / Pidielle SpA; manufacturer product page | Current English Moda&Styling product page | Unknown; page has no controlled revision label | Not established |

The English Sales Tools PDF and the English product page are separate artifacts. No source states that one formally supersedes the other. The Sales Tools PDF is a historical-looking artifact, but without a publisher revision date it must remain `revisionStatus: unknown`, not be silently labelled superseded.

## 2. Published count discrepancy

### English Sales Tools PDF

The PDF states:
- Page 1: Moda&Styling 125 g tube in **86 nuances**.
- Page 2: **70 nuances + 16 new ones**.
- It separately describes the Color Evolution series and its component shades.

Source locator: `SRC-ELGON-MODA-EN-SALES-TOOLS-PDF`, pages 1–2.

### Current English product page

The official page displays **101 shades**, along with a 125 ml size and the page-level mixing statement 1:1 with Oxi-Cream and 1:2 for high-lift lighteners.

Source locator: `SRC-ELGON-MODA-EN-PRODUCT-PAGE`, Product summary.

### Official multilingual PDF and registered Italian chart copy

The official multilingual 12-page PDF at the `Moda_Styling__Cartella_Fotografica_digitale_low.pdf?v=1662737554` URL contains the printed shade and Correctors sections. A repository inventory counts 101 printed labels, classified as 95 shade entries plus six Correctors labels. The PDF itself does not state this aggregate count. Its controlled revision and market applicability remain unknown.

The separately registered Italian 12-page copy has SHA-256 `c82faa26d39bb899a59472c1e4d28e7b096998d08ed5ab4f78257a30fdb0523e` and is linked in the registry to a different official `new_FINAL.pdf?v=1672736722` URL. The two official URLs are kept as separate source records; the low-PDF bytes were not independently downloaded, and byte identity between the URLs is not asserted.

### Decision

These statements are not interchangeable:
- 86 nuances in the English Sales Tools PDF;
- 101 shades on the English product page;
- 101 printed labels counted in the official multilingual PDF and the registered Italian chart copy, including six Correctors labels; this is a repository-derived inventory count, not an explicit manufacturer count.

The registry keeps `CNF-MODA-COUNT-001` **unresolved**. Do not average counts, infer that all three sources are the same revision, or treat the 101 printed labels as 101 dye shades. A manufacturer-controlled revision history and an explicit definition of what Elgon counts as a shade/nuance are required to close this conflict.

## 3. PPD / INCI disclosure

The current English official product page's displayed Moda&Styling INCI list includes `p-PHENYLENEDIAMINE` (p-Phenylenediamine). The page also warns that the ingredient list may change and directs the consumer to the product packaging for the most up-to-date list.

This supports only the narrow statement that the page's displayed INCI list includes p-Phenylenediamine. It does **not** prove the exact formulation in every market, batch, or salon-held tube. It is not a basis to claim the product is PPD-free. The exact tube's current packaging INCI and market-specific product identity remain required for a package-level conclusion.

Registry claim: `CLM-MODA-EN-PPD-INCI-DISCLOSURE`. Its market and freshness statuses remain `not_established` and `unknown`; execution remains `not_executable`.

## 4. Mixing ratio statement

The official English product page states:
- 1:1 with Oxi-Cream;
- 1:2 for high-lift lighteners.

This is a product-page-level statement. It does not replace the exact product-line chart, per-cell selector, developer compatibility, application zones, or conditions. It does not authorize applying the ratios outside the page's stated scope.

Registry claim: `CLM-MODA-EN-MIXING-RATIOS`; market applicability remains not established.

## 5. What remains blocked

1. Controlled revision identifier and publication history for each chart.
2. Manufacturer explanation of 86 versus 101 and the count composition of the 101 printed labels.
3. Current package INCI for the exact salon tube and market.
4. Written confirmation of Jordan-market applicability.
5. Independent human visual review of all 81 Oxi-Cream cells.
6. Qualified professional review and any required manufacturer confirmation for technical claims.

The official sources do not resolve these questions by themselves. No values are promoted into executable formula logic. `APPROVED_FOR_FORMULA_EXECUTION` remains false.

## 6. Page-7 shade family source locator

The official multilingual PDF's page 7 places `4/88`, `5/88`, and `6/88` beneath `MARRONI INTENSI | INTENSE BROWN`. The next heading is `MARRONI CENERE | ASH BROWN`, and `7/88` appears directly beneath that heading. This supports the literal family label `Ash Brown` for the printed source page. It does not infer a reflection, formula, or chemical behavior. The registered Italian copy's byte identity to the remote `new_FINAL` URL remains unverified.


## Market-scope correction (2026-12-05)

The language/identity of a document is not proof of the market in which its instructions are authorized. The salon-supplied Italian-language chart and the previously captured official Italian-language product page do not independently establish Jordan-market applicability or a controlled Italian-market authorization. Their source records therefore carry an empty `marketApplicability` list, and claims supported only by those sources use `scope.market: null` with `marketStatus: not_established`. This preserves their source-transcription value while preventing an assumed `IT` scope from being treated as an applicability assertion. English and multilingual source records already retain unknown market applicability. No claim is promoted, no formula rule is changed, and execution remains blocked.


## 7. English product-page application statements and grey-coverage scope

The official English Moda&Styling product page (source ID `SRC-ELGON-MODA-EN-PRODUCT-PAGE`) also states that:

- 100% grey coverage can be achieved even without adding base color;
- the product is to be mixed with the specific Oxi-Cream indicated by the page's instructions/table;
- application is to be even and on dry, unwashed hair;
- the product is to be rinsed thoroughly after the setting time has elapsed.

These are recorded as four separate atomic claims: `CLM-MODA-EN-GREY-COVERAGE-WITHOUT-BASE`, `CLM-MODA-EN-OXICREAM-USE`, `CLM-MODA-EN-APPLICATION-DRY-UNWASHED`, and `CLM-MODA-EN-RINSE-THOROUGHLY`. Each remains non-executable, with unknown revision, unestablished market, and no professional review.

### Unresolved grey-base scope question

The page-level statement about 100% grey coverage without adding base color does not specify the shades, hair conditions, market, controlled revision, or other conditions under which base color may be omitted. The supplied chart separately specifies natural-base fractions for the 40–70% and 70–100% white-hair bands. This is recorded as `CNF-MODA-GREY-BASE-001`, an **unresolved scope/interpretation conflict**, not a confirmed contradiction. Neither statement overrides the other. The affected claims remain blocked until Elgon supplies an atomic, revision- and market-scoped explanation and qualified professional review is recorded.

The page's Oxi-Cream/application statements do not resolve the 81-cell selector review, exact developer selection, timing beyond the page's own reference to setting time, or any missing chart interpretation.
