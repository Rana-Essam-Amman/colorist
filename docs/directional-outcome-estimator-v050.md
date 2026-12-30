# V0.5.0 — Directional Outcome Estimator Shadow

## Scope and separation from ranking

V0.4.5 ranking answers: **which catalog candidate best matches the supplied target under the established scoring policy?** It produces score and rank using the existing weights and tie-break. V0.5.0 answers a different question: **what directional risks and nominal tendencies are visible in that already-ranked candidate?**

The estimator is read-only with respect to the candidate. It does not change `score`, `rank`, component order, component ratios, or candidate selection. The orchestrator maps estimates in the same order as `formulaCandidates.candidates`, keyed by `candidateId = zoneId:rank:mainCode`. This identifier is a stable Shadow correlation key, not a new generator identity.

No exact final shade, measured result, Developer, grams, formula execution, export, or print is produced. Every estimate is `UNCALIBRATED_SHADOW` and `approvedForFormulaExecution = false`.

## Repository evidence audit

### Elgon Moda&Styling reflection digit register

AWR-001 identifies the reflection names for .0–.7 from the inspected Moda&Styling Sales Tools chart. It identifies .8 and .9 from the current line-specific catalog family/code patterns. AWR-001 records that the first suffix digit is primary and the next is secondary.

| Reflection digit | Family/name evidence | Temperature classification used by V0.5.0 | Evidence strength and boundary |
|---:|---|---|---|
| 0 | Natural / Naturals; Intense Naturals /00 | INDETERMINATE | AWR-001 names .0 Natural. The name does not establish a neutral thermal classification. |
| 1 | Ash /1; Ash Pearl /17; Intense Gray /11; Ash Brown /81 | INDETERMINATE | AWR-001 names .1 Ash. The orange + ash-target planner signal is a potential mismatch only; it does not classify .1 as cool. |
| 2 | Beige name in AWR-001; Pearl /27; Beige Brown /82 | INDETERMINATE | AWR-001 names .2 Beige; family names and secondary-digit appearances do not establish temperature. |
| 3 | Golden /3; Golden Blondes /38; Golden Ash /31 | INDETERMINATE | AWR-001 names .3 Golden. AWR-141 explicitly keeps GOLDEN distinct from YELLOW; no thermal class is established. |
| 4 | Copper /4, /44, /41, /43, /34, /42 | INDETERMINATE | AWR-001 names .4 Copper. AWR-141 maps .4 only to a limited orange-complement screening path, not a warm classification. |
| 5 | Red /5, /55, /57 | INDETERMINATE | AWR-001 names .5 Red. AWR-141 maps .5 only to a limited red-complement screening path, not a thermal classification. |
| 6 | Mahogany /6; Mahogany and Violet /6, /61 | INDETERMINATE | AWR-001 names .6 Mahogany; no thermal class is established. |
| 7 | Violet /7; Mahogany and Violet /7; Ash Pearl /17; Pearl /27 | INDETERMINATE | AWR-001 names .7 Violet; complementary-family relationships do not establish a universal temperature class for the digit. |
| 8 | Brown /85; Intense Brown /88; Ash Brown /81 | INDETERMINATE | Line-specific catalog family/code patterns support .8 = Brown; no thermal class is established. |
| 9 | Olive /9 | INDETERMINATE | Line-specific catalog family/code patterns support .9 = Olive; no thermal class is established. |

The catalog family-to-suffix audit (examples are exact entries, not generated codes) is:

