# Salon case readiness gate

## Purpose

Provide one final structural gate across the four existing domain assessments before the UI assembles a staff-facing case.

## Required inputs

The caller must pass the direct outputs from:
1. `assessDiagnosis`
2. `assessApplicationPlan`
3. `assessServiceWorkflowAlignment`
4. `assessStaffWorkOrder`

All artifacts must refer to the same saved diagnosis ID and service. Do not fabricate or reuse assessment results from another consultation.

## Outcome

- `blocked`: one or more identity, diagnosis, plan, workflow, or work-order checks failed.
- `ready_for_professional_review`: all supplied assessments are structurally ready and mutually consistent.

## Critical boundary

This is not formula authorization, professional sign-off, or permission to apply chemicals. Formula generation and staff execution are always false. The UI must continue to show unresolved manufacturer evidence and market-approval blockers.
