# Verification counts and Reel 1 screen-only boundary

## Journey and scenario counts

The correct coverage statement is:

**6 رحلات E2E + 4 اختبارات سيناريو بتغطي 16 سيناريو تدريبي**

These are two different test layers:

- **6 browser E2E tests:** `tests/e2e/salon-workflow.spec.ts`.
- **4 scenario-library tests:** `tests/domain/professional-salon-scenarios.test.ts`, validating the 16 synthetic scenarios in the professional salon scenario library.

The four scenario-library tests are not four additional browser journeys. Do not describe the combined count as “10 E2E journeys” or “10/10 E2E”.

## Reel 1 integration in the experimental formula engine

This section documents the existing integration; it does not change runtime behavior.

- `ExperimentalFormulaInput.reel1Technique` is an optional input evaluated by `evaluateReel1Technique`.
- The result is a separate `Reel1TechniqueResult`; its `executionAuthorized` value is always `false`.
- Its decision records are appended to the experimental trace as Reel 1 evidence-screen records. This is a recording/review screen only, not a formula calculation path.
- `manualMixRatio` and `manualOxidant` are staff-entered strings only. The Reel 1 layer does not calculate, normalize, validate against an invented target, or infer either value.
- In particular, AWR-164 records a manually supplied oxidant label only. It does not infer a Vol strength from the reel. The existing AWR-017 check can assess a supplied oxidant value under its own existing rule; that check is not a Reel 1-derived recommendation.
- Reel 1 supplies no dose, processing time, or oxidant strength. The Reel 1 integration derives **no dose, no processing time, and no Vol** from the reel.
- The experimental engine has other pre-existing AWR calculation branches. Those remain separate from `reel1Technique`; their presence in the same engine must not be described as Reel 1 inference.

Relevant implementation and regression evidence:

- `src/domain/formula/experimental-formula-engine.ts` — optional input, evaluator call, separate result, and trace recording.
- `src/domain/formula/reel1-technique-safety.ts` — screen decisions; manual ratio/oxidant remain recorded-only inputs.
- `src/domain/formula/reel1-technique-safety.test.ts` — verifies the recorded-only ratio/oxidant behavior and `executionAuthorized: false`.

## Preserved safety invariants

- `approved_for_formula_execution = false` remains unchanged.
- No V2 logic or existing AWR is changed by this documentation update.
- The closed catalog remains limited to Elgon Moda & Styling; Elgon Oxi-Cream 10/20/30/40 Vol; `BLEACH_GREEN_STRONG`, `BLEACH_PURPLE_ANTI_YELLOW`, and `BLEACH_GREEN_CLAY`.
- No product, shade, bleach, strength, ratio, dose, time, or compatibility entry is added or inferred.
- This change is documentation-only; no test source or application source is modified.
