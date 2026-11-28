# Client diagnosis model (Elgon-first)

## Scope
This module captures salon-professional diagnosis inputs before any formula engine is considered. It is brand-neutral in structure but designed to support the Elgon Moda&Styling catalog first.

## Required diagnosis
- Service type, current and target catalog swatch IDs.
- Hair length and density.
- Separate roots, mid-lengths and ends profiles: natural/artificial level, shade code, grey percentage, porosity, condition/elasticity, and resistant/coarse status.
- Dated chemical history and an explicit completeness declaration.
- Scalp assessment, strand-test result, and standardized neutral-lighting confirmation.

## Safety behavior
- Missing or unknown information blocks progression.
- Henna, metallic dyes, relaxers, straightening, keratin, unknown or other complex history requires in-person professional assessment.
- Irritated or wounded scalp and failed strand tests place the case on hold.
- Non-standardized lighting blocks shade assessment.
- The result can become only `ready_for_professional_review`; `formulaExecutionAllowed` is a literal `false` by design.

## Explicit non-goals
This module does not choose shades, calculate grams, infer developer strength, estimate lift, generate processing times, or authorize chemical application. Those require separately sourced and professionally reviewed Elgon rules, plus explicit market applicability approval.
