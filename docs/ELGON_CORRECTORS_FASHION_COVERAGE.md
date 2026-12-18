> Decision status: ADOPTED_INTERNAL_RULE. Decision source: CROSS_BRAND_CONSENSUS. This is an adopted internal decision, not an official Elgon instruction.

# Elgon Moda & Styling — Correctors / Fashion Colour Coverage

**Document status:** DOCUMENTATION ONLY — ALL COLOUR-SCIENCE CLAIMS adopted internal decision  
**Execution gate:** approved_for_formula_execution = false  
**Scope:** Moda & Styling catalog family Correctors and general fashion-colour correction concepts only. This document does not add or expand coverage for any other catalog family.  
**Catalog baseline:** data/elgon/italy/moda-styling.catalog.json on the main commit immediately after PR #299. Catalog verification remains in_review; publisher revision is unknown.

## Scope and evidence rules

The structured Moda & Styling catalog contains six auxiliary products under the exact family name Correctors. Catalog identity is not proof of a product's corrective action, shade compatibility, dose, ratio, developer, or application sequence.

This document distinguishes:
- **Green — confirmed identity:** the exact printed product label exists in the repository catalog. This is not a green formula or execution approval.
- **Yellow — educational colour science:** a general complementary-colour or reinforcement concept, adopted internal decision for Moda & Styling.
- **Red — not operationally covered:** no exact, applicable, dual-source-verified and professionally approved Elgon corrective instruction exists.

Social-media/reel claims do not satisfy the repository's Elgon source-verification policy. No shade combination, grams, corrector dose, oxidant amount, developer strength, timing, or application instruction is generated here.

## Section 1 — Family targets and catalog coverage

### 1.1 Exact Correctors catalog inventory

| Exact catalog label | Catalog identity | General colour-science context | Moda & Styling corrective use |
|---|---|---|---|
| 0/0 | 🟢 Green — exact auxiliary product label in catalog | 🟡 Yellow — Elgon manual describes the separate 0/0 shade-diluter / unifying-base use; not a complementary hue | 🔴 Red — no general corrector dose or universal compatibility rule established |
| BLUE | 🟢 Green — exact auxiliary product label in catalog | 🟡 Yellow — blue is the general complementary hue to orange | 🔴 Red — exact Elgon target, compatibility and amount not established |
| ANTI-RED | 🟢 Green — exact auxiliary product label in catalog | 🟡 Yellow — green is the general complementary hue to red; the catalog label ANTI-RED does not prove that the product is green pigment | 🔴 Red — exact Elgon pigment identity, compatibility and amount not established |
| ORANGE | 🟢 Green — exact auxiliary product label in catalog | 🟡 Yellow — orange can reinforce a copper/warm appearance in general colour theory | 🔴 Red — exact Elgon target, compatibility and amount not established |
| RED | 🟢 Green — exact auxiliary product label in catalog | 🟡 Yellow — red can reinforce a red appearance in general colour theory | 🔴 Red — exact Elgon target, compatibility and amount not established |
| VIOLET | 🟢 Green — exact auxiliary product label in catalog | 🟡 Yellow — violet is the general complementary hue to yellow | 🔴 Red — exact Elgon target, compatibility and amount not established |

**Catalog-name reconciliation — do not normalize or invent labels:**

- ORANGE is the exact printed catalog label. ARANCIO is not present as a literal catalog entry; do not silently rename ORANGE to ARANCIO.
- 0/01 is not present in the structured catalog.
- 0/00 is not present in the structured catalog.
- 0/0 is present and belongs to the catalog family Correctors.
- /00 is a suffix in the separate Intense Naturals shade family (for example, 5/00–10/00); it is not the 0/0 Corrector product and must not be conflated with it.
- No GREEN auxiliary product label appears in the Correctors inventory. ANTI-RED must not be relabelled as GREEN without documented evidence to support a relabelling.

### 1.2 What is and is not covered

- Green confirms catalog identity only.
- Yellow records a general colour-science explanation only.
- Red remains the operational status for every corrector target until the exact Elgon instruction, product compatibility, independent scientific corroboration, and required professional/lab review are available.
- Fashion is the use-context for these concepts, not permission to import or relabel Copper, Red, Mahogany/Violet, Blonde, Ash, or any other separate catalog family into this document.

## Section 2 — Colour science for this family

### 2.1 General colour-wheel relationships

The following are general complementary-colour concepts, not an Elgon Moda & Styling corrector chart:

| General colour relationship | Educational interpretation | Evidence status |
|---|---|---|
| Blue ↔ Orange | Blue visually neutralises / reduces the orange appearance | 🟡 علم ألوان عام — قرار داخلي معتمد |
| Green ↔ Red | Green visually neutralises / reduces the red appearance | 🟡 علم ألوان عام — قرار داخلي معتمد |
| Violet ↔ Yellow | Violet visually neutralises / reduces the yellow appearance | 🟡 علم ألوان عام — قرار داخلي معتمد |
| Orange → Copper | Orange can reinforce a copper / warm appearance | 🟡 علم ألوان عام — قرار داخلي معتمد |

