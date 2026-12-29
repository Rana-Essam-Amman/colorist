> Decision status: ADOPTED_INTERNAL_RULE. Decision source: INTERNAL_ENGINEERING_DECISION. This is an adopted internal decision, not an official Elgon instruction.

---
name: elgon-formula-validation
description: Keep official customer execution disabled behind eight mandatory gates while allowing separate, clearly labelled experimental-only calculations from supported rules.
---

# Elgon Formula Validation

## Execution control

`approved_for_formula_execution = false`

This value must remain `false`. Experimental calculations must also preserve this value.

## Eight mandatory validation gates

A proposed official customer formula must pass all eight gates, in this order:

1. **Exact product identity** — the exact product must be identified.
2. **Valid shade identity** — the shade identity must be valid.
3. **Starting state and target** — the starting state and intended target must be established.
4. **Chemical and colour history** — the relevant chemical and colour history must be established.
5. **Section mapping and banding** — section mapping and banding must be established.
6. **Hair condition and damage** — hair condition and damage must be assessed.
7. **White-hair percentage and distribution** — the percentage and distribution of white hair must be established.
8. **Exact formula and processing instructions** — the exact formula and its processing instructions must be available and validated for official use.

## Separate experimental path

The eight gates prevent **official execution on a customer**; they do not prevent an experimental calculation for a hidden-strand test. An experimental result must remain explicitly labelled EXPERIMENTAL and must retain `approved_for_formula_execution = false`.

- Calculate only fields directly supported by the 15 recorded rules and the supplied inputs.
- Return `UNKNOWN` for each unsupported component; do not null out otherwise supported components.
- Never describe an experimental result as validated, approved, safe for customer use, or ready to apply.
- Mandatory warning: `EXPERIMENTAL - للاختبار على خصلة فقط - معتمد كقرار داخلي - ممنوع التنفيذ على زبونة مباشرة`.

## Official blocking rule

If any one of the eight gates is missing, incomplete, or not established, official customer formula execution remains **BLOCKED**. Experimental calculation does not pass, waive, or alter any gate.

This skill does not create colour rules, product data, mixing ratios, quantities, developer choices, or chemical procedures. It does not authorize formula execution and does not change `approved_for_formula_execution = false`.
