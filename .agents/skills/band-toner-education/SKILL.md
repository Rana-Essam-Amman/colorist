---
name: band-toner-education
description: Educational-only reference for band correction, the user-described seepage/double-toning concept, and toner-weight hypotheses; never a formula or application authorization.
---

# Band Correction, Seepage, and Toner-Weight Education

**Skill status:** REVIEW_REQUIRED  
**Rule status:** ADOPTED_WORKING_RULE — PENDING ELGON CONFIRMATION.  
**Execution status:** EDUCATIONAL ONLY — EXECUTION PROHIBITED.

## 1. Position in Colorist

This is an educational overlay above the chemical decision system. It is not part of the chemical brain, formula engine, formula math, toner calculation, developer logic, formula trace, work-order generation, export, or print.

The content below records owner-supplied working hypotheses. It is not official Elgon technical guidance, a salon procedure, a formula, or permission to apply a product. No number, percentage, level, sequence, or time in this Skill may be converted into a selectable input, default, calculation, recommendation, or work order.

A request to perform or calculate any of these services must leave this educational route and pass the existing diagnosis, product identity, manufacturer-source, scientific verification, safety, and professional/lab gates. Missing evidence remains UNKNOWN / BLOCKED.

## 2. Band correction concept

The user-supplied educational hypothesis describes the following concept when a visible band remains:
- Identify the darkest depth visibly present within the band — **PENDING ELGON CONFIRMATION - التنفيذ محظور**.
- Describe a general toner concept at that depth, followed by a corrective-toner concept limited to the band — **PENDING ELGON CONFIRMATION - التنفيذ محظور**. This is not an application sequence or permission to use a product.
- The proposed corrective-toner window is **30 seconds** — **PENDING ELGON CONFIRMATION - التنفيذ محظور** — to **5 minutes** — **PENDING ELGON CONFIRMATION - التنفيذ محظور**, depending on the described intensity. Neither endpoint is an approved processing time.

**Re-lightening stop:** Do not propose re-lightening the band alone when porosity and fibre integrity have not been assessed. Missing or uncertain porosity evidence requires professional assessment and a BLOCKED chemical-service state. This conservative stop does not establish that re-lightening is suitable after an assessment.

## 3. User-described “سيبيج” / double-toning concept

The term “سيبيج” is retained exactly as supplied by the owner; this Skill does not assert that it is an official Elgon service name.

The user-supplied educational hypothesis describes two conceptual tone stages:
- Stage one: a shade **one level higher** with an ash reflection — **PENDING ELGON CONFIRMATION - التنفيذ محظور** for the level difference and shade/reflection mapping.
- Stage two: a shade **half a level lower** with a natural reflection — **PENDING ELGON CONFIRMATION - التنفيذ محظور** for the level difference and shade/reflection mapping.

These are unverified conceptual descriptions only. No shade code, product identity, developer, ratio, amount, application order, or processing time is established. Do not infer an Elgon code from the words “ash” or “natural”.

## 4. Toner-weight hypotheses

The following values are recorded only as owner-supplied educational hypotheses. Each percentage and depth reference is unverified and execution-prohibited:

- White hair on a yellow base: add **20%** — **PENDING ELGON CONFIRMATION - التنفيذ محظور** — of a **base 8** toner reference — **PENDING ELGON CONFIRMATION - التنفيذ محظور**.
- Faded copper: add **10%** — **PENDING ELGON CONFIRMATION - التنفيذ محظور** — to **20%** — **PENDING ELGON CONFIRMATION - التنفيذ محظور** — from a shade **two levels darker** — **PENDING ELGON CONFIRMATION - التنفيذ محظور**.
- Hair lifted beyond the intended level and tending green: add **10%** — **PENDING ELGON CONFIRMATION - التنفيذ محظور** — to **20%** — **PENDING ELGON CONFIRMATION - التنفيذ محظور** — copper reference — **PENDING ELGON CONFIRMATION - التنفيذ محظور**.

These percentages are not grams, are not a mass/volume basis, and do not define a mixing ratio. No amount, shade code, exact reflection, product compatibility, or calculation may be inferred from them. “Base 8” — **PENDING ELGON CONFIRMATION - التنفيذ محظور** — and “two levels darker” — **PENDING ELGON CONFIRMATION - التنفيذ محظور** — are descriptive labels here, not verified Elgon shade identities. “Ash”, “natural”, and “copper” are also descriptive labels, not verified Elgon shade identities.

## 5. Evidence and product boundary

No current, exact, market-applicable Elgon source plus independent scientific evidence has been verified here for the band sequence, the “سيبيج” two-stage concept, any listed toner percentage, the stated shade-depth relationships, or the stated corrective-toner time window.

For each technical claim:
- manufacturer status = PENDING ELGON CONFIRMATION;
- scientific status = NOT VERIFIED;
- downstream-use status = UNKNOWN / BLOCKED;
- execution status = PROHIBITED.

The only permitted catalog scope for this workflow is:
- Elgon Moda & Styling;
- Elgon Oxi-Cream **10 / 20 / 30 / 40 Vol** only;
- the three existing bleach entries only: `BLEACH_GREEN_STRONG`, `BLEACH_PURPLE_ANTI_YELLOW`, and `BLEACH_GREEN_CLAY`.

This educational Skill does not select or require an oxidant or bleach. The closed catalog list does not prove that any item is compatible with a toner, shade, zone, or sequence. Do not add a product, line, brand, or shade code.

## 6. Isolation from existing rules and runtime

- Do not modify or supersede any existing AWR, including existing toner/rinse rules.
- Do not change `src/domain/toner.ts`, its tests, V2, or any formula-engine code.
- Do not import this Skill into `src/domain`, formula math, developer logic, diagnosis-to-formula mapping, or formula trace.
- Do not store these values in application state, API contracts, catalog technical fields, or executable rule objects.
- Do not calculate toner grams, percentages, ratios, shade choices, oxidant, or processing times from this Skill.
- Do not create a work order or enable application, export, or print.

## 7. Required invariants

- `approved_for_formula_execution = false`.
- Formula generation and chemical execution remain disabled.
- Export and print remain disabled.
- No V2 logic is changed.
- No existing AWR is changed.
- No Elgon manufacturer confirmation is claimed.
- Missing evidence remains UNKNOWN / BLOCKED.

## 8. Required future review

Before any claim can be treated as an Elgon technical instruction, retain exact current Elgon evidence for the specific product, shade, market, zone, and procedure; verify the matching scientific proposition; resolve source conflicts; and complete the existing diagnosis, safety, professional, and lab-validation gates.

Until then, this Skill remains educational only and execution remains prohibited.
