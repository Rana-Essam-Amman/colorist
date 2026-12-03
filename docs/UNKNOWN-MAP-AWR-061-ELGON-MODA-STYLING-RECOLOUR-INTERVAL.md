# UNKNOWN-MAP — AWR-061 Elgon Moda&Styling re-colour interval

**Scope:** Elgon only; exact product line under review: Moda&Styling.  
**Rule state:** `BLOCKED / UNKNOWN`.  
**Execution authority:** `APPROVED_FOR_FORMULA_EXECUTION = false`.

## Finding

No official Elgon minimum interval between two Moda&Styling colour services was found in the official manufacturer materials reviewed for this change. The reviewed public technical material describes product use, first colouring, toning/darkening, root retouch, oxidant selection, and processing times. Those are not a minimum waiting period between separate colour services.

This is a bounded evidence finding: the reviewed official publications do not state a minimum interval. It does not claim that no unpublished internal Elgon guidance exists. No number of days is inferred or supplied.

## Official Elgon sources reviewed

1. **Elgon / Pidielle — Moda&Styling Sales Tools**, official Elgon-hosted PDF:  
   https://www.elgoncosmetic.net/public/Area%20Riservata/Documentazione/Dischi_Vendita/ENG/Moda-Styling_Inglese.pdf  
   Relevant section: “Coloring techniques and use specifications” / “How to use”. It lists first colouring, toning or darkening, and retouch with their mixture/developer/processing-time instructions. It does not state a minimum number of days between colour services.
2. **Elgon — official Moda&Styling product page:**  
   https://elgoncosmetic.com/en/products/moda-e-styling  
   “How to use” describes mixing with the specific Oxi Cream, application to dry unwashed hair, and rinsing after the setting time. It does not publish a minimum re-colour interval.
3. **Elgon — official Moda&Styling product page, use information:** the page describes permanent professional colouring, product line identity, mixing ratio and application. No minimum interval is stated.

The shade chart is not evidence for a re-colour interval and was not used to infer one. No other Elgon product line, retailer, salon convention, social post, or generic industry rule was used to fill the gap.

## Required runtime inputs and behavior

- Require a valid `lastColorDate`.
- Require a valid `assessmentDate` that is not earlier than `lastColorDate`.
- Require an explicit hair-condition answer; missing or `UNKNOWN` hair condition blocks and must trigger a question to the user.
- Elapsed calendar days may be calculated only as descriptive history. They are not a safety threshold and must never produce an allow decision.
- Because no official Elgon minimum interval is available in the repository as `DUAL_SOURCE_VERIFIED`, AWR-061 remains `BLOCKED_UNKNOWN` even when both dates and hair condition are present.
- Do not calculate, default, suggest, or display a minimum waiting period.
- Do not authorize formula execution or a colour service from this screen.

## Unblock requirements

AWR-061 can be reconsidered only after the repository receives an exact, applicable, current Elgon / Pidielle written protocol or official technical document that explicitly states the minimum interval for Moda&Styling, with product-line and market scope, revision/date, exact locator, and retained source artifact. The project's Elgon source-verification policy also requires the independent scientific evidence leg before a technical claim can become `DUAL_SOURCE_VERIFIED`.

Until then: `BLOCKED / UNKNOWN`.

## Trace and regression coverage

The runtime AWR-061 trace must identify the missing official interval and, when relevant, missing last-colour date, assessment date, or hair-condition answer. Regression tests cover missing/invalid dates, missing/unknown hair condition, and the invariant that different elapsed durations remain blocked in the absence of an approved Elgon interval.

**Protected invariants:** no protected AWR implementation is changed; `APPROVED_FOR_FORMULA_EXECUTION = false as const` remains unchanged.
