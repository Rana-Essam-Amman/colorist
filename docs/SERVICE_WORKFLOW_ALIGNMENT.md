# Service workflow and application-plan alignment

## Purpose

Validate the boundary between the selected diagnosis service and the application plan before a staff work order is assembled.

## Checks

- A diagnosis service must be selected and have a known workflow template.
- The application plan service must exactly match the diagnosis service.
- Every application zone required by that service template must be declared in the plan.
- Unknown service values fail closed; no nearest-match or fallback template is selected.

## Scope boundary

This check complements, but does not replace, `assessApplicationPlan`. Callers must run both checks and present all blocking issues. Alignment only means the service and declared zones agree with the template; it does not validate section geometry, step coverage, product compatibility, chemical rules, formulas, timing, or staff readiness.

Both formula generation and staff execution remain disabled regardless of alignment status.
