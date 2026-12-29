---
name: colorist-formula-trace
description: Define and validate the runtime-generated, AWR-linked execution trace for Elgon-only Colorist formula analysis, including fail-closed outcomes and exact CI trace framing.
---

# Colorist Formula Trace

**Status:** REVIEW_REQUIRED  
**Scope:** Elgon-only formula-analysis execution trace.  
**Execution authority:** This skill defines trace integrity. It does not approve a formula, dose, developer, or chemical execution.

## 1. Mission

Every formula-analysis calculation must produce an auditable trace as the calculation runs. The trace is an execution artifact, not a report reconstructed after calculation.

The trace must make it possible to verify:
- which supported analysis layers actually ran;
- which AWR rule governed each recorded step;
- what was evaluated, calculated, or blocked;
- why any output field is UNKNOWN;
- that the trace corresponds to the exact runtime result and input.

No calculation without a trace. No post-hoc manual trace authoring.

## 2. Elgon-only authority

This skill applies only when the resolved brand is exactly `ELGON`.

- Missing, empty, unknown, or any other brand value must fail closed with UNKNOWN.
- Only official Elgon manufacturer catalogues and technical material may establish Elgon shade codes, reflection names, product identities, product-line scope, ratios, doses, or oxidant instructions.
- Never infer a missing code, reflection, product identity, or technical value.
- General colour theory may describe hue relationships, but it cannot establish an Elgon shade code, corrector identity, dose, ratio, developer, or product compatibility.
- Product-line-specific percentages remain restricted to the exact product line and source revision that publishes them.
- Formula generation and chemical execution authorization remain disabled. Preserve `APPROVED_FOR_FORMULA_EXECUTION = false`.

## 3. Trace step schema

Every step must contain exactly these three keys and no others:

```json
{
  "step": 1,
  "rule": "AWR-036",
  "detail": "تم التحقق من أن العلامة التجارية هي Elgon."
}
```

Requirements:
1. `step` is a positive integer, starts at 1, and increments by exactly one.
2. `rule` is one exact identifier matching `AWR-[0-9]{3}`; it may never be absent, null, blank, or free text.
3. `detail` is a short Arabic description of the operation, decision, or blocking reason.
4. No extra keys, nested metadata, timestamps, or manually attached summaries are allowed inside a step.
5. The step is appended at the point the corresponding rule executes, using the same execution path and data that produce the result.
6. Do not emit a success-shaped step for a rule that did not execute.
7. A blocked or UNKNOWN decision is itself traceable and must identify the missing field and stopping AWR rule.

## 4. Layer-to-rule contract

The following layer order is mandatory. Each layer that executes must appear in the trace. A layer that is blocked before execution must still have an explicit UNKNOWN/BLOCKED trace event identifying the gate that stopped it; do not fabricate downstream calculations.

| Layer | Responsibility | Permitted AWR identifiers |
|---:|---|---|
| 0 | Brand Gate | AWR-036 |
| 1 | Parsing | AWR-030, AWR-031, AWR-032, AWR-033 |
| 2 | Level | AWR-031, AWR-019 |
| 3 | Reflection | AWR-032, AWR-035, AWR-023 |
| 4 | Corrector Mixing | AWR-020, AWR-021, AWR-022 |
| 5 | Diagnosis Gate | AWR-024, AWR-023 |
| 6 | Dose Gate | AWR-026, AWR-016 |
| 7 | Oxidant | AWR-018, AWR-017 |
| 8 | Mode: MIXING vs TECHNIQUE | AWR-040, AWR-041, AWR-042, AWR-043, AWR-044, AWR-045 |
| 9 | Elgon Shampoo Correction Guard | AWR-050, AWR-051, AWR-052, AWR-053 |
| 10 | Elgon Safety Boundaries | AWR-060, AWR-061, AWR-062, AWR-063 |
| 11 | General Educational Technique Screens (user-supplied; not Elgon product protocol) | AWR-140, AWR-141, AWR-142, AWR-143 |

A trace is incomplete if an applicable layer has no trace event, even when the final result appears correct.

Each emitted step has one AWR identifier only. When multiple AWR rules actually execute within one layer, record each actual rule execution in its own sequential step. Do not invent an AWR identifier to make a layer appear complete. The validation report must separately prove layer coverage and rule execution coverage.

## 5. Layer behaviour and stop conditions

### Layer 0 — Brand Gate

