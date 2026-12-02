---
name: lab-validation-protocol
description: Validate proposed Elgon colour outcomes on controlled hair tresses with traceable inputs, reproducible measurement, and independent professional review before salon release.
---

# Lab Validation Protocol

**Skill status:** REVIEW_REQUIRED  
**Scope:** Skill 35 — controlled strand/lab validation and outcome comparison.  
**Execution status:** Protocol governance only; no formula is approved or released by this skill.

## 1. Mission

A formula prediction is not a result. Before any new or materially changed chemical rule is used in a salon, validate it on a controlled hair tress using the exact applicable manufacturer instructions and an independently reviewed protocol.

This skill defines evidence capture and comparison. It does not invent:
- Elgon products, ratios, oxidant strengths, timing, quantities, or application order;
- test concentrations, temperature, exposure time, or chemical conditions;
- acceptable colour-difference thresholds;
- safety clearance or allergy-test substitutes.

If an exact current Elgon instruction or approved lab procedure is missing, the test is BLOCKED. Do not improvise the chemistry to complete the test.

## 2. Preconditions

Before preparing any tress, verify:
- exact Elgon product identity, shade, batch/lot, and current package label;
- exact manufacturer-approved developer and strength;
- exact ratio and measurement basis;
- exact application zones, sequence, and time;
- market applicability and source revision;
- dual-source claim verification (skill 27);
- diagnosis and prior-chemistry record (skill 29);
- underlying pigment and grey coverage evidence where relevant (skills 30 and 33);
- oxidant and chemical safety gates (skills 32 and 34);
- qualified professional approval and documented lab operator.

If any precondition is missing, set test status to BLOCKED and do not mix/apply the product.

## 3. Tress identity and controls

Each test record must include:
- unique test ID and protocol version;
- tress supplier/source and human-hair type if known;
- natural level / colour and grey status if applicable;
- prior colour/bleach/chemical history;
- fibre condition and porosity evidence;
- tress mass, length, and bundle description using a validated measurement method;
- baseline photographs under controlled lighting;
- baseline instrumental colour values if available;
- control tress identity and reason for selection;
- product batch/lot and expiry where provided;
- operator, reviewer, date, and laboratory conditions.

Use matched control material wherever the test question requires comparison. Do not compare unlike hair samples and attribute the difference solely to the formula.

## 4. Controlled execution

1. Freeze the approved input record and source versions before testing.
2. Confirm PPE, ventilation, handling, storage, and disposal requirements from the current product safety information and local rules.
3. Prepare the mixture only according to the exact approved Elgon instructions.
4. Record every weighed/measured quantity, instrument ID, scale resolution, and measurement unit.
5. Apply only to the approved tress zone and only according to the manufacturer-defined sequence and time.
6. Record actual start/end times; never extend the process to chase a desired result.
7. Stop immediately if an unexpected adverse reaction, excessive heat, smoke, unusual fibre failure, or other safety concern occurs; follow the product safety documentation and laboratory incident procedure.
8. Rinse, condition, dry, and equilibrate only according to the applicable manufacturer or approved lab procedure.
9. Preserve an untreated control and the treated tress with traceable labels.
10. Record deviations as deviations; never edit the expected result to match the observed result.

No timing, temperature, or rinse protocol may be filled from a different brand's manual.

## 5. Measurement and observation

### Visual record
- Use a repeatable neutral light source and neutral background.
- Fix camera, distance, angle, exposure, white balance, and sample orientation.
- Photograph baseline, treated sample, and control under the same conditions.
- Do not use filters, automatic enhancement, generated images, or uncalibrated screenshots as quantitative colour evidence.

### Instrumental record
Where a suitable, calibrated colour instrument is available, record:
- instrument make/model and calibration evidence;
- measurement geometry, illuminant, observer, aperture, and mode;
- sample orientation and preparation;
- number and location of readings;
- raw L*, a*, b* values and instrument export;
- mean, dispersion, and missing/outlier readings with reasons.

Human hair scatters light and measurement consistency can depend on sample orientation and instrument configuration. Use the same validated setup for all comparisons and do not treat one instrumental reading as absolute truth.

## 6. Expected-versus-actual comparison

Freeze the expected outcome before the test begins. The expected record must cite the exact approved Elgon/scientific claims and the diagnosis/zone to which it applies.

Compare separately:
- achieved lightness / level;
- hue and reflection;
- chroma / saturation;
- grey coverage where relevant;
- uniformity between zones;
- fibre integrity / breakage / tactile observations;
- colour retention only if a separate validated wash protocol exists.