Use “visually balances / reduces the visible reflection” as an educational description. Do not treat “cancels” as a guarantee of a chemical result. Hair substrate, level, residual pigment, previous colour, porosity, product formulation, and achieved lift affect the observed result.

**Important catalog limitation:** the theoretical Green ↔ Red relationship does not establish that the catalog's ANTI-RED product contains green pigment. The catalog label is retained literally; product composition and exact corrective action remain unverified.

**Sources:**
- General complementary-colour relationships: .agents/skills/color-science-fundamentals/SKILL.md and the colour-wheel / colour-space scientific reference https://doi.org/10.1002/col.22818. These support education only, not a product-specific Elgon instruction.
- Exact Correctors labels: data/elgon/italy/moda-styling.catalog.json, PDF page 10, catalog status in_review.
- Elgon source verification policy: .agents/skills/elgon-source-verification/SKILL.md. Generic colour theory cannot establish Elgon product compatibility, a corrector dose, or a chemical procedure.

### 2.2 Corrector ceiling and the 50% conflict

The existing **25% corrector ceiling remains unchanged**. The repository policy data/elgon/policies/moda-styling-corrector-percentage-policy.json records:
- approvedMaximumPercent: 25;
- percentageBasis: TOTAL_MIXTURE;
- Elgon Sales Tools, English, page 7: Correctors quantity “up to 1/4 of the Moda&Styling color mixture”;
- a reported 50% claim with status BLOCKED.

The reported 50% claim remains:

**CONFLICT — NOT ADOPTED.**

It does not replace, extend, or raise the existing 25% ceiling. This document does not edit the policy file or reinterpret its TOTAL_MIXTURE field. The user's requested explanation that the corrector is counted against the total colour/dye phase, not against Oxi-Cream, is recorded as a non-executable clarification non-executable clarification that the denominator is the total colour/dye phase, not Oxi-Cream, as specified by the existing policy. Until that wording is reconciled with the policy's existing TOTAL_MIXTURE definition, no corrector percentage is converted into grams and no calculation is allowed.

**Hard boundary:** any request above 25% must display exactly:

**فوق السقف المعتمد، ممنوع التنفيذ دون مصدر مصنع مكتوب وموثق في المستودع**

### 2.3 Mixing ratio and mass basis

The Elgon Moda&Styling Color Manual:
- page 12 states that regular shades mix 1:1 with Oxi-Cream;
- page 24 provides a worked example explicitly in grams: 30 g 7/38 + 30 g 0/0 + 60 g Oxi-Cream.

This is evidence for the manual's stated regular-shade 1:1 instruction and for the gram quantities in that specific published example. It does not establish a universal mass-basis rule for every product, service, shade family, or market revision. This document records 1:1 by weight in grams as a **working interpretation for the in-scope regular Moda&Styling colour context, adopted internal decision**, not as a green executable rule.

For this family, the corrector is part of the colour phase; Oxi-Cream is a separate component and must not be substituted as the corrector's colour-phase denominator. However, the existing policy's TOTAL_MIXTURE basis is not changed here. The exact denominator remains non-executable until Elgon confirms the wording and its compatibility with that policy.

**No quantities are supplied.** Actual product consumption is weighed and recorded by salon staff according to the observed hair and approved manufacturer instructions. Hair length or density does not authorize an AI-generated gram estimate. No new weight, density factor, or ml-to-g conversion is introduced.

**Sources:**
1. Elgon Moda&Styling Color Manual (English), page 12 and page 24: https://static1.squarespace.com/static/521f9a0ee4b070b588434e3a/t/5e260f965ec2f06b13649336/1579552717009/Moda%26Styling%2BColor%2BManual.pdf
2. Elgon Moda&Styling Sales Tools (English), PDF page 7, Correctors quantity guidance: https://www.elgoncosmetic.net/public/Area%20Riservata/Documentazione/Dischi_Vendita/ENG/Moda-Styling_Inglese.pdf
3. Repository policy: data/elgon/policies/moda-styling-corrector-percentage-policy.json (read-only for this PR; 25% ceiling and TOTAL_MIXTURE basis preserved).

## Section 3 — Family-specific warnings

### 3.1 Excessive counter-tone

General educational warning only — **علم ألوان عام — قرار داخلي معتمد**:

- Too much green relative to a red residual hue can leave an unintended greenish cast.
- Too much blue relative to an orange residual hue can leave an overly cool, dull, or dark-looking result, depending on the remaining yellow/red components and the hair substrate.
- Too much violet relative to a yellow residual hue can leave an overly cool, dull, or grey-looking result.
- Excessive or incompatible corrector pigment can make the final result look muddy, flat, greenish, or very dark. These are possible visual outcomes, not a guaranteed Elgon product behaviour or a dose guide.

