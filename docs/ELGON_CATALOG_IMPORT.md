# Elgon Italy catalog import protocol

## Non-negotiable accuracy contract

The Italian Elgon manufacturer page is the selected authority for the first Moda&Styling catalog. Its published count of 101 is a claim to reconcile, not permission to fabricate or infer missing entries.

- The catalog manifest starts with zero shade records intentionally.
- Never populate shade codes from memory, third-party retailers, generic numbering conventions, or the older user-provided checklist without checking the selected Italian chart.
- Every shade requires the exact printed code, printed name/family, and a page/visual locator.
- Every shade must be visually checked against the original swatch. OCR output is a candidate transcription only.
- A second independent review is required before a shade can be marked `independently_verified`.
- A catalog is not complete until the actual shade records reconcile to the manufacturer's stated 101 and every discrepancy is explained.
- Do not derive colorimetric coordinates from swatch screenshots. Screen/print color is not calibrated physical hair color.

## Technical-rule separation

Shade identity and formulation rules are different datasets. A shade appearing in the catalog does not authorize a formula.

Every technical rule must record:
- manufacturer source URL and document revision/date;
- exact page, table, or section locator;
- applicable product line, shade family, service, hair zone, and conditions;
- exact input/output units and ratio convention;
- evidence status and independent professional reviewer.

Only current, applicable manufacturer instructions may be activated as manufacturer-approved. Older manuals and regional distributor pages remain supporting evidence until reconciled.

## Formula engine release gates

1. Resolve actual starting level separately for roots, mid-lengths, and ends.
2. Record artificial color history separately from natural level.
3. Diagnose grey percentage and distribution, resistance, porosity, elasticity, and hair/scalp condition.
4. Classify the requested service and target level/reflection.
5. Match only an applicable, verified rule set.
6. Calculate grams using the deterministic mass arithmetic; show color mass, oxidant mass, ratio convention, and total.
7. Generate zone-specific instructions and a deterministic application map from the same plan object.
8. If a required variable is unknown, the rule conflicts, or hair history is unsafe/ambiguous, return review-required or blocked; never fill gaps with guessed grams.

## Tests required

- Exact catalog count and unique shade codes.
- No unverified shade may enter the active picker.
- No unverified/retired/contradictory technical rule may enter the formula engine.
- Mass conservation and scaling properties.
- Roots and lengths/ends must not accidentally share a formula.
- Grey percentage boundaries and resistant-grey cases only after source-backed rules exist.
- Every generated map zone must reference a formula zone from the same plan revision.
- Safety blocks dominate all recommendation states.
