# Phase 2 — Reel 8: Jo Gandomi / wheat blonde evidence (AWR-230–AWR-234)

## Scope and evidence boundary

This document records the supplied reel claims and exact catalog lookups only. The reel is not an Elgon manufacturer instruction, technical manual, product label, scientific source, or professional approval. The inspected repository catalog is Elgon Moda&Styling, source market Italy (IT), and remains `in_review` with unknown publisher revision. Catalog presence is recorded as `VERIFIED_INPUT` only; it is not technical approval or authorization for chemical use.

## AWR-230 — Base code 8

The exact printed code `8` is present in the inspected catalog as family `Naturals` (PDF page 2, swatch label). Status: `VERIFIED_INPUT`, limited to the inspected catalog record. This is not inferred from a hair level of 8.

## AWR-231 — Formula codes independently checked

- `10/11`: exact string absent from the inspected Moda&Styling Italy catalog. Status: `BLOCKED_UNKNOWN` within this catalog only; this does not establish absence from all Elgon product lines.
- `10/112`: exact string present in the inspected catalog as family `Toners` (PDF page 10, swatch label). Status: `VERIFIED_INPUT`, limited to the inspected catalog record.

The two codes are checked independently; neither is inferred from the other.

## AWR-232 — Equal-parts wording

The reel says `أجزاء متساوية`. This is stored verbatim as a reel input with source `REEL`. It is not normalized to 1:1, converted to grams, or assigned a total weight.

## AWR-233 — Copper addition

- Quantity: `5 ml`, source `REEL`, input-only.
- Copper shade code: `BLOCKED_UNKNOWN`; no code is named in the reel.
- Claimed function: neutralize blue, add shine, and not affect the final colour. These remain reel-only claims with status `BLOCKED_UNKNOWN`; no Elgon equation or RGB/Lab values support a technical mapping.
- No ml-to-gram conversion is performed.

## AWR-234 — Jo Gandomi / wheat blonde

`Jo Gandomi` and `أشقر قمحي` are recorded as a named result only. Status: `BLOCKED_UNKNOWN`; no Elgon equation or RGB/Lab values establish a reproducible result. Display colour remains null and no simulated swatch or strand preview is generated.

## Trace and execution

The Reel Evidence Layer is supplemental. The formula-analysis engine layers 0–11 remain separate and its Step 12 AWR-019 regression remains mandatory. Every Reel 8 trace step contains exactly `step`, `rule`, and `detail`; the trace is returned by the runtime evaluator and serialized alongside, not merged into, the engine and prior reel traces.

`APPROVED_FOR_FORMULA_EXECUTION = false`. No formula, oxidant, product compatibility, timing, dose, or chemical execution is approved.
