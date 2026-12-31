# V0.7.5 — Joint Blend Developer Candidate Ranking

## Purpose
This Shadow-only module combines the supplied shade-blend solver score with the existing developer-volume ranking. It does not rerun the shade solver, recalculate blend vectors, or create a formula or service decision.

## Contract and validation
Requests contain a confirmed expert decision context and one to five unique blend candidates. Each blend has one to three distinct shade codes with percentages in ten-point increments totaling 100, a finite predicted level from 1 through 10 (decimal levels are valid), natural share, and a solver-provided score. Blend score and natural share may be decimal; component percentages, developer volumes, and maxCandidates are integers. Unknown fields and free-form data are rejected. Validation uses the ordered twelve-code error vocabulary and prefixes delegated context errors with `context`.

## Ranking
Each blend is passed to the existing developer-volume request factory and ranker. Their status, blockers, warnings, candidates, lift delta, fragile-hair flag, and supported volumes remain authoritative. Joint score is `0.65 × blendScore + 0.35 × developerScore`, rounded to one decimal using half-up rounding and clamped to 0–100. The score weights are provisional and uncalibrated.

Candidates sort by joint score, blend score, developer score, lower developer volume, then candidate identifier. A two-pass selection first limits each blend to two volume candidates, then fills the requested limit from remaining pairs and globally sorts the result again.

## Context gates and scope
Safety review takes precedence over employee-input requirements, then no-candidate status. Gated results contain no candidates and zero evaluated pairs. The result reports blend count regardless of status. This module is educational Shadow ranking only: no formula execution, product quantity, processing time, export, print, or service execution is authorized.
