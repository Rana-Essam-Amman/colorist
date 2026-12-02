---
name: color-science-fundamentals
description: Explain hair-colour perception, subtractive colour relationships, neutralisation limits, and the difference between lightening and depositing without inventing Elgon formulas.
---

# Color Science Fundamentals

**Skill status:** REVIEW_REQUIRED  
**Scope:** Skill 28 — colour perception and general colour-science foundations.  
**Execution status:** Educational explanation only; no formula, shade, developer, dose, or application approval.

## 1. Purpose

Give the router and consultation workflow a scientifically cautious vocabulary for:
- hue, value/lightness, chroma/saturation, and reflection;
- colour-wheel relationships used in hair-colour education;
- neutralisation as an optical/subtractive mixing concept;
- the distinction between changing natural melanin and depositing/removing artificial colour;
- warm/cool appearance under controlled viewing conditions.

This skill is not a shade selector. A colour-wheel relationship does not establish an Elgon shade code, corrector identity, corrector quantity, mixing ratio, developer, lift amount, or processing time.

## 2. Colour terms

- **Hue:** the colour family perceived (for example red, yellow, blue, green, orange, violet).
- **Value / lightness:** how light or dark the observed colour appears.
- **Chroma:** strength or saturation of the perceived colour.
- **Reflection / tone:** a practical salon description of a hue contribution; brand shade-code systems are not universal.
- **Warm / cool:** contextual appearance descriptors, not fixed chemical ingredients. Lighting, surrounding colours, substrate, and the brand's own shade chart affect perception.

Record these dimensions separately. Do not reduce a shade to a single warm/cool label if the source chart identifies multiple reflections or mixed hues.

## 3. Colour wheel and complementary relationships

In a simplified subtractive/pigment teaching model, opposing hues are often taught as approximate neutralising pairs:
- red ↔ green;
- orange ↔ blue;
- yellow ↔ violet.

These pairs are a conceptual starting point for understanding hue opposition. They are not universal quantitative laws for hair fibres or commercial dye mixtures.

The scientific literature on hair-colour systems cautions that colour wheels, shade placement, and complementarity conventions differ between systems and brands. Hair-colour charts may use proprietary coding and may place "ash", "natural", or other families differently. Do not assume that a generic wheel maps directly to Elgon shade numbering.

### Required interpretation

1. Identify the observed hue under neutral, repeatable lighting.
2. Identify whether the colour is natural pigment, residual underlying pigment, artificial oxidative dye, direct dye, mineral/metallic contamination, or an unknown mixture.
3. Identify the exact Elgon line and its own manufacturer-published chart.
4. Verify the proposed counter-tone and dose through the Elgon source-verification gate (skill 27).
5. If the printed chart uses coloured dots, swatches, or an ambiguous legend that cannot be read with validated colour data, mark the mapping UNKNOWN / BLOCKED.

Never infer an Elgon corrector from a generic colour wheel.

## 4. Neutralisation is not removal

Neutralisation changes the perceived hue by adding an opposing colour contribution. It does not prove that the underlying pigment has been chemically removed, that the hair has become lighter, or that the fibre is undamaged.

A result can appear less orange while remaining at the same lightness. Record hue correction and level change as separate outcomes.

Do not claim that adding green, blue, or violet will "remove" red, orange, or yellow pigment. At most, the general colour model predicts a shift in perceived hue; the exact product outcome requires product-specific evidence and a strand test.

## 5. Lightening versus depositing

Permanent oxidative colouring and bleaching involve chemical processes that differ from non-oxidative/direct colour deposition. Oxidative systems can involve alkaline swelling, oxidation of dye precursors/couplers, and oxidation of natural melanin; direct dyes can predominantly deposit at or near the fibre surface.

The mechanism does not provide a universal lift number. Actual result depends on the exact product chemistry, oxidant, starting fibre, artificial colour history, application conditions, and manufacturer instructions.

