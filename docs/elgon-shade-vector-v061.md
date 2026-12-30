# Elgon Shade Vector Foundation — V0.6.1

## Purpose and Shadow boundary

This module is an independent, deterministic Shadow foundation for translating Elgon Moda&Styling code shapes into an initial numeric shade vector. It is not imported by an active runtime path.

All numeric priors are UNCALIBRATED. They are modelling defaults for later research and calibration, not measured chemical facts. This slice does not generate a formula, rank candidates, select shades, calculate developer, grams, or processing time. Formula execution, export, and print remain closed. The module does not alter approvedForFormulaExecution, developerGramsConfirmed, SHADOW state, or any current runtime decision.

## Catalog source and audit

The source of truth used for coverage is data/elgon/italy/moda-styling.catalog.json. The existing employee catalog module imports that JSON directly, and the repository catalog test imports it as JSON with a typed import attribute. The V0.6.1 test imports the same file and maps each existing entry to a descriptor; no second catalog or copied code list is created.

At the audited Base, the file contains 101 entries: 95 shade entries and six auxiliary_color_product entries. The family breakdown is:

- Naturals 9; Intense Naturals 6
- Ash 5; Ash Pearl 3; Intense Gray 6
- Olive 5; Pearl 3
- Golden Blondes 3; Golden Ash 3; Golden 6; Sand 1
- Brown 4; Beige Brown 2; Intense Brown 3; Ash Brown 6
- Copper 6; Red 6; Mahogany and Violet 4
- Ultra Blondes 6; Chroma 2; Toners 6; Correctors 6

The family counts describe the current file and do not resolve separate manufacturer count statements or establish a new catalog baseline.

Catalog product-kind mapping for the coverage test:
- 81 ordinary shade entries → SHADE
- six Ultra Blondes entries → HIGH_LIFT
- six Toners entries → TONER
- two Chroma entries → CHROMA
- 0/0 → AUXILIARY_COLOR_PRODUCT
- five named correctors → CORRECTOR

At Base, the coverage summary is derived 93, special 8, unresolved classification 0, invalid 0, total 101. Form counts are PLAIN_LEVEL 9, LEVEL_REFLECTION 84, ZERO_ZERO 1, CORRECTOR_NAME 5, CHROMA_CODE 2, SPECIAL_UNRESOLVED_CONFIRMATION 0. No entry is silently omitted. The counts are calculated from the imported source by tests, not maintained as a second catalog.

## Reflection axes

| Digit | Key | English | Arabic | Temperature class | Temperature prior |
|---:|---|---|---|---|---:|
| 0 | NATURAL | Natural | طبيعي | NEUTRAL | 0.00 |
| 1 | ASH | Ash | رمادي | COOL | -0.75 |
| 2 | PEARL | Pearl | لؤلؤي | COOL | -0.45 |
| 3 | GOLD | Gold | ذهبي | WARM | 0.65 |
| 4 | COPPER | Copper | نحاسي | WARM | 0.90 |
| 5 | RED | Red | أحمر | WARM | 0.80 |
| 6 | MAHOGANY | Mahogany | ماهوجني | WARM | 0.25 |
| 7 | VIOLET | Violet | بنفسجي | COOL | -0.65 |
| 8 | BROWN | Brown | بني | NEUTRAL | 0.10 |
| 9 | OLIVE | Olive | زيتوني | COOL | -0.20 |

00 is DOUBLE_NATURAL, a strengthened Natural base, and is not an additional reflection axis. The new module uses the approved V0.6.1 map independently.

## Existing definition retained as disputed

The existing source-backed classification file data/elgon/italy/moda-styling-shade-classification.json names digit 2 as Beige in its reflectionScale. The existing runtime parser src/domain/formula/elgon-shade-code.ts also maps digit 2 to BEIGE in REFLECTIONS, and its test src/domain/formula/elgon-shade-code.test.ts asserts that mapping. Those definitions remain untouched.

V0.6.1 uses PEARL for digit 2 as directed for this independent Shadow foundation. The difference is recorded as DISPUTED_DISPUTED_ELGON_MAPPING. No current runtime interpretation is silently replaced.

## Parser forms and product metadata

The parser returns a controlled VALID or INVALID result and does not throw for ordinary malformed code input.

- PLAIN_LEVEL: a plain level such as 7. It receives a Natural prior.
- LEVEL_REFLECTION: a level followed by one to three reflection digits, such as 7/43, 7/00, or 10/105.
- ZERO_ZERO: the exact auxiliary code 0/0; it has no nominal level or reflection vector.
- CORRECTOR_NAME: a named corrector confirmed by descriptor metadata. BLUE, GREEN, ORANGE, RED, VIOLET, and ANTI-RED are recognized names. ANTI-RED is not translated to GREEN.
- CHROMA_CODE: a numeric Chroma code only when descriptor metadata explicitly identifies CHROMA.
- SPECIAL_UNRESOLVED_CONFIRMATION: a special-looking code without sufficient product metadata, including 901 without a Chroma descriptor.