Where instrumental values are available, calculate the chosen colour-difference metric using a documented, versioned method. Do not invent a pass/fail ΔE threshold. A threshold must be selected before testing, supported by the measurement method and intended use, and approved by the professional/lab owner.

Record:
- expected result and source;
- actual result and raw evidence;
- difference and uncertainty;
- deviations and confounders;
- pass / fail / inconclusive decision;
- reviewer rationale and signature;
- required retest or rule withdrawal.

A result that visually "looks close" is not sufficient if the agreed acceptance criteria were not met.

## 7. Replication and reproducibility

A single strand can identify an obvious mismatch or risk, but it does not establish a general rule for all hair types.

Before promoting a rule:
- define the target population and out-of-scope conditions;
- determine replicate count using a documented statistical/lab plan;
- include appropriate controls;
- assess within-tress and between-tress variability;
- repeat using independent operators or batches when the risk and intended generalization require it;
- preserve failed and inconclusive runs;
- do not delete outliers without a predeclared scientific reason.

No universal replicate count is specified here. It remains protocol-specific and must be justified.

## 8. Result states and release gate

Use:
- NOT_STARTED;
- BLOCKED_PRECONDITION;
- IN_PROGRESS;
- STOPPED_SAFETY;
- FAILED;
- INCONCLUSIVE;
- PASSED_PENDING_REVIEW;
- PROFESSIONALLY_APPROVED;
- SUPERSEDED.

Only PROFESSIONALLY_APPROVED results may be considered by a separate release process. Passing a strand test does not override manufacturer instructions, allergy precautions, or source verification.

A failed or inconclusive result must:
- block the candidate rule;
- preserve all data and deviations;
- prevent formula activation;
- require a documented new hypothesis and fresh test plan before retest.

## 9. Required tests

For future implementation, test:
- a test cannot start without exact product, lot, label, ratio, oxidant, and time provenance;
- an unapproved or in_review source cannot satisfy preconditions;
- expected outcome is immutable once testing starts;
- measured values retain units, instrument setup, and raw evidence;
- missing instrument calibration prevents instrumental pass;
- uncontrolled photo metadata cannot be used as quantitative proof;
- sample mismatch is recorded as a confounder;
- outliers and failed tests are retained;
- missing or unapproved thresholds cannot produce PASS;
- a single passed strand test cannot automatically generalize to all clients;
- STOPPED_SAFETY / FAILED / INCONCLUSIVE block formula release;
- only professional approval plus all previous evidence gates can advance to release review;
- blocked lab evidence does not stop unrelated platform functionality.

This documentation-only PR does not run physical tress tests or runtime validation. Those remain NOT_TESTED.

## 10. Sources

### Elgon manufacturer sources
- MODA&STYLING: https://elgoncosmetic.com/en/products/moda-e-styling
- GET THE COLOR: https://elgoncosmetic.com/en/products/get-the-color
- 10 MIN: https://elgoncosmetic.com/en/products/10min
- OXI-CREAM: https://elgoncosmetic.com/en/products/oxi-cream-1
- Official professional portal: https://elgoncosmetic.com/en/pages/elgon-b2b

These pages provide product-specific manufacturer information but do not publish a complete universal strand-test protocol for all Elgon lines. Exact current package instructions remain required.

### Scientific / measurement sources
- Hetherington et al. (2025), hair-dye desorption / tress colour measurement using spectrophotometry and CIELAB: https://doi.org/10.1016/j.microc.2025.116613
- Liberini et al. (2020), "Consistency issues in hair spectral reflectance and colour measurements": https://doi.org/10.1111/cote.12455
- Barrett et al. (2010), UV-visible microspectrophotometry of dyed hair: https://pubmed.ncbi.nlm.nih.gov/20141558/
- Hair-fibre damage and porosity measurement study: https://pubmed.ncbi.nlm.nih.gov/18818850/

Scientific sources support measurement and reproducibility principles; they do not supply Elgon's product-specific application instructions or acceptance thresholds.

## 11. Platform safety

Formula generation and chemical execution remain disabled until all evidence, safety, lab, and professional approval gates are independently satisfied.

Missing lab evidence must not crash or stop consultation, diagnosis, or unrelated salon operations. Keep the formula action disabled and show exactly:
"غير متوفرة - بانتظار بيانات Elgon الرسمية"
