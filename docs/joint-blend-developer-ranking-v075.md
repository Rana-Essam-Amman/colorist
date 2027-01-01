# V0.7.5 — Joint Blend Developer Candidate Ranking

## Purpose
This Shadow-only module combines the supplied shade-blend solver score with the existing developer-volume ranking. It does not recalculate blend vectors or create a formula or service decision.

## Shared component contract
V0.8.0 centralizes the shared limits in `src/app/blend-contract-limits.ts`: one to four distinct components; integer percentages in five-point increments; total exactly 100%. Joint input accepts one to 24 unique blend candidates. `maxCandidates` accepts one to 24. Validation rejects 37%, five components, 25 blends, duplicate shades, and totals other than 100%.

Developer-volume validation uses the same component bounds. This is a validation-only expansion: the Developer Ranking scoring function, weights, reason/warning logic, sort order, and output calculation are unchanged. Legacy one-to-three-component mixes in ten-point increments retain their previous scores and ordering.

## Ranking
Each blend is passed to the existing developer-volume request factory and ranker. Their status, blockers, warnings, candidates, lift delta, fragile-hair flag, and supported volumes remain authoritative. Joint score remains `0.65 × blendScore + 0.35 × developerScore`, rounded to one decimal using half-up rounding and clamped to 0–100. Candidate ordering is unchanged.

## Context gates and scope
Safety review takes precedence over employee-input requirements, then no-candidate status. Gated results contain no candidates and zero evaluated pairs. This module is educational Shadow ranking only: no formula execution, product quantity, processing time, export, print, or service execution is authorized.
