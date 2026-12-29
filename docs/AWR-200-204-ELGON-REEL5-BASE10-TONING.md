# AWR-200–AWR-204 — Elgon Reel 5 BASE 10 + Toning

## Scope and catalog evidence

This implementation records only the supplied Reel 5 claims: BASE 10; Toning codes 11.1, 12, 5.56, and 12.71; the stated 2cm input for 5.56; the named functions; and the absence of an oxidant instruction.

Code verification uses exact membership in the repository's scoped Elgon Moda&Styling catalog transcription at `data/elgon/italy/moda-styling-shade-classification.json`. BASE 10 is present as the exact string `10` in `naturalShadeCodes`; this is an explicit catalog code check, not an inference from the level scale. The four Toning codes are checked independently against explicit shade-code inventories. The catalog transcription is partial and scoped to Moda&Styling; a missing entry means BLOCKED_UNKNOWN in this inspected catalog only, not proof that the code does not exist in every Elgon product line.

## Rules

- **AWR-200:** verify BASE 10 only by exact code membership. Never infer it from level 10.
- **AWR-201:** independently check 11.1, 12, 5.56, and 12.71. Missing exact entries return BLOCKED_UNKNOWN; no inference from a name or level.
- **AWR-202:** 2cm is recorded only for 5.56, with unit cm and source REEL_INPUT. It is not grams. No cm-to-grams conversion or inferred mass. Other selected-code quantities remain BLOCKED_UNKNOWN.
- **AWR-203:** all four described functions remain BLOCKED_UNKNOWN. They are named claims only; there is no documented Elgon equation or RGB/Lab evidence. No simulated color strand or swatch.
- **AWR-204:** oxidant and percentage remain BLOCKED_UNKNOWN because the reel supplies neither. No 6%, 9%, Vol, or oxidant grams are invented.

## Safety invariants

- `APPROVED_FOR_FORMULA_EXECUTION = false as const` remains unchanged.
- AWR-061, AWR-142, and AWR-190–AWR-194 are not modified.
- No formula, oxidant, mass, color equation, or simulated color result is calculated.
- `executionAuthorized` remains `false`.