| Catalog family | Observed code suffixes | Primary / secondary digit relationship |
|---|---|---|
| Naturals | no suffix | No reflection digit is parsed. |
| Intense Naturals | /00 | primary 0, secondary 0. |
| Ash | /1 | primary 1. |
| Ash Pearl | /17 | primary 1, secondary 7. |
| Intense Gray | /11 | primary 1, secondary 1. |
| Olive | /9 | primary 9. |
| Pearl | /27 | primary 2, secondary 7. |
| Golden Blondes | /38 | primary 3, secondary 8. |
| Golden Ash | /31 | primary 3, secondary 1. |
| Golden | /3 | primary 3. |
| Sand | /23 | primary 2, secondary 3. |
| Brown | /85 | primary 8, secondary 5. |
| Beige Brown | /82 | primary 8, secondary 2. |
| Intense Brown | /88 | primary 8, secondary 8. |
| Ash Brown | /81, /88 | primary 8 / secondary 1 for /81; primary 8 / secondary 8 for /88. |
| Copper | /4, /44, /41, /43, /34, /42 | primary is the first suffix digit; /34 is primary 3 / secondary 4, not the reverse. |
| Red | /5, /55, /555, /57 | primary 5; secondary follows in compound codes. |
| Mahogany and Violet | /6, /61, /7 | primary 6 or 7; /61 has secondary 1. |
| Ultra Blondes | /0, /1, /11, /13, /17, /72 | first suffix digit is primary; second is secondary where present. |
| Chroma | codes 901 and 977 | No slash suffix is parsed by the existing reflection parser. |
| Toners | /105, /107, /011, /112, /18, /71 | first suffix digit is primary; second is secondary where present. |
| Correctors | 0/0, BLUE, ANTI-RED, ORANGE, RED, VIOLET | 0/0 is the neutral diluter; named correctors are not numeric reflection suffixes. |

The full catalog family inventory was reviewed: Naturals, Intense Naturals, Ash, Ash Pearl, Intense Gray, Olive, Pearl, Golden Blondes, Golden Ash, Golden, Sand, Brown, Beige Brown, Intense Brown, Ash Brown, Copper, Red, Mahogany and Violet, Ultra Blondes, Chroma, Toners, and Correctors. No separate Mocha family appears in this catalog inventory. Compound suffixes are interpreted in their existing primary/secondary digit order. A family name alone does not establish an unlisted code or an unmapped digit's meaning.

No external-brand undertone or corrector table is used. `ADOPTED_WORKING_RULES.md` includes cross-brand educational material; it is not used to fill the thermal table.

### Underlying pigment evidence

The repository's `.agents/skills/underlying-pigment-mapping/SKILL.md` explicitly leaves levels 1–10 UNKNOWN / BLOCKED for level-specific residual pigment until exact product/process evidence, independent scientific evidence, and controlled observations exist. It forbids inferring a universal pigment sequence from level. The existing `PigmentObservation` model supports observed family and intensity, but it is not part of `HairDiagnosisSnapshot` and is not silently copied into this estimator.

Therefore `underlyingWarmth` is an optional V0.5.0-only employee observation (`LOW | MEDIUM | HIGH`). It is not a derived level-to-pigment prediction and does not change V0.4.6 contracts. When it is absent, warmth-breakthrough risk remains `INDETERMINATE` unless the target's supported reflection profile establishes a usable cool direction.

## Fields consumed

- `TargetProfile`: `targetLevel`, `primaryReflection`, optional `secondaryReflection`, optional `mutingReflection`, and `saturation`.
- `HairDiagnosisSnapshot`: `currentLevel`, `greyPercentage`, `dyeHistory`, `previousLightening`, `porosity`, `damage`, and `confidence`.
- `ServicePlannerZoneDecision`: `action`, `confidence`, `developerVol`, blockers and consultation state.
- `RankedFormulaCandidate`: `rank`, `score` (never changed), `mainCode`, `components[].code`, `components[].ratio`, `components[].shadowRole`, and unresolved Natural components.
- Catalog: exact shade-code `depth` and family; no catalog data is copied or modified.
- Orchestrator: optional `underlyingWarmth` per zone and spread of known current levels across supplied zones.

## Direction rules and thresholds

### Nominal level

For catalog components with a known numeric `depth`, the estimator computes:

`sum(depth × ratio) / sum(ratio)`

The `0/0` Diluter and any component with `shadowRole = DILUTER` are excluded. The unresolved Natural ratio is never supplied or guessed. If a non-diluter component has no known depth, the estimate is partial and confidence is reduced.

