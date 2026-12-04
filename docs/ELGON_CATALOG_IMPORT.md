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


## Stage B — controlled transcription and independent review

This protocol supplements the existing import rules. It does not activate the catalog or any technical chart.

### 1. Immutable source identity

Every import/review batch must bind to one exact source artifact:
- SHA-256, byte length, page count, received time, provenance, and source record ID;
- publisher-controlled revision/date, or explicit `UNKNOWN`;
- source market and target market as separate fields;
- exact product line and SKU/pack scope, or `UNKNOWN`.

A matching digest proves byte identity only. It does not prove publisher issuance, revision currency, market equivalence, or technical approval.

### 2. Field-level review, not record-level assumption

For each catalog record, preserve separate source-backed fields:
- exact printed code (string; preserve punctuation and leading zeroes);
- printed family/category label;
- printed name, if any;
- page and visual region locator;
- record type (shade versus auxiliary product label);
- depth/reflection only when explicitly printed or separately supported by an applicable primary source.

Do not copy a family label across neighboring swatches based on row position where the heading alignment is ambiguous. Record an explicit conflict and keep the affected field unresolved.

### 3. Two-person review protocol

The initial transcriber records the exact fields inspected and the source locator. A second, distinct reviewer must independently inspect the original PDF/image region and record their own result. The second reviewer must not simply approve the first reviewer's JSON output.

Review outcomes:
- `confirmed`: the field matches the original source at the recorded locator;
- `rejected`: the field does not match the source;
- `ambiguous`: source layout or image quality does not support a reliable determination.

A disagreement or ambiguous result creates/retains a conflict. It must not be resolved by majority vote or model consensus. `independently_verified` is permitted only for the exact fields covered by a successful second review; it must not be applied to an entire record when only its code was checked.

### 4. Technical-chart cell verification

The Oxi-Cream selector must be handled as 81 independently addressable intersections. Each intersection needs:
- natural-level row coordinate;
- target-lift column coordinate;
- exact printed cell token/value;
- page-12 visual locator;
- transcription review event;
- independent review event;
- ambiguity/conflict state.

A 9×9 shape assertion proves only structural completeness. It does not prove that the values, coordinates, axis semantics, or product applicability are correct. Do not select an oxidant or interpret R/S/D as an executable instruction from this dataset.

### 5. Count and taxonomy reconciliation

Keep these quantities distinct:
- printed labels observed in the supplied artifact;
- shade entries;
- auxiliary product labels;
- manufacturer-declared “nuances” count and its defined scope;
- catalog records currently eligible for picker display.

For the supplied artifact, the recorded inventory is 101 printed labels = 95 shade entries + 6 auxiliary labels. The relationship between this arithmetic and the manufacturer's “101 nuances” wording remains unresolved until the manufacturer defines the term/count scope. Do not change the inventory taxonomy to force a count match.

### 6. Fail-closed acceptance tests

A catalog import/review implementation must reject or hold:
- duplicate printed codes after exact-string normalization rules are applied;
- missing source artifact digest or page/region locator;
- unrecognized record types;
- unsupported depth/reflection values;
- a review event whose source digest differs from the imported artifact;
- a second review by the same reviewer reference;
- a claim of independent verification without an original-artifact review event;
- unresolved field conflicts presented as verified;
- technical chart cells lacking a coordinate or source locator;
- any attempt to set execution approval through catalog metadata.

Passing these tests establishes data integrity and workflow enforcement only. It does not establish chemical correctness or authorize formula generation.
