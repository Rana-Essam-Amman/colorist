---
name: salon-application-maintenance-education
description: Educational-only record of user-adopted salon application-order, repigmentation/filler, and maintenance concepts; no chemical or product instruction is authorized.
---

# Salon Application Order, Filler & Maintenance — Education Only

**Skill status:** REVIEW_REQUIRED  
**Rule status:** ADOPTED_WORKING_RULE — PENDING ELGON CONFIRMATION (AWR-157).  
**Position:** Educational overlay above the chemical decision system.  
**Execution status:** PROHIBITED. All technical values below are retained for review only.

## 1. Authority and purpose

This skill records user-supplied salon-learning concepts about:
- application order;
- developer-strength positioning and observation frequency;
- repigmentation filler;
- toner / lowlight maintenance;
- purple / blue shampoo concepts;
- four new synthetic educational journeys.

These are not official Elgon instructions, not product-specific protocols, not safety approvals, and not salon work orders. The registration of a working rule does not establish that it is technically correct, safe, applicable to Moda & Styling, or suitable for any client.

## 2. Application-order concept — non-operational

The user-supplied concept to preserve is:
- lengths and ends first;
- roots last;
- a weaker developer near the scalp;
- a check every 5 minutes.

**Conflict / disposition:** The exact application order, developer selection, zone compatibility, and check interval require an applicable current Elgon instruction for the exact product, market, hair condition, and service. The developer/oxidant skill prohibits selecting a strength from generic practice or from the volume label alone. The chemical-safety skill prohibits guessing or changing application order, developer, or timing.

Therefore:
- these statements remain ADOPTED_WORKING_RULE — PENDING ELGON CONFIRMATION;
- do not display them as steps, a timer, a checklist, a staff instruction, or an application plan;
- do not select or calculate any developer strength;
- do not infer that a weaker developer is safer or appropriate near the scalp;
- missing or conflicting evidence returns UNKNOWN / BLOCKED.

## 3. Repigmentation filler — non-operational trigger claim

The user-supplied concept states: when darkening by more than 2 levels on porous hair, add a repigmentation filler before the final colour.

This is recorded as a working trigger claim only. The repository's grey/pre-pigmentation and formula rules do not establish a universal trigger, product, shade, quantity, ratio, order, timing, or eligibility rule for this procedure.

Do not:
- trigger filler automatically from a numeric level difference or a porosity label;
- choose a filler product, shade, pigment, amount, ratio, developer, or timing;
- convert the statement into a formula or a work-order step;
- treat an assessment of porosity as permission to proceed.

Exact Elgon evidence, independent scientific support, product/market applicability, safety review, and professional approval are required. Until then the filler action is UNKNOWN / BLOCKED.

## 4. Maintenance concepts — not reminders or product recommendations

The user-supplied maintenance concepts are recorded as:
- toner refresh every 6 weeks;
- lowlight refresh every 3 months;
- purple shampoo for yellow appearance;
- blue shampoo for orange appearance, once weekly.

These values and product-family concepts are not confirmed Elgon maintenance instructions. They do not establish that a given client needs a service, that a particular Elgon shampoo contains the relevant pigment, or that a weekly frequency is suitable.

Rules:
- do not create automatic appointments, notifications, or client-specific maintenance schedules from these intervals;
- do not recommend or select a shampoo SKU from colour theory alone;
- for any shampoo-related educational explanation, follow the existing shampoo guard: inspect the exact Elgon product INCI and source scope; do not assume violet/silver products contain blue pigment;
- a generic yellow/violet or orange/blue colour-wheel relationship is conceptual only and cannot establish an Elgon product identity, dose, frequency, compatibility, or result;
- missing product identity, INCI, market applicability, or manufacturer usage instructions remains UNKNOWN / BLOCKED.

## 5. Four new synthetic educational journeys

Exactly four journeys are added in `src/domain/scenarios/salon-educational-journeys.ts`. They supplement the six existing salon-skill entries; they do not replace or rewrite them.

1. **Grey blending — 60%:** a synthetic learning case to capture grey distribution by zone, history, fibre condition, and target. The 60% value is case context only. Do not infer a strategy, Natural/N fraction, shade, developer, or formula from AWR-154 or this journey.
2. **Root Melt after lightening:** an educational handoff to the existing `root-melt-education` skill and AWR-155. Do not duplicate its working values as application instructions or authorize a service.
3. **Orange band:** a synthetic diagnosis case focused on band location, pigment origin, porosity, and chemical history. Orange/blue is a colour-theory concept only; no Elgon corrector, SKU, dose, or application zone is selected.
4. **White toner on yellow:** a synthetic case to distinguish the observed yellow canvas and its condition. Yellow/violet is a colour-theory concept only; no white-toner product, shade, quantity, developer, frequency, or timing is selected.

All four journeys are educational and non-executable. They are not successful chemical outcomes and must not be used as evidence that a service works.

## 6. Closed catalogue boundary

The only catalogue scope allowed in this project task is:
- Elgon Moda & Styling;
- Elgon Oxi-Cream 10 / 20 / 30 / 40 Vol;
- `BLEACH_GREEN_STRONG`;
- `BLEACH_PURPLE_ANTI_YELLOW`;
- `BLEACH_GREEN_CLAY`.

This is a closed project boundary, not evidence that any listed product is compatible with a working concept in this skill. Do not add any other product line, brand, developer, bleach, or shampoo SKU.

## 7. Evidence gate and downstream isolation

Apply the current source-verification, chemical-safety, diagnosis, grey-coverage, developer/oxidant, formula-engine, and formula-validation skills.

No value from AWR-157 or this skill may enter:
- V2 or any formula/calculation engine;
- formula traces, dose/ratio/developer selection, corrector mapping, or product compatibility;
- diagnosis decision automation or application-plan sequencing;
- work orders, staff timers, automatic reminders, exports, or print;
- manufacturer catalog technical fields or manufacturer rules.

All missing, ambiguous, conflicting, stale, or out-of-scope facts remain UNKNOWN / BLOCKED.

**Execution invariants:**
- `approved_for_formula_execution = false`;
- formula generation and chemical execution remain disabled;
- export and print remain disabled;
- no existing AWR is modified;
- no existing six salon-skill entries are modified.

## 8. Review requirements

A future evidence review must retain the exact Elgon manufacturer artifact, product/SKU, market, revision, page/label locator, and independent scientific support for the same scoped claim. It must also include professional review and any required product-specific validation. A green documentation CI run is not chemistry validation or permission to apply.

For this documentation and journey registration, runtime chemical behaviour and salon outcomes are NOT_TESTED.