- Difference within ±0.5 level: `NEAR_TARGET`.
- More than 0.5 below the target: `DARKER_THAN_TARGET`.
- More than 0.5 above the target: `LIGHTER_THAN_TARGET`.
- A difference of at least 1 level in either direction raises the corresponding darkness/lightness risk to HIGH; a difference beyond 0.5 raises it to MEDIUM.
- The nominal level is also compared with the current diagnosis level and service action. For `LIFT_AND_DEPOSIT`, when the target is more than 0.5 level above current, lightness risk is at least MEDIUM because the lift has not been measured and Developer remains unresolved. This does not imply a Developer choice or achieved lift.
- `LIGHTEN_AND_TONE` never receives a final-family estimate; the generator's `LIGHTENING_RESULT_REQUIRED` state remains intact.

These thresholds describe a nominal catalog family only. They are not a prediction of achieved hair level.

### Reflection profile and temperature

The estimator parses the existing compound reflection digits. Each component's primary digit receives weight 2, its secondary digit weight 1, and any further digit weight 0.5; each is multiplied by the component ratio. Target weights are primary 2, secondary 1, and muting 0.5. These are explicit provisional comparison weights, not a replacement for V0.4.5 ranking weights. No thermal score is assigned to any digit because the repository evidence does not establish one.

If at least 80% of candidate reflection weight overlaps the target's specified digits, `reflectionDirection = NEAR_TARGET`, even if the temperature meaning of a digit is unknown. Otherwise the estimator compares thermal scores only for digits with a supported V0.5.0 classification. Unknown or divergent digits make the direction `INDETERMINATE`; no semantic guess fills them.

#### ESTIMATOR-THERMAL-001 — provisional Shadow thermal interpretation

Status: ADOPTED_WORKING_RULE (temporary Shadow interpretation), PROVISIONAL evidence, pending Elgon confirmation or salon calibration. This rule interprets the established reflection names in AWR-001 and the Moda&Styling catalog; it is not an official Elgon thermal specification. It does not modify AWR-001, the catalog, or ADOPTED_WORKING_RULES.md and does not open execution.

| Reflection digit | Established name | Temporary thermal class |
|---:|---|---|
| 0 | Natural | NEUTRAL |
| 1 | Ash | COOL |
| 2 | Beige | NEUTRAL |
| 3 | Golden | WARM |
| 4 | Copper | WARM |
| 5 | Red | WARM |
| 6 | Mahogany | WARM |
| 7 | Violet | COOL |
| 8 | Brown | NEUTRAL |
| 9 | Olive | COOL |

The names .0–.7 are sourced from AWR-001; Brown .8 and Olive .9 are supported by the catalog's family/code patterns. The thermal class is a provisional linguistic/color interpretation of those names, not an official brand claim. Golden is not equated with Yellow.

The weighted temperature score maps WARM=+1, NEUTRAL=0, COOL=−1. It uses the existing primary=2, secondary=1, muting=0.5 weights, multiplied by component ratio. A candidate-target score difference of at least +0.35 yields WARMER_THAN_TARGET; at most −0.35 yields COOLER_THAN_TARGET; otherwise NEAR_TARGET. Strong digit overlap (at least 80% of candidate reflection weight) remains NEAR_TARGET. Any digit without an established name or with conflicting evidence makes the affected score INDETERMINATE and lowers confidence. These are Shadow thresholds, not calibrated salon measurements.

AWR-141's .4 and .5 complementary screening bridges and the orange + ash-target / yellow + violet-target planner signals are not treated as contradictions to this temporary naming interpretation; they remain narrow screening evidence. AWR-140–143's .3 GOLDEN versus YELLOW distinction is preserved.

#### Underlying warmth risk

No underlying pigment is inferred from current level. When the employee explicitly supplies underlyingWarmth: HIGH with a COOL target, risk is HIGH; MEDIUM with a COOL target is MEDIUM; LOW with a COOL target is LOW. HIGH with a NEUTRAL target is MEDIUM. A WARM target yields LOW. No observation or an unresolved target thermal score yields INDETERMINATE.