The numeric forms 11 and 12 are tagged HIGH_LIFT and are not treated as ordinary target depths. The current chart has six level-12 Ultra Blondes entries; 11/1 is accepted as a derived High Lift shape for this foundation, not asserted as a catalog entry.

The catalog has Chroma codes 901 and 977, six Toner codes (10/105, 10/107, 10/011, 10/112, 10/18, 10/71), six level-12 Ultra Blondes codes, and the six auxiliary corrector-section entries. It does not contain 911, 944, or 955. Numeric codes in the 9xx family remain unresolved unless descriptor metadata explicitly confirms Chroma.

## Reflection weights

These are uncalibrated starting weights:
- One reflection digit: 1.00.
- Two different digits: primary 0.65, secondary 0.35.
- Three digits: 0.50, 0.30, 0.20.
- Repeated axes are combined by addition, so weights total 1.00 for ordinary vectors.
- A plain level receives Natural weight 1.00 as a prior.
- /0 receives Natural weight 1.00.
- /00 receives Natural weight 1.00 and DOUBLE_NATURAL presence.
- 0/0, Corrector, Chroma, and unresolved special forms receive an empty reflection map.

Examples:
- 7/43 → COPPER 0.65, GOLD 0.35.
- 6/38 → GOLD 0.65, BROWN 0.35.
- 7/44 → COPPER 1.00, INTENSE.
- 8/17 → ASH 0.65, VIOLET 0.35.
- 9/27 → PEARL 0.65, VIOLET 0.35.
- 5/555 → RED 1.00, TRIPLE.
- 10/105 → ASH 0.50, NATURAL 0.30, RED 0.20.

## Temperature, saturation, and pigment-load priors

Temperature and saturation are weighted averages over the reflection map, using the values in the axis table and the following saturation values:

| Axis | Saturation prior |
|---|---:|
| NATURAL | 0.15 |
| ASH | 0.35 |
| PEARL | 0.30 |
| GOLD | 0.65 |
| COPPER | 0.90 |
| RED | 0.95 |
| MAHOGANY | 0.75 |
| VIOLET | 0.70 |
| BROWN | 0.45 |
| OLIVE | 0.50 |

Intensity multiplier applies only to saturation and pigment load: STANDARD 1.00, INTENSE 1.15, TRIPLE 1.30; results are capped at 1.00.

Base pigment load is (11 - level) / 10 for levels 1–10, and 0.05 for levels 11 and 12. DOUBLE_NATURAL adds 0.10 before the intensity multiplier and cap. 0/0, Corrector, Chroma, and unresolved special forms have null priors. Opacity, grey coverage, and lift priors are always null.

For 7/44, saturation reaches 1.00 after the intensity multiplier and pigment load is 0.46. Compared with 7/4 at the same level, both values are higher. A level-6 code has a higher base pigment load than level 7 by the supplied level formula; the multiplier does not reverse that level relationship.

## Underlying pigment prior

Underlying pigment families are independent of reflection axes:
- Level 1: BLUE 1.00
- Level 2: BLUE 0.65, VIOLET 0.35
- Level 3: VIOLET 0.55, RED 0.45
- Level 4: RED 0.80, VIOLET 0.20
- Level 5: RED 0.55, ORANGE 0.45
- Level 6: ORANGE 0.65, RED 0.35
- Level 7: ORANGE 0.85, YELLOW 0.15
- Level 8: ORANGE 0.45, YELLOW 0.55
- Level 9: YELLOW 1.00
- Level 10: YELLOW 1.00

Decimal levels from 1 through 10 are linearly interpolated between adjacent integer levels, then normalized to a sum of 1. Intensity prior is (11 - level) / 10. Level 6.5 yields ORANGE 0.75, RED 0.175, YELLOW 0.075, with intensity prior 0.45.

Neutralizer ontology only, with no quantities:
- BLUE → ORANGE
- VIOLET → YELLOW
- GREEN → RED
- RED → GREEN or OLIVE
- ORANGE → BLUE

Ash is not treated as BLUE, and Gold is not treated as YELLOW. No corrector quantity is calculated.

## Unresolved classification and calibration

Unresolved classification means the code shape is recognizable as a special family but the supplied descriptor does not establish the product classification required for a vector. The code remains visible in pendingCodes and receives no invented reflection weights or numeric priors. A descriptor with explicit CHROMA metadata can classify 901 as CHROMA; without it, 901 remains unresolved. Named correctors require an explicit corrector product kind or an explicit matching descriptor name.

All numeric values in this module are UNCALIBRATED. Provenance distinguishes repository descriptors, derived defaults, and unresolved manufacturer classification. Prior confidence is deliberately conservative and is not a probability of chemical truth.

## Verification boundary

- No active Runtime path imports this module.
- No UI, Adapter, Orchestrator, Service Planner, Candidate Generator, Ranking, Estimator, catalog data, inventory baseline, or protected gate file is changed.
- No formula, developer, grams, timer, or execution path is added.
- No Vision, ML, external API, SQLite, or client data persistence is added.
- No customer or Reference Look source identity is read or stored.
- approvedForFormulaExecution remains false; developerGramsConfirmed remains null; SHADOW and UNCALIBRATED remain the applicable states.
- Execution, export, and print remain closed.
