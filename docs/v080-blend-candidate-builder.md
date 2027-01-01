# V0.8.0 — Blend Candidate Builder

## Input and output
The Builder receives a target depth range, TargetAppearance, structured diagnosis/service context, a service decision, the Moda&Styling catalog, and an explicit available-shade-code list. Catalog presence is not treated as inventory availability. Output contains up to 24 deterministic candidates, each with one to four unique shade components, integer 5% shares totaling 100%, nominalLevel, reflection proxy, generation reasons, and assumptions. No PII is accepted or emitted.

## V1 catalog scope
Included: permanent regular level 1–10 shades with no reflection digit, one reflection digit, or two reflection digits; natural shades and /00 Double Natural are included. Excluded: 0/0, correctors, Chroma, toners, auxiliary entries, level 11/12 lift shades, and three-digit reflection codes. Catalog reflection fields remain untouched and null.

## Candidate roles and templates
- PRIMARY: first reflection digit matches the target primary family.
- SECONDARY: supports the target secondary family; for Beige visual targets, /82 is a Pearl/Beige contextual support hypothesis. /38 and /81 are contextual mute hypotheses.
- NATURAL: plain natural and /00 Double Natural components.
- DEPTH_ANCHOR: a shade one level darker, capped at 20%.

Templates are deterministically enumerated from one to four components. Candidate uniqueness is based on sorted shade-code/percentage signatures. Ranking balances nominal depth error, primary reflection intensity error, secondary support, and component count; deterministic tie-breaking uses candidate IDs derived from shade codes and percentages.

When a target explicitly names a secondary reflection family, a candidate with no proxy contribution from that family receives a 2-point `blendScore` penalty. Its stable label is `SECONDARY_REFLECTION_` followed by `MISSING_PENALTY`. This is a Shadow modeling preference for presence of the requested family, not a secondary intensity target, pigment-strength claim, or calibrated chemical effect. The value 2 is a deliberately small ranking nudge to break near-ties without replacing depth/primary-fit scoring. It is not applied when no secondary family is specified. `blendScore` is clamped to 0–100 before output; Joint Ranking weights and Developer Ranking logic are unchanged.

## Shadow proxy
For a two-digit reflection, the first digit contributes 70% and the second 30% of the component share. A repeated digit contributes 100% to that family. Nominal level is the weighted arithmetic mean of component levels. These are uncalibrated modeling proxies, not chemical facts or pigment-strength estimates. Shine is preserved as target metadata and is not assigned a chemical effect.

## Integration and safety
Candidates are passed to Joint Blend Developer Ranking with 10, 20, 30, and 40 Vol, then to the Expert Shadow Recommendation Packet and service decision. The Builder, Packet, and service decision retain `shadowOnly=true`, `approvedForFormulaExecution=false`, and `developerGramsConfirmed=null`. Any 60 g amount in a harness is provisional only. A strand test and employee review remain separate safety gates.

## Contract updates
Shared limits live in `src/app/blend-contract-limits.ts`: 1–4 components; 5% integer increments; exactly 100% total; 1–24 candidate inputs. The Joint Ranking, Developer Volume Ranking, and Blend Evaluation validators consume these bounds; Evaluation topK is 1–24. Developer Ranking scoring and ordering are unchanged. The legacy Shade Blend Solver retains its separate historical 1–3 component / 10% template generator; Builder V1 does not call that generator, and its scoring function does not mathematically depend on a three-component cap or ten-point increments. See `docs/joint-blend-developer-ranking-v075.md` for validation-only changes.
