# V0.8.0 — Moda&Styling Reflection Reference

## Source and status
Primary source: **Moda&Styling Color Manual**, section **TONAL SYSTEM**. The source URL supplied with the task was redacted in the conversation payload, so this repository records the title and section as the source locator rather than inventing a reconstructed URL.

Status: `DOCUMENTED_MANUAL_PENDING_CURRENT_JORDAN_CATALOG_CONFIRMATION`. The manual is older than the current Jordan catalog. The reference is available to Shadow modeling only; formula execution remains closed.

## Reflection digits
| Digit | Approved Shadow family | Manual label |
|---:|---|---|
| 00 | NATURAL | Double Natural |
| 1 | ASH | Ash |
| 2 | PEARL_BEIGE | Pearl; Beige is a contextual name in brown-series shade naming |
| 3 | GOLD | Gold |
| 4 | COPPER | Copper |
| 5 | RED | Red |
| 6 | MAHOGANY | Mahogany |
| 7 | VIOLET | Violet |
| 8 | BROWNS | Browns |
| 9 | OLIVES | Olives |

Digit 2 is one PEARL_BEIGE family: Pearl in blonde contexts; Beige is contextual naming in brown-series shades such as 5/82 and 7/82. Shade names are secondary evidence for contextual naming only, never for pigment strength. 8/17 being named Light Ash Pearl does not remap digit 7: digit 7 remains Violet.

## Legacy mapping
`src/domain/formula/elgon-shade-code.ts` still labels digit 2 as `BEIGE`. That parser is not changed in this slice because its broader call-site impact has not been proven safe. V0.8.0 Builder is isolated from it and uses the explicit reference registry `src/domain/formula/moda-styling-reflection-reference.ts`, where digit 2 is `PEARL_BEIGE`. This is a documented follow-up debt, not a second active mapping in Builder.

## Modeling limitations
- Current catalog shade entries have `reflection: null`; the Builder derives reflection digits from shade codes and this reference, without populating catalog reflection fields.
- 70% first digit / 30% second digit and repeated-digit 100% are uncalibrated Shadow proxies, not Elgon pigment-strength facts.
- Beige visual support via /82 is a calibratable modeling hypothesis. /38 and /81 may be offered as contextual brown-series mute hypotheses, not as Pearl equivalents.
- Catalog presence does not establish local stock availability; availability is supplied explicitly by the harness.
- No PII, formula grams, execution, export, or print is produced.
