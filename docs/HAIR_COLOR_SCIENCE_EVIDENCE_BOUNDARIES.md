# General hair-colour science evidence boundaries

**Status:** Research register added for bounded safety education and jurisdiction-specific regulatory research.  
**Authority:** External government/scientific/regulatory sources only.  
**Execution:** Non-executable. This document does not approve any Elgon formula, developer, ratio, shade, timing, compatibility, or application method.

## Why this layer exists

The Colorist knowledge system has two different evidence questions:

1. **General science and safety:** What is supported by independent scientific, government, or regulatory evidence?
2. **Manufacturer-specific product knowledge:** What does the exact applicable Elgon product documentation instruct?

These evidence classes must not be substituted for one another. External science can explain a hazard or mechanism. It cannot invent an Elgon-specific operating instruction.

## Registered external evidence

The machine-readable records are in `data/knowledge/hair-color-science-evidence.json`.

| Evidence | What it supports | What it does not support |
|---|---|---|
| U.S. FDA hair-dye safety guidance | Follow exact package directions; gloves; rinse scalp; do not mix different hair-dye products; allergy-risk education | Elgon ratios, timing, developer compatibility, or Jordanian law |
| EU SCCS opinion on PPD | PPD is a potent contact allergen and an important hair-dye contact allergen | PPD presence/absence in any Elgon SKU or package |
| EU Cosmetics Regulation | EU ingredient restrictions and label requirements must be assessed by exact ingredient and use | Automatic compliance or applicability in Jordan |

### Operational interpretation

- Treat product package instructions as product-specific authority. Never lengthen processing time to chase a result.
- Do not mix separate hair-dye products based on generic salon practice or model inference.
- Treat PPD as a material allergen hazard. A product's PPD status must be established from the exact applicable ingredient declaration, not a marketing badge alone.
- Previous uneventful exposure is not proof of future tolerance. A negative skin test is not a guarantee against reaction.
- The FDA's test procedure is recorded as U.S. guidance only. It must not be copied as a universal Elgon or Jordan protocol.
- EU legislation is jurisdiction-specific. It is not a substitute for checking Jordanian legal requirements.

## Explicitly not solved by external science

The following remain manufacturer/product evidence questions and must stay `UNKNOWN` or `BLOCKED` until the repository contains exact, applicable source evidence:

- Elgon shade-code interpretation, depth/reflection mapping, corrector identity and dose.
- Elgon developer/oxidant compatibility, strength, ratio, grams, and lift.
- Product-specific grey coverage, pre-pigmentation, application zones, sequence, and processing time.
- Current product revision, market applicability, exact SKU and package INCI.
- The Moda&Styling 81-cell selector and grey-grid ambiguities.
- The GET THE COLOR and 10 MIN PPD marketing/INCI conflicts.
- The missing or misdirected GET THE COLOR DOLCE chart.

## Governance

Every external claim records source, jurisdiction, scope, limitations, and non-executable status. A source may be authoritative for its own jurisdiction while still being inapplicable to Jordan. No external claim in this layer can be promoted into an AWR or formula rule.

## Sources

- U.S. FDA, [Cosmetics Safety Q&A: Hair Dyes](https://www.fda.gov/cosmetics/resources-consumers-cosmetics/cosmetics-safety-qa-hair-dyes).
- European Commission SCCS, [Opinion on p-phenylenediamine (A7), SCCS/1443/11](https://health.ec.europa.eu/document/download/b26cf806-b95b-4aef-abed-c4de9c7b442a_en?filename=sccs_o_094.pdf).
- European Union, [Regulation (EC) No 1223/2009, consolidated text](https://eur-lex.europa.eu/legal-content/EN/TXT/?qid=1436265231260&uri=CELEX%3A02009R1223-20260518).

Source access/retrieval snapshot: 2026-12-05. Re-check current versions before any legal or product decision.