- Accept only exact resolved brand `ELGON`.
- Missing, empty, malformed, unknown, or non-Elgon brand returns UNKNOWN.
- Record AWR-036 and the exact brand-gate reason.
- Do not run shade parsing or any downstream layer after this gate fails.

### Layer 1 — Parsing

- Parse the printed Elgon shade code into depth/level, first reflection, and optional second reflection using only the verified Elgon format.
- Preserve the original printed code and the order of its components.
- The first reflection has precedence over the second reflection.
- Never sort or normalize reflection order.
- Distinct inputs such as `10.13` and `10.31` must remain distinct.
- A code or component not established by the applicable official Elgon catalogue returns UNKNOWN; do not interpolate or borrow a mapping.

### Layer 2 — Level

- Compare current and target levels only after both values are valid under the applicable Elgon evidence.
- If the target is higher/lighter than the current level, record the mandatory pre-lightening requirement.
- Do not calculate a lift amount or imply that a colour deposit will lighten previously coloured hair.
- Unknown or unsupported levels stop this layer with UNKNOWN.

### Layer 3 — Reflection

- Resolve reflection labels and their correction role only from the applicable Elgon catalogue.
- A generic colour-theory relationship is not sufficient to infer an Elgon reflection code.
- Unsupported or ambiguous reflection mapping returns UNKNOWN.

### Layer 4 — Corrector Mixing

- General colour theory may evaluate the supplied hue relationship:
  - blue + yellow = green;
  - red + yellow = orange;
  - blue + red = violet;
  - blue + yellow + red = neutral brown;
  - blue opposes orange, green opposes red, and violet opposes yellow.
- These are conceptual colour relationships, not product-specific recipes.
- Do not infer an Elgon corrector SKU, shade code, amount, or compatibility from the colour relationship alone.

### Layer 5 — Diagnosis Gate

- No corrector recommendation is allowed unless `Unwanted_Reflection` is present and valid.
- Missing or unknown diagnosis data returns UNKNOWN and records the stopping rule.
- A generic target tone does not substitute for the observed unwanted reflection.

### Layer 6 — Dose Gate

- A corrector is an addition to `Base_Color`; it is not a replacement for the base colour.
- A numeric dose may be surfaced only when an applicable official Elgon source explicitly supports the exact product line, market, revision, and use case.
- If the exact Elgon percentage or dose is unavailable, return UNKNOWN. Never infer grams, percentages, ratios, or extrapolated quantities.
- A percentage belonging to one product line must never be generalized to all Elgon lines.
- A reference-only value must be labelled as such and must not be converted into an executable formula.

### Layer 7 — Oxidant

- Preserve the existing AWR-018 and AWR-017 behaviour exactly.
- This skill does not alter their implementation, inputs, outputs, arithmetic, or tests.
- The project-specific statement that a two-level difference maps to 20 Vol may be represented only where it is already established by the protected rule implementation and its governing evidence. Do not create a new calculation or broaden its applicability here.
- Missing oxidant evidence remains UNKNOWN/BLOCKED.

### Layer 8 — Mode

- Distinguish `MIXING` from `TECHNIQUE` using AWR-040 through AWR-045 only.
- Record the actual mode decision and the AWR rule that executed it.
- Do not invent mode semantics or infer a mode from an incomplete input.
- If the required mode evidence is unavailable, return UNKNOWN and record the stopping reason.

### Layer 9 — Elgon Shampoo Correction Guard

- Analyze the exact Elgon shampoo INCI before making any shampoo suggestion (AWR-052).
- Detect a blue pigment only when the actual ingredient declaration supports it; do not assume every violet/silver shampoo contains blue (AWR-050).
- Reject violet/silver shampoo suggestions on orange or dark-yellow hair (AWR-051).
- For a platinum target, require the observed hair to be very pale yellow before considering light correction; shampoo does not lighten orange hair (AWR-053).
- Unknown, missing, stale, or unverified INCI remains UNKNOWN/BLOCKED. This layer is educational only and never selects a SKU, dose, timing, or chemical procedure.
- Keep the guard Elgon-only and preserve `APPROVED_FOR_FORMULA_EXECUTION = false`.

### Layer 10 — Elgon Safety Boundaries

