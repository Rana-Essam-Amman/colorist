# Client diagnosis model (Elgon-first)

## Scope
This module captures salon-professional diagnosis inputs before any formula engine is considered. It is brand-neutral in structure but designed to support the Elgon Moda&Styling catalog first. The current diagnosis contract is schema version 2.

## Required diagnosis
- Service type, current and target catalog swatch IDs.
- Hair length and density.
- Separate roots, mid-lengths and ends profiles: natural/artificial level, shade code, grey coverage band (`0-40`, `41-70`, or `71-100`) or a legacy exact percentage, porosity, condition/elasticity, resistant/coarse status, and observed underlying pigment family/intensity.
- Grey coverage bands are diagnostic descriptors only. They do not infer Natural/N weight, coverage performance, formula fractions, developer, timing, or any application instruction. A band-only diagnosis cannot satisfy formula-calculation prerequisites.
- Dated chemical history and an explicit completeness declaration.
- Scalp assessment, strand-test result, and standardized neutral-lighting confirmation.
- A separate Allergy Alert Test record; it is not interchangeable with the strand test.

## Allergy Alert Test evidence
- The status is explicit: not done, no reaction recorded, or reaction recorded. It is never defaulted to passed.
- A completed record requires the test date, observation-completion date, exact tested-product reference, current product/market instruction reference, and a professional attestation that the current instructions and observation period were followed.
- Dates must be valid calendar dates, the observation completion cannot precede the test, and neither date may be in the future.
- A recorded reaction places the consultation on hold for qualified professional assessment.
- A recorded no-reaction result is not a guarantee that a future reaction cannot occur.
- References and attestations are user-entered evidence; they do not independently verify manufacturer instructions.

## Safety behavior
- Missing or unknown information blocks progression. The exposed underlying pigment and intensity must be observed per zone; an unclear observation cannot be treated as a completed color diagnosis.
- Henna, metallic dyes, relaxers, straightening, keratin, unknown or other complex history requires in-person professional assessment.
- Irritated or wounded scalp, failed strand tests, and a recorded allergy-test reaction place the case on hold.
- Non-standardized lighting blocks shade assessment.
- The result can become only `ready_for_professional_review`; `formulaExecutionAllowed` is a literal `false` by design.

## Explicit non-goals
This module does not choose shades, calculate grams, infer developer strength, estimate lift, generate processing times, or authorize chemical application. Those require separately sourced and professionally reviewed Elgon rules, plus explicit market applicability approval.
