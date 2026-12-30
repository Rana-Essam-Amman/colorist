# V0.6.0 — Reference Look Dataset Foundation

## Purpose

This dataset establishes a structured, numeric description of a visual target. It stores levels, reflections, temperature, saturation, contrast, lighting bias, and confidence so later work can evaluate target-reading quality. A dataset label is a target reading, not a color formula, service decision, candidate ranking, or mixing instruction.

This slice contains no image, screenshot, video, reel, file path, URL, source name, creator, platform, or other source identity. It does not run Vision, ML, an API, a database, or client-data persistence.

## Data fields

- `lookId`: stable slot identifier from `LOOK-001` through `LOOK-030`.
- `datasetVersion`: dataset schema/data version; the initial seed uses `0.6.0`.
- `split`: `TRAIN` for slots 001–020 and `HOLDOUT` for slots 021–030.
- `labelStatus`: `DRAFT` or `CONFIRMED`. This describes the dataset annotation state; it does not mean an employee has approved a consultation target.
- `pattern`: reuses the current `ServicePattern` union.
- `zones`: enabled zones use the current target-zone identifiers: `roots`, `mid-lengths`, `ends`, and `face-frame`. Each enabled zone has a level interval (`min`, `point`, `max`), primary/secondary/muting reflections, temperature, saturation, and confidence.
- `global`: whole-look temperature, saturation, contrast, lighting bias, and confidence.

Levels are bounded to 1–10, and each interval is ordered with a maximum width of 1.5. Reflection values use the current 0–9 numeric reflection convention; non-null reflection values within one zone must be distinct. Confidence is bounded to 0–1. The validator rejects extra keys, including any field that could identify a source or carry media.

## Queue and evaluation policy

The queue is fixed at 30 unique slots:

- `LOOK-001`–`LOOK-020`: TRAIN (20 slots).
- `LOOK-021`–`LOOK-030`: HOLDOUT (10 slots).

The training selector returns only LABELED TRAIN slots, whether their annotation status is DRAFT or CONFIRMED. The separate evaluation selector returns only LABELED HOLDOUT slots. HOLDOUT is excluded from tuning and must not be used to change ranking, scoring, or decision rules. It is reserved for evaluation after its labels are complete.

Queue status is derived from the presence of a dataset seed: `LABELED` when a seed exists, otherwise `UNLABELED`.

## Seed status

### LOOK-001 — LABELED / TRAIN

- Pattern: `GLOBAL`, the current pattern for one overall color target.
- Level range: min 6.5, point 6.8, max 7.0.
- Reflections: primary 4, secondary 3, muting 8.
- Temperature: WARM.
- Saturation: HIGH.
- Global contrast: LOW.
- Lighting bias: UNKNOWN.
- Confidence: 0.7.

The same approved reading is assigned to each of the four enabled zones. No difference between zones was measured in this annotation; repeating the reading is a representation of one global target, not a claim that the zones differ or have been independently measured.

### LOOK-002 — UNLABELED / TRAIN

The repository's prior Balayage material records the technique name but does not provide a complete numeric target reading with zone levels and reflections. No numeric Balayage target is inferred, so this slot remains UNLABELED.

### LOOK-003–LOOK-030 — UNLABELED

No other look is seeded. Slots 021–030 remain reserved for HOLDOUT evaluation.

## Draft target conversion and employee review

The conversion helper maps each enabled zone to a draft target reading containing the point level, interval, reflections, and confidence. It does not create a `TargetProfile` marked `EMPLOYEE_CONFIRMED`, call the Orchestrator, generate candidates, or calculate a formula or grams.

The employee must review and confirm or edit the reading in a later consultation step before it can be used as an employee-confirmed target for simulation.

## Future Vision boundary

A later Vision component may propose a structured reading only. The employee remains responsible for reviewing or changing that reading. The deterministic application engine—not Vision—continues to decide service classification and candidate generation. This dataset foundation does not implement that future component.