- AWR-060: reject 40 Vol on weak, burned, or previously lightened hair. For compromised hair, the maximum strength is UNKNOWN/BLOCKED unless the exact applicable Elgon maximum is in the repository with DUAL_SOURCE_VERIFIED evidence. Do not infer a maximum from generic practice or an in_review chart.
- AWR-061: a valid last-colour date and assessment date are mandatory. If either is missing/invalid, or the official Elgon minimum interval is absent from the repository, return BLOCKED/UNKNOWN. Never invent an interval in days. Compare elapsed days only against a DUAL_SOURCE_VERIFIED, source-identified Elgon interval.
- AWR-062: `Moisture` is mandatory and must be DRY, NORMAL, or HEALTHY. Missing value blocks. DRY requires a recorded care/treatment step and reassessment before colour; do not invent a product or treatment duration.
- AWR-063: apply only the supplied AWR-023 complementary mapping: BLUE cancels ORANGE; VIOLET cancels YELLOW; GREEN cancels RED; RED cancels GREEN; BLUE cancels YELLOW_ORANGE. Reject a non-complementary selected corrector and return the exact complementary hue. Do not infer an Elgon SKU, shade code, amount, or dose from this mapping.
- These are screening barriers only. They do not modify AWR-016/AWR-017 calculations or authorize formula execution.

### Layer 11 — General Educational Technique Screens

- These four rules are derived only from the user's supplied general educational text. They are not Elgon manufacturer instructions, product compatibility, recipes, doses, or professional approvals.
- AWR-140: for yellow hair at level 8+ targeting silver, pearl, or lilac, require a recorded Base Builder completion before final colour; otherwise BLOCKED. Do not invent Base Builder contents or amounts.
- AWR-141: for unwanted RED/ORANGE only, apply AWR-023 mapping (RED→GREEN; ORANGE→BLUE). Accept only a qualitative amount at or below one finger joint; reject larger amounts. Never convert the finger-joint limit into grams, percentages, SKUs, or a formula.
- AWR-142: target level 9–10 requires two distinct ordered stages, LIFT then TONER. Missing, combined, or reversed stages are BLOCKED. Do not infer lift chemistry, developer, or timing.
- AWR-143: the supplied rinse screen requires WET hair, 1.5%–3% oxidant, and 10–20 minutes. DRY hair or duration above 20 minutes emits WARNING. Missing or out-of-range values remain UNKNOWN/BLOCKED. This is not an Elgon product protocol and must not imply product compatibility.
- Each AWR-140–143 decision is emitted from the runtime guard, including BLOCKED/UNKNOWN or NOT_APPLICABLE decisions. These checks never authorize formula execution.

## 6. Reel Evidence Layer (supplemental; reel-source documentation only)

The Reel Evidence Layer is a separate, supplemental evidence-documentation layer for claims stated in a supplied reel. Its current rule ranges are AWR-210 through AWR-214, AWR-220 through AWR-223, and AWR-230 through AWR-234. It is not one of the numbered formula-analysis engine layers 0–11 and must never be represented as if those engine layers executed.

**This layer does not replace the formula-analysis engine layers, and it does not exempt the engine from the Step 12 regression test using AWR-019.**

This layer is for documenting evidence from reels only. A reel is not an Elgon manufacturer instruction, technical manual, product label, scientific source, or professional approval. Reel statements may be recorded as user-supplied claims, but they cannot establish Elgon product identity, shade-code validity, ratio, dose, oxidant, timing, compatibility, lift, or a selectable formula. Apply the `elgon-source-verification` and `chemical-safety-boundaries` skills to any chemical or technical claim. Missing or out-of-scope evidence remains UNKNOWN/BLOCKED.

Reel Evidence Layer rules:

