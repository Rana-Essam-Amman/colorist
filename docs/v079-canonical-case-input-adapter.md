# V0.7.9 — Canonical Case Input Adapter

## Scope and safety

This slice adds a structured target-appearance record and a deterministic adapter into Expert Decision Context. It does not change ranking, blend solving, developer ranking, solver behavior, service thresholds, oxygen selection, or formula generation. The adapter only prepares context data. Execution remains shadow-only; formula execution approval remains false and confirmed developer grams remain null.

## TargetAppearance

The object stores:
- `primaryReflectionFamily`: one recognized family, with `COPPER` in the case fixture.
- `primaryIntensityPercent`: an explicit inclusive `{ min, max }` range, preserving 35–40.
- `secondaryReflectionFamily`: a recognized family or null.
- `secondaryIntensityPercent`: 0–100 or null when unknown; null is retained in the fixture.
- `shine`: LOW, MEDIUM, HIGH, or UNKNOWN.

Validation rejects unknown fields, unknown family/shine values, required fields absent, non-finite or out-of-range percentages, min greater than max, and duplicate primary/secondary families. No free-text field is accepted, so the object cannot carry client names or notes.

## Adapter mapping

- Employee porosity NORMAL maps to Expert MEDIUM as an explicit semantic equivalence. UNKNOWN remains UNKNOWN.
- Employee porosity is global in the current employee contract. Until the employee UI collects per-zone porosity with buttons, the adapter copies that single reading to root, mid, ends, and face-frame. This is a declared data-shape assumption, not four separate observations.
- NATURAL history maps to NONE; PREVIOUSLY_LIGHTENED maps to BLEACH. PREVIOUSLY_COLORED and empty history map to UNKNOWN because the current employee field does not identify permanent/demi/semi services.
- The adapter does not parse currentShadeCode, convert targetReflection into numeric reflection codes, or invent strand thickness, density, zone levels, damage, elasticity, banding, scalp sensitivity, allergy status, or service history. Those must be supplied as explicit diagnosis readings. In the future employee UI, these readings must be gathered through structured button controls rather than free text.
- TargetAppearance is preserved in TargetSummary and Expert Context only; no consumer in ranking, service thresholds, or developer selection reads it in this slice.

## Harness

The case-5 fixture uses employee inputs for natural uncolored level 5, zero grey, and NORMAL porosity. Any additional diagnosis readings in the fixture (zone levels 5, natural existing color, no damage/banding, no grey, employee confirmation) are explicit synthetic test assumptions, not facts about a client. Strand thickness and density remain UNKNOWN. The target appearance is COPPER primary at 35–40%, BEIGE secondary with unknown intensity, and HIGH shine.

The harness asserts that NORMAL no longer creates the HAIR_POROSITY blocker. It does not manufacture absent information to guarantee a ready service decision. Any subsequent blockers remain visible from the actual Expert assessment. The absence of a blend-candidate builder is not suppressed or replaced by invented candidates.
