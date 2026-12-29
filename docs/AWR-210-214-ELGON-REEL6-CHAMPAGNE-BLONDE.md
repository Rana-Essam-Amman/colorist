# Phase 2 — Reel 6: Champagne Blonde (AWR-210–AWR-214)

Source supplied for implementation: @elgoniran Reel 6. The reel states BASE 10, formula codes 10/3 + 11/1, and the claimed result name Champagne Blonde.

## Evidence scope

- AWR-210: BASE 10 is checked as an exact entry in the inspected Elgon Moda&Styling `naturalShadeCodes` inventory. No inference from depth level 10.
- AWR-211: 10/3 and 11/1 are checked independently against all exact shade-code arrays in the inspected Moda&Styling inventory (natural, fashion, and special families). Neither code is listed in this inspected inventory; both are therefore BLOCKED_UNKNOWN only within that scope. This is not a claim about every Elgon product line.
- AWR-212: no mix ratio appears in the reel. BLOCKED_UNKNOWN; manual input required. No 1:1 or 50/50 assumption.
- AWR-213: no oxidant or oxidant percentage appears in the reel. BLOCKED_UNKNOWN; manual input required. No percentage or grams are inferred.
- AWR-214: Champagne Blonde is stored as a name only. BLOCKED_UNKNOWN without a documented Elgon equation or RGB/Lab values; displayColor remains null and no simulated swatch is produced.

## Safety boundary

`APPROVED_FOR_FORMULA_EXECUTION` remains false. This feature records evidence only and does not calculate, recommend, preview, or authorize a formula. Existing protected AWR rules are not modified.

## Runtime trace contract

The Reel 6 evaluator emits a separate supplemental Reel Evidence Layer trace at runtime. Each trace step contains exactly `step`, `rule`, and `detail`; status values remain in the evidence result model and are not trace-step keys.

CI serializes the runtime engine trace and Reel Evidence Layer trace as separate arrays between `ENGINE_TRACE_OUTPUT_BEGIN` and `ENGINE_TRACE_OUTPUT_END`. The engine array is obtained directly from `evaluateExperimentalFormula` and independently retains its Step 12 `AWR-019` regression. The Reel Evidence Layer array is obtained directly from `evaluateReel6ChampagneBlonde`. The arrays are not merged or renumbered, and the supplemental reel layer does not represent execution of engine layers 0–11.

The reel is a documentation source only. It cannot establish a manufacturer ratio, oxidant, product compatibility, timing, dose, or formula. Formula generation and chemical execution remain disabled.