- **AWR-210 — Exact base-code evidence:** verify the supplied base code by exact string membership in the applicable, identified Elgon catalogue field. Do not infer a code from a level/depth. For the Reel 6 fixture, BASE `10` is VERIFIED_INPUT only because the exact string `10` is present in `naturalShadeCodes` in the inspected Moda&Styling inventory.
- **AWR-211 — Independent formula-code evidence:** verify each supplied formula code independently against the exact shade-code inventory arrays inspected for the stated product-line scope. Preserve the printed string; do not normalize, interpolate, or treat a similar code as equivalent. For the Reel 6 fixture, `10/3` and `11/1` are BLOCKED_UNKNOWN because neither exact string is present in the inspected Moda&Styling inventory; `10/23` is not `10/3`. This finding is limited to that inspected inventory and must not be generalized to all Elgon lines.
- **AWR-212 — Ratio evidence:** if the reel and admissible applicable evidence do not explicitly establish the exact ratio and basis, record BLOCKED_UNKNOWN. Never infer 1:1, 50:50, or another ratio.
- **AWR-213 — Oxidant evidence:** if the reel and admissible applicable evidence do not explicitly establish the exact oxidant/product compatibility and use case, record BLOCKED_UNKNOWN. Never infer Vol/percentage, grams, or a developer choice.
- **AWR-214 — Claimed-result evidence:** a named result such as “Champagne Blonde” is a name only unless an applicable, admissible Elgon source establishes the exact technical mapping and required evidence. Without that evidence, record BLOCKED_UNKNOWN, keep display colour null, and do not generate a simulated swatch.
- **AWR-220 — Material-quantity evidence:** a reel mention of material calculation without an exact applicable Elgon equation, weights, and units is BLOCKED_UNKNOWN. Do not invent a length × density formula or any substitute calculation.
- **AWR-221 — Technique evidence:** names such as Ambre and Balayage are labels only. Without applicable Elgon application steps, weights, and times, record BLOCKED_UNKNOWN and do not invent a procedure.
- **AWR-222 — Reel-only oxidant input capture:** preserve explicitly stated percentages and their user-supplied reel Vol pairings as REEL_INPUT_ONLY records, not manufacturer facts. Product compatibility remains BLOCKED_UNKNOWN. Never pass these reel inputs to AWR-017, describe AWR-017 as a compatibility checker, choose a strength, or calculate oxidant grams. AWR-017 behaviour remains unchanged.
- **AWR-223 — Cross-brand boundary:** if a reel mentions C.D.C alongside Elgon, record the cross-brand claim as BLOCKED_UNKNOWN. The Elgon-only project must not import C.D.C rules or combine C.D.C and Elgon catalogues.
- **AWR-230 — Exact base-code evidence:** verify the printed base code by exact string membership in the applicable inspected Elgon catalogue. Record VERIFIED_INPUT only for the exact catalogue entry and preserve its product-line, market, family, source locator, and catalogue review/revision limitations. Never infer a base code from a numeric hair level alone.
- **AWR-231 — Independent formula-code evidence:** verify each printed formula code independently by exact string membership in the same applicable inspected catalogue scope. Preserve the printed strings and order. A missing code is BLOCKED_UNKNOWN only within that inspected catalogue; do not generalize absence to every Elgon line. Never infer one code from another.
- **AWR-232 — Reel ratio wording:** preserve the reel's exact phrase “equal parts” / “أجزاء متساوية” as a REEL input. Do not normalize it to 1:1, convert it to grams, infer a ratio basis beyond the phrase, or invent a total weight.
- **AWR-233 — Reel-only copper addition:** preserve the stated quantity as 5 ml, source REEL, with the original ml unit. Do not convert ml to grams or invent a copper shade code. The copper code remains BLOCKED_UNKNOWN when not stated. Record claimed functions only as reel claims; function/use remains BLOCKED_UNKNOWN without applicable Elgon evidence and any required scientific corroboration or validated RGB/Lab mapping.
- **AWR-234 — Named result evidence:** “Jo Gandomi” / “أشقر قمحي” is a named claimed result only. Without an applicable Elgon technical mapping and validated RGB/Lab values, record BLOCKED_UNKNOWN, keep display colour null, and do not generate a simulated swatch or strand preview.

Each Reel Evidence Layer runtime trace step must use the same exact three-key schema in Section 3: `step`, `rule`, and `detail`. The `rule` must be one of AWR-210 through AWR-214, AWR-220 through AWR-223, or AWR-230 through AWR-234. Status values such as VERIFIED_INPUT and BLOCKED_UNKNOWN belong in the result model and/or explanatory detail, never as an additional trace-step key. Steps must be appended by the Reel Evidence Layer at the point each evidence decision executes; tests must serialize the trace returned by that runtime execution rather than construct a trace object.

The Reel Evidence Layer is supplemental. It does not claim that formula-analysis engine layers 0–11 ran, does not fill missing engine-layer events, does not alter any existing AWR calculation, and never authorizes formula generation or chemical execution. A combined diagnostic output may expose the engine runtime trace and Reel Evidence Layer runtime trace as separate arrays, but must preserve each array's true origin and must not renumber, merge, or fabricate steps across them. The historical engine trace must still independently satisfy the Step 12 AWR-019 regression requirement below.

