---
name: elgon-formula-validation
description: Enforce the eight agreed validation gates and keep formula display blocked when any required gate is missing; formula execution remains disabled.
---

# Elgon Formula Validation

## Execution control

`approved_for_formula_execution = false`

This value must remain `false`. Passing validation gates does not change it.

## Eight mandatory validation gates

A proposed formula must pass all eight gates, in this order:

1. **Exact product identity** — the exact product must be identified.
2. **Valid shade identity** — the shade identity must be valid.
3. **Starting state and target** — the starting state and intended target must be established.
4. **Chemical and colour history** — the relevant chemical and colour history must be established.
5. **Section mapping and banding** — section mapping and banding must be established.
6. **Hair condition and damage** — hair condition and damage must be assessed.
7. **White-hair percentage and distribution** — the percentage and distribution of white hair must be established.
8. **Exact formula and processing instructions** — the exact formula and its processing instructions must be available for validation.

## Blocking rule

If any one of the eight gates is missing, incomplete, or not established, formula display is **BLOCKED**. Do not fill gaps by assumption, infer missing inputs, or present a partial formula as validated.

This skill records the agreed validation gates only. It does not create colour rules, product data, mixing ratios, quantities, developer choices, or chemical procedures. It does not authorize formula execution and does not change `approved_for_formula_execution = false`.
