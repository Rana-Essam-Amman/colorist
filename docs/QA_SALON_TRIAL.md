# Salon Trial — synthetic workflow verification

## Purpose

This is a synthetic end-to-end salon workflow trial using the existing employee input screen and processing timer. It is not a customer record, a product instruction, or approval to execute a chemical formula.

## Requested scenario

- Current catalog shade: `7/3`.
- Client target description: brown-red between levels `6` and `6.5`.
- Grey: `30%`.
- Porosity: `NORMAL`.
- Staff-entered total weight: `60 g`.
- Manual timer: `35 minutes`, with a midpoint Check Please and an end alarm.

The UI test selects catalog reflection `/55` solely as an explicit test input for exercising the existing reflection guard. It does **not** claim that `/55` is an approved match for the descriptive brown-red target.

## Expected formula-engine result — preserved guard

The current employee-input path passes the fractional target level and grey percentage to the existing derivation engine, then checks that the derived components match the staff-selected reflection. With grey present, the engine's existing grey-coverage path does not authorize an undocumented reflective blend. The employee presentation layer therefore blocks a result whose derived `/00` coverage components do not match the selected `/55` reflection.

Expected outcome for this exact trial:
- Inputs are recorded in the local trial audit.
- Formula status is `BLOCKED - NO VALID DERIVATION`.
- No formula components are presented as an approved mix.
- The entered `60 g` is recorded, but is **not converted to component grams** because the formula is blocked.
- No formula, ratio, shade mapping, or corrector dose is added to the engine.

This is intentional: meeting the requested “fractional formula + gram conversion” outcome would require changing the protected derivation behavior or supplying a separately approved manufacturer-backed rule. Neither is part of this PR.

## Trial event log

The employee screen now records the following in-memory events:
1. Staff-entered inputs (current shade, target level, reflection selector, grey, porosity, total weight).
2. Derived formula status and either its fractions or the block reason.
3. Gram conversion status; blocked trials explicitly state that conversion was not performed.
4. Timer start, midpoint Check Please, automatic resume, and completion.

The audit is **session-local only**. It is not sent to the API, stored in local storage, or retained after the page is closed. No identifying customer data is collected.

## Timer behavior

The existing timer remains a manual 35-minute timer with a midpoint check at 17 minutes 30 seconds. The existing audio/vibration alarm implementation is unchanged. The E2E test advances the browser clock to verify the check and finished states; CI cannot prove that a physical device speaker emits audible sound.

## Scope and invariants

- No changes to formula engine or derivation logic.
- No new formulas, mixtures, shade mappings, or application instructions.
- No changes to skills, AWRs, product catalog, or Gate.
- `approved_for_formula_execution = false` remains unchanged.
- No API persistence or real customer data.
- The human owner must review the PR; do not merge without explicit approval and green CI.
