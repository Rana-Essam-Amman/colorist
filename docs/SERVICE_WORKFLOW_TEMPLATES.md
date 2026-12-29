# Service-specific workflow templates

## Purpose

This layer maps each supported diagnosis service to a conservative staff-workflow skeleton. It connects the diagnosis model to the staff work-order contract without creating chemical instructions.

## Scope

- Exactly one template exists for each `ServiceType`.
- Supported highlighting techniques include highlights, babylights, balayage, ombre and foilyage as distinct diagnosis service identifiers.
- Ombre and foilyage currently share a conservative selected-sections workflow skeleton; this is workflow classification only, not a prescribed placement or application technique.
- Each template declares the application-plan zones that must be represented explicitly.
- Core stages are high-level work-order categories only.
- Pre-lightening, rinse and toning are conditional stages. Their presence in a template is not an instruction to perform them.
- Every template lists decisions that remain unresolved and requires professional confirmation.
- Unknown service identifiers return `null`; callers must stop rather than infer a similar service.

## Explicit non-goals

Templates do not prescribe product codes, shade selection, grams, ratios, oxidant strengths, timing, lift, section geometry, placement, or application technique. They do not decide whether a conditional stage is necessary. Those decisions require applicable manufacturer evidence, market approval and professional review.

`formulaGenerationAllowed` and `executionAllowed` are literal `false` for every template. A template is not a completed client work order and cannot authorize staff execution.
