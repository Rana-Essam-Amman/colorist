# V0.6.6 — Target Observation Contract

## Purpose and authority

A target observation is a deterministic, privacy-bounded record of a proposed visual
or descriptive target. A model or measurement may propose readings only. An employee
must confirm the target before it is treated as employee-confirmed. A correction is
stored separately and never overwrites the original zone readings.

This module is a pure contract. It is not connected to the interface, Expert Case
Record, a production workflow, or a formula path.

## Source and provenance

- \`targetSource\` describes what the observation is about: client photo, reference look,
  employee description, or salon result.
- \`provenanceKind\` describes who or what produced the reading: human employee,
  open source model, external teacher, reference dataset, or deterministic measurement.
- \`adapterId\` is an opaque identifier, not a brand, external source name, or URL.
  Model, teacher, and deterministic measurement provenance require an adapter ID.
  Human employee provenance does not allow adapter metadata.
- \`adapterVersion\` is a simple version string and is only allowed with an adapter ID.
- A reference look requires an opaque \`targetReferenceId\`.

Future open source adapters must enter through this contract. No adapter, model,
network access, image bytes, URL, or external dependency is added by this slice.

## Image quality and uncertainty

The image quality record contains lighting, white balance, sharpness, hair coverage,
occlusion, and optional segmentation confidence. These are bounded categorical or
numeric observations. They do not identify a person or retain an image.

The assessment returns one of four statuses:

1. \`READY_FOR_EMPLOYEE_CONFIRMATION\`
2. \`NEEDS_BETTER_PHOTO\`
3. \`NEEDS_EMPLOYEE_READING\`
4. \`REJECTED\`

Photo reasons take priority over reading reasons, but all applicable reasons are
returned in the declared stable order. An employee rejection returns only its
rejection reason.

## Pattern and zone readings

The pattern record describes technique, placement, transition, and confidence.
Each of root, mid, and ends has an explicit level, reflection vector, warmth,
saturation, contrast, confidence, optional measured Lab values, and optional
cluster share. Unknown values remain explicit; no free text is accepted.

## Confirmation and corrections

The confirmation state is proposed, confirmed, corrected, or rejected. The timestamp,
corrected levels, and reason code must agree with that state. A corrected level is
kept in \`correctedLevels\`; the original \`zones\` readings remain unchanged.
\`effectiveZoneLevel\` selects a correction when present and otherwise the original
zone level.

## Target summary

The summary is compatible with the Expert Case Record target shape and contains only
source, reference ID, level, reflections, warmth, saturation, contrast, and the
employee-confirmed flag.

The summary level is a weighted average of effective non-null zone levels:

- root: 0.25
- mid: 0.35
- ends: 0.40

Weights are redistributed proportionally across zones with a level. The result is
rounded to the nearest tenth. Reflections are read in mid, ends, root order,
deduplicated, and capped at three values. Descriptive attributes use the majority
of known zone values; ties prefer mid, then ends, then root.

## Explicit non-goals and safety

This slice adds no vision model, image ingestion, binary data, URL input, persistence,
interface, or production integration. It does not generate a service, dye formula,
developer selection, or gram quantity. No formula execution is authorized.
Actual dye execution remains closed.