## 7. Trace framing and serialization

The CI trace output must have:
- exactly one line containing `ENGINE_TRACE_OUTPUT_BEGIN`;
- JSON only between the marker lines;
- exactly one line containing `ENGINE_TRACE_OUTPUT_END`;
- no prose, Markdown fences, summaries, debug logs, or other text inside the markers.

The JSON must be the serialized runtime trace object/array produced during execution. It must not be reconstructed, edited, or manually completed by a test after the calculation.

If any field is UNKNOWN, its trace detail must identify:
- the UNKNOWN field;
- the missing, invalid, ambiguous, or out-of-scope input/evidence;
- the AWR rule that stopped that decision.

## 8. Step 12 regression requirement

The historical engine trace's step 12 must serialize with:

```json
{
  "step": 12,
  "rule": "AWR-019",
  "detail": "..."
}
```

This is an output-contract correction only. Do not change the calculation, rule behaviour, ordering, values, or ownership of AWR-019 to satisfy the assertion.

The regression test must inspect the actual serialized runtime trace, not a separately authored expected trace object.

## 9. Mandatory pre-CI validation

Before opening or updating a PR, validate the runtime-generated trace against all of these conditions:

1. Every step has exactly the three required keys.
2. Every `rule` matches `AWR-[0-9]{3}`.
3. Step numbers start at 1 and are contiguous with no gaps or duplicates.
4. Every applicable layer is represented, including an explicit UNKNOWN/BLOCKED event when a gate prevents downstream execution.
5. Each recorded step corresponds to an actual rule execution or actual stopping decision; no synthetic padding.
6. No step is manually added after calculation.
7. Step 12 includes `"rule": "AWR-019"` in the actual serialized engine trace.
8. The markers frame JSON only and occur exactly once each.
9. The trace and calculation result originate from the same execution.
10. `APPROVED_FOR_FORMULA_EXECUTION` remains false.

If the layer-coverage and step-count requirements cannot both be satisfied without inventing events, stop and report the contract conflict. Do not weaken the three-key schema or fabricate a rule.

## 10. Protected rules and prohibited changes

This skill does not authorize changes to:
- AWR-001;
- AWR-013;
- AWR-016;
- AWR-017;
- AWR-018;
- AWR-019;
- any successful calculation already present in the established baseline.

AWR-019 may be represented in the trace output regression only; its calculation and implementation remain untouched.

Never:
- write a trace manually after calculation;
- emit a step without a real AWR identifier;
- omit an UNKNOWN event to hide missing evidence;
- change protected rule calculations to make a trace assertion pass;
- enable formula generation or chemical execution;
- use non-Elgon brand tables or infer an unsupported Elgon code.

## 11. Required tests

Add or maintain tests proving:
- exact three-key shape for every trace step;
- valid AWR identifier for every step;
- contiguous sequence numbering;
- correct layer coverage and no fabricated downstream events after a failed gate;
- Elgon-only brand gate and UNKNOWN for every other/missing brand;
- ordered reflection parsing and distinction between `10.13` and `10.31`;
- unknown manufacturer codes remain UNKNOWN;
- diagnosis gate blocks corrector selection without `Unwanted_Reflection`;
- dose gate returns UNKNOWN without an exact applicable Elgon source;
- product-line-specific percentages cannot leak to another line;
- mode trace identifies the executed AWR rule;
- step 12 serializes with AWR-019 without changing calculation output;
- marker framing contains JSON only;
- AWR-050 through AWR-053 appear only when their corresponding shampoo-guard decisions actually execute;
- AWR-060 through AWR-063 emit explicit ALLOWED/BLOCKED/REJECTED events and preserve fail-closed UNKNOWN states;
- formula execution authorization remains false.

Use deterministic synthetic fixtures. Do not use customer or salon records.

## 12. Required PR evidence

A trace implementation PR must report:
- exact base and head SHA;
- changed files and protected-file review;
- test commands and exit statuses;
- CI run URL and final conclusion for the exact head SHA;
- raw trace content copied exactly from the CI log between the markers;
- trace validation results for all ten pre-CI conditions;
- any UNKNOWN/BLOCKED evidence gaps;
- explicit confirmation that no protected calculation or execution authorization changed.

A green CI run does not authorize merge, deployment, formula execution, or chemical application.