Rules:
- Never promise a fixed number of levels from a generic developer-volume chart.
- Do not assume that a lighter target shade will lift previously applied artificial colour.
- Do not equate neutralisation with lightening.
- Do not assume a toner can replace a required lift process.
- Treat previously coloured lengths separately from virgin regrowth.
- If the history or pigment identity is unknown, stop formula selection.

## 6. Warm and cool reflection

Warm/cool are appearance classifications. They are not interchangeable with "safe/unsafe", "light/dark", or "level".

For reproducible assessment:
- use consistent neutral illumination and a neutral background;
- compare dry hair and the relevant manufacturer chart under the same lighting;
- record natural base, existing artificial colour, visible residual hue, and target hue separately;
- capture more than one representative zone where hair differs along its length.

A photograph with unknown white balance, filters, mixed lighting, or auto-enhancement is not sufficient to determine a precise reflection or shade code.

## 7. Elgon-specific boundary

Official Elgon pages and catalogues define Elgon's own shade names, codes, product compatibility, and instructions. They do not make a generic colour-wheel mapping product-specific.

The repository's current Moda&Styling Italy technical chart has:
- verificationStatus = in_review;
- executionEnabled = false;
- a corrector swatch table whose numeric neutralisation mapping is unresolved;
- an undertone matrix not machine-transcribed because coloured dots lack validated textual/calibrated mapping.

The Jordan applicability artifact is an owner attestation, not manufacturer confirmation, and does not resolve those ambiguities.

Therefore:
- exact Elgon corrector-to-undertone mapping = UNKNOWN / BLOCKED;
- exact Elgon corrector grams/percentages for a requested case = UNKNOWN / BLOCKED unless independently dual-source verified and professionally approved;
- shade-code-to-reflection mapping = UNKNOWN / BLOCKED when source legend or market applicability is unresolved;
- no formula is generated by this skill.

## 8. Required tests

For any future executable colour model, test:
- hue/value/chroma are stored as distinct dimensions;
- no generic wheel rule silently maps to an Elgon product code;
- neutralisation never changes the stored lightness/lift field by itself;
- a generic complementary pair cannot satisfy product-specific corrector prerequisites;
- ambiguous swatch/legend or unknown pigment origin returns UNKNOWN / BLOCKED;
- artificial-colour history prevents a natural-melanin lift assumption;
- lighting/photograph metadata gaps prevent exact shade classification;
- no formula or chemical execution is enabled by educational content.

For this documentation-only skill, runtime behaviour is NOT_TESTED. Do not claim these tests passed.

## 9. Sources

### Elgon manufacturer sources
- MODA&STYLING official product page: https://elgoncosmetic.com/en/products/moda-e-styling
- GET THE COLOR official product page: https://elgoncosmetic.com/en/products/get-the-color
- Official professional technical portal: https://elgoncosmetic.com/en/pages/elgon-b2b
- Repository chart and unresolved mapping: data/elgon/italy/moda-styling.technical-chart.json

### Scientific sources
- Munsell and Ostwald colour spaces: a comparison in the field of hair colouring. The article discusses limitations and lack of universal coding across hair-colour wheels: https://doi.org/10.1002/col.22818
- A comprehensive review of mammalian pigmentation and hair-colouring systems, including oxidative and non-oxidative dye mechanisms: https://pmc.ncbi.nlm.nih.gov/articles/PMC9953601/
- Chemical analysis of eumelanin and pheomelanin in human hair colours: https://pubmed.ncbi.nlm.nih.gov/22077870/
- General chemistry of dyes, including oxidation hair dyes and developer/precursor/coupler roles: https://www.ncbi.nlm.nih.gov/books/NBK385442/

Scientific sources support general mechanisms only. They do not authorize an Elgon formula, dose, developer, or shade mapping.

## 10. Platform safety

Formula generation, chemical execution, AI chemical prediction, and manufacturer-rule mutation remain disabled. Missing colour evidence must not block consultation or other unrelated platform functions.

When formula prerequisites are missing, keep the formula action disabled and show exactly:
"غير متوفرة - بانتظار بيانات Elgon الرسمية"
