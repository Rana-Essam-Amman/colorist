# AWR-190–AWR-194 — Elgon Reel 4 Ultra Blonde

## Scope and evidence

This implementation records the supplied Reel 4 claims as inputs and conservative rule outcomes. Shade-code evidence is checked against the repository's official Elgon Moda&Styling catalog transcription at `data/elgon/italy/moda-styling-shade-classification.json`, whose source is the official Elgon Moda&Styling chart. The catalog explicitly lists `12/0`, `12/1`, and `12/11` in its `specialFamilies.ultraBlondes` inventory. This is exact code evidence; the level-12 family alone is not used to infer a code.

The catalog transcription is partial for automated classification and its source revision/market applicability remain unknown. The VERIFIED_INPUT statuses mean only that each exact code appears in that scoped repository catalog record.

## Rules

- **AWR-190:** independently verify each of `12/0`, `12/1`, and `12/11` against the exact Ultra Blondes catalog entries. Missing entries return `BLOCKED_UNKNOWN`.
- **AWR-191:** `12/11` and `12/1` remain two separately documented components. No weights are assigned and no AWR-001 calculation is invoked.
- **AWR-192:** mix ratio is always `BLOCKED_UNKNOWN`. The reel does not state a ratio; a manual value, if entered, is recorded but not approved. No 1:1 or 50/50 default.
- **AWR-193:** the reel's two options are recorded as user-selected inputs only: 6% maps to 20 Vol; 9% maps to 30 Vol. No automatic selection and no oxidant grams. Compatibility is explicitly delegated to the existing AWR-017 path only; this Reel 4 screen does not run formula arithmetic or bypass its contextual checks.
- **AWR-194:** the cold-blonde/no-yellow/no-orange claim remains `BLOCKED_UNKNOWN`; no RGB/Lab values or manufacturer balance equation are present. No simulated color swatch or strand preview.

## Safety invariants

- `APPROVED_FOR_FORMULA_EXECUTION = false as const` remains unchanged.
- AWR-061 and AWR-142 are not modified or called.
- No protected AWR implementation is changed.
- No formula, ratio, oxidant mass, or color result is calculated.
- `executionAuthorized` remains `false`.