### Saturation pressure

No absolute saturation is assigned to an individual shade code. The estimator computes a provisional color-share pressure:

`(MAIN + SUPPORT + other non-neutral color ratios, excluding NATURAL, MUTING, and Diluter) / all component ratios`

Natural, MUTING, and Diluter shares are excluded from the numerator. The target's internal reference pressures are low 0.85, medium-low 0.90, medium 0.95, and high 1.00. These are the total chromatic shares implied by the existing V0.4.5 templates after counting both MAIN and SUPPORT (low 60+25, medium-low 70+20, medium 75+20, high 85+15); they are provisional pressure references, not measured saturation. A difference of at least 0.10 yields `STRONGER_THAN_TARGET` or `SOFTER_THAN_TARGET`; otherwise it is `NEAR_TARGET`. These values are provisional calibration hypotheses informed by the existing ratio templates, not measured chroma or an Elgon specification. Incomplete Natural families and uptake-uncertain hair return `INDETERMINATE`.

### Grey and hair-condition risks

- Null grey percentage or an unresolved Natural ratio: `UNCONFIRMED`.
- Zero grey with no unresolved Natural: `LOW`.
- Grey above 40%: `MEDIUM`; above 70%: `HIGH`, unless Natural remains unresolved, in which case `UNCONFIRMED` takes precedence.
- High porosity, dry/slightly damaged, or clearly damaged / elastic hair lowers confidence and leaves uptake-dependent saturation direction INDETERMINATE. Darkness risk is raised to at least MEDIUM only when high porosity coexists with the existing porosity-sensitive reflection codes /55, /555, or /44, matching the exact scope of POROSITY_INTENSIVE_REFLECTION in src/domain/formula/chemical-brain.ts. Damage alone does not raise darkness risk because no corresponding repository rule establishes that effect. No quantitative porosity multiplier is invented.
- Previously colored/lightened history raises banding risk to MEDIUM. A supplied-zone current-level spread of at least one level raises it to MEDIUM; together they raise it to HIGH.
- Developer remains unresolved (`developerVol = null`) and lowers confidence, especially for `LIFT_AND_DEPOSIT`.
- ESTIMATOR-THERMAL-001 governs the provisional target class and underlyingWarmth risk mapping described above. No current-level-to-pigment table is inferred.
- Consultation, strand-test, blocked, and lightening-result-required generator states produce zero candidate estimates because they have zero candidates. No synthetic candidate estimate is fabricated.

## Confidence

Confidence starts from the minimum of the diagnosis and service-decision confidence, capped at 0.70, then decreases by 0.07 for each material uncertainty: unresolved/partial components, unresolved Developer, lift-and-deposit uncertainty, high porosity/damage, prior color history, inter-zone spread, unknown reflection temperature, unknown saturation direction, absent underlying-warmth observation, or pending lightening. It is clamped to [0, 1]. This is a deterministic Shadow confidence heuristic, not a calibrated probability.

## Orchestrator behavior and safety

- Each estimate is attached to its zone with candidate ID, original rank, and main code.
- Estimates preserve generator order. Candidate scores, ranks, component order, and ratios are not mutated.
- The global summary deterministically reports highest grey, warmth, darkness, lightness, and banding risks; whether any estimate is incomplete; and estimate count. `UNCONFIRMED` / `INDETERMINATE` are surfaced rather than hidden.
- `INCOMPLETE_FAMILY`, `LIGHTENING_RESULT_REQUIRED`, corrective consultation, and strand-test states remain unchanged. `READY_FOR_CONSULTATION_REVIEW` is not converted into execution instructions.
- All estimates set `calibrationStatus = UNCALIBRATED_SHADOW`, `approvedForFormulaExecution = false`, `developerVol = null`, and `developerGrams = null`. Component grams remain null by the V0.4.8 generator contract. Execution, export, and print remain closed.
