# Elgon professional product directory inventory

**Status:** Directory identity snapshot only. This is not a technical knowledge pack and does not authorize salon use, formula generation, or chemical execution.

## Source and scope

The official Elgon professional B2B page has a section titled "Technical Products" and presents the ten product cards listed in `data/elgon/professional-product-inventory.json`. The inventory preserves the displayed product names and short manufacturer descriptions.

Source: [Elgon — Professional B2B page](https://elgoncosmetic.com/en/pages/elgon-b2b)  
Source ID: `SRC-ELGON-PROFESSIONAL-B2B-DIRECTORY`  
Observed snapshot: 2026-12-05

This is a snapshot of the cards exposed by that page, not a claim that the manufacturer has no other professional products, sub-lines, markets, SKUs, or technical documents. Product names and descriptions are directory-level identity evidence only.

## Inventory boundary

| Directory entry | Manufacturer-displayed description | Technical evidence status |
|---|---|---|
| LUMINUANCE | PPD-free oil-based permanent hair color | Not assessed |
| MODA&STYLING | High-intensity permanent professional coloring | Partially assessed in the separate Moda&Styling evidence workstream |
| TONALIGHT | Professional demi-permanent oxidising color | Not assessed |
| GET THE COLOR | Permanent professional coloring cream without PPD | Not assessed |
| GET THE COLOR DOLCE | Professional permanent oxidising color | Not assessed |
| 10 MIN | Permanent professional coloring in 10 minutes | Not assessed |
| OXI-CREAM | Professional oxidiser | Not assessed |
| TONACTIVATOR | Professional oxidiser | Not assessed |
| SCALP CLEANSER | Post-coloring cleansing mousse | Not assessed |
| ULTRA SILVER SHAMPOO | Ultra anti-yellow action | Not assessed |

## Required next work per product

For every entry other than the partially assessed Moda&Styling workstream:

1. Discover the official manufacturer product page and controlled technical documents, without assuming that a directory card is a technical source.
2. Record source identity, exact URL/artifact digest, retrieval date, revision, market applicability, and product/SKU scope independently.
3. Extract only atomic claims that are directly supported by the source, with page/section locators.
4. Keep product-line-specific instructions isolated. Do not transfer mixing ratios, oxidizer selection, processing times, shade rules, or safety conditions between products.
5. Record unavailable or ambiguous facts as `UNKNOWN` / `BLOCKED`.
6. Require qualified professional review and manufacturer confirmation where scope, revision, market, or technical interpretation is unresolved.

## Current guardrails

- Every directory entry remains `not_executable`.
- Market applicability is unestablished for all entries.
- Revision status is unknown for all entries.
- Professional review is not recorded for any entry in this inventory.
- This inventory must never be treated as evidence for mixing, application, timing, compatibility, ingredients, or safety.
- `APPROVED_FOR_FORMULA_EXECUTION = false`, `formulaGenerationAllowed = false`, and `chemicalExecutionAllowed = false` remain unchanged.