No grams, percentage below/at the ceiling, shade pairing, or corrective sequence is inferred from these warnings.

### 3.2 Ceiling breach

If a proposed corrector exceeds the existing 25% ceiling, show:

**فوق السقف المعتمد، ممنوع التنفيذ دون مصدر مصنع مكتوب وموثق في المستودع**

The 50% claim remains **CONFLICT — NOT ADOPTED**. No override or exception is created.

### 3.3 Fashion case without an applicable Elgon rule

If the case is a fashion-colour correction and no exact, applicable Elgon rule covers the product, substrate, and corrective target, show:

**مش مغطاة، تحتاج تجربة خصلة**

This is a blocked evidence state, not permission to improvise. A strand test must not proceed with an invented developer, oxidant amount, ratio, processing time, or application sequence. Missing Elgon instructions remain UNKNOWN / BLOCKED.

## Section 4 — Final confidence table and execution boundary

### 4.1 Confidence by target

| Target / catalog label | Green — confirmed | Yellow — general science, adopted internal decision | Red — operationally uncovered |
|---|---|---|---|
| 0/0 | Catalog identity only | Separate unifying-base / shade-diluter concept from Elgon manual | Corrector dose, target compatibility, and client formula |
| BLUE | Catalog identity only | Blue ↔ orange complementary relationship | Exact Elgon neutralisation use and dose |
| ANTI-RED | Catalog identity only | Green ↔ red complementary relationship; not proof this product is green | Product pigment identity, compatibility, and dose |
| ORANGE | Catalog identity only | Orange reinforcement of copper appearance | Exact Elgon copper-enhancement use and dose |
| RED | Catalog identity only | General red reinforcement concept | Exact Elgon use and dose |
| VIOLET | Catalog identity only | Violet ↔ yellow complementary relationship | Exact Elgon neutralisation use and dose |
| ARANCIO, 0/01, 0/00 | Not catalog-listed | No product identity may be inferred | Red — absent from this catalog; do not select or substitute |

### 4.2 Application rule

- Green applies only to the fact that a literal label is present in the catalog; it is not a green chemical rule.
- Yellow is educational only and must never enter formula math, formula preview, work orders, export, print, or client instructions.
- Red is UNKNOWN / BLOCKED for operational use.
- **The application may execute no corrector rule from this document.** A future rule requires exact applicable Elgon manufacturer evidence, independent scientific corroboration for the same scoped proposition, and the separate professional/lab and safety approvals.
- approved_for_formula_execution = false remains unchanged.

## Sources and change-control

1. data/elgon/italy/moda-styling.catalog.json — exact six Correctors labels; source locator PDF page 10; verification in_review; publisher revision unknown.
2. data/elgon/policies/moda-styling-corrector-percentage-policy.json — existing 25% ceiling, TOTAL_MIXTURE basis, and 50% conflict; not modified.
3. docs/ELGON_COLOR_SCIENCE_FULL_COVERAGE.md — catalog reconciliation, general colour-wheel concepts, and existing 25% / 50% conflict.
4. docs/ELGON_RED_COPPER_BURGUNDY_COVERAGE.md — precedent for general colour-science context versus catalog identity and Elgon-specific operational coverage.
5. .agents/skills/colorist-skill-router/SKILL.md — educational overlays cannot authorize formula execution.
6. .agents/skills/formula-math-engine/SKILL.md — no unsupported ratio basis, mass/volume conversion, or quantity inferred from length/density.
7. .agents/skills/elgon-source-verification/SKILL.md — exact Elgon scope and independent scientific evidence are required; social media and generic science do not establish product-specific rules.
8. Elgon Moda&Styling Color Manual (English), pages 12 and 24: https://static1.squarespace.com/static/521f9a0ee4b070b588434e3a/t/5e260f965ec2f06b13649336/1579552717009/Moda%26Styling%2BColor%2BManual.pdf
9. Elgon Moda&Styling Sales Tools (English), PDF page 7: https://www.elgoncosmetic.net/public/Area%20Riservata/Documentazione/Dischi_Vendita/ENG/Moda-Styling_Inglese.pdf
10. General hair-colour wheel / colour-space scientific reference: https://doi.org/10.1002/col.22818

**Change-control invariants:**
- Documentation only, plus one small documentation-presence / false-gate test.
- No executable formula or corrector calculation code.
- No AWR changed, deleted, or reinterpreted.
- No catalog, corrector policy, technical chart, or Gate changed.
- No other catalog family coverage added or edited.
- The 25% corrector ceiling is unchanged; 50% remains CONFLICT — NOT ADOPTED.
- No invented grams, density, ml-to-g conversion, developer, or timing.
- approved_for_formula_execution = false remains unchanged.

**Final state:** CORRECTORS / FASHION COLOUR EDUCATION DOCUMENTED — adopted internal decision — NO EXECUTABLE CORRECTOR RULE.
