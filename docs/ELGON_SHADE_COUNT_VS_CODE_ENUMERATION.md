# Elgon shade-count versus shade-code enumeration

**Purpose:** Distinguish manufacturer-declared product-line counts from shade codes actually enumerated into a catalog. This record is a catalog-coverage aid, not technical approval.

## Current page-level count evidence

| Product line | Manufacturer page count | Additional named variant | Codes enumerated in repository | Enumeration status |
|---|---:|---|---:|---|
| LUMINUANCE | 50 | — | 0 | Count only |
| TONALIGHT | 35 | — | 0 | Count only |
| GET THE COLOR | 74 | — | 0 | Count only |
| GET THE COLOR DOLCE | 54 | — | 0 | Count only |
| 10 MIN | 36 | Neutral | 36 | Product-page labels observed |

Each count is linked to its existing atomic claim and exact official product-page source in `data/elgon/evidence/initial-registry.json`. The inventory does not copy or reinterpret technical chart values.

## Important distinctions

- A declared count is a manufacturer page assertion; it is not proof that each shade code has been transcribed.
- `count_only` means the declared count is recorded, but no shade-code list is registered in the current structured inventory.
- `page_labels_observed` means the product page exposes the listed labels; it does not mean the linked chart PDF has been independently transcribed and reviewed.
- For 10 MIN, the page declares 36 shades plus Neutral. The 36 labels are recorded separately from the additional named Neutral variant.
- Moda&Styling is deliberately excluded from this count table: its supplied chart contains 101 printed labels, currently classified as 95 shade entries plus six auxiliary labels. The relationship to the manufacturer's “101 nuances” wording remains unresolved.
- GET THE COLOR DOLCE has a wrong-product chart link (Moda&Styling); its page-level count does not validate the missing Dolce technical chart.

## Governance

All product lines retain unknown market applicability and revision status, no professional review, and `not_executable` status. No shade count enables formula generation, developer selection, or chemical execution.

## Next evidence work

1. Obtain and preserve the original linked technical chart bytes for each product line.
2. Record SHA-256, page count, language, revision label, and exact product-page link provenance.
3. Transcribe exact printed shade codes and names page by page.
4. Reconcile enumerated codes against the declared count without forcing equality.
5. Obtain independent human review and exact market/revision applicability before any technical use.
