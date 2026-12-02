---
name: hair-diagnosis-science
description: Capture a reproducible hair and client-history diagnosis before any technical planning, while separating salon observations from medical conclusions and chemical approvals.
---

# Hair Diagnosis Science

**Skill status:** REVIEW_REQUIRED  
**Scope:** Skill 29 — pre-service diagnosis and structured observation.  
**Execution status:** Diagnosis capture only; it cannot approve a formula or replace a qualified professional assessment.

## 1. Mission

Create a repeatable baseline for each relevant hair zone before colour planning. A diagnosis is a structured observation with uncertainty, not a guess and not a formula.

Required domains:
- natural base level, assessed separately at virgin regrowth;
- current artificial colour and visible residual tone;
- hair fibre condition and porosity indicators;
- percentage and distribution of white/grey hair;
- prior chemical and colour history;
- scalp condition, allergy history, and product warnings;
- target result and feasibility constraints.

If a critical field is missing or contradictory, mark it UNKNOWN and block formula generation. Do not stop unrelated consultation or salon workflows.

## 2. Zone-based diagnosis

Never assume the entire head is uniform. Record distinct zones when relevant:
- virgin regrowth;
- previously coloured mid-lengths;
- porous / faded / damaged ends;
- resistant or concentrated grey areas (including hairline and temples);
- previously lightened, bleached, relaxed, or otherwise chemically treated areas.

Each zone record includes:
- zone identifier and boundaries;
- observed natural level (where truly virgin);
- artificial colour history and known product line;
- visible hue/reflection and lightness;
- grey percentage estimate and distribution;
- fibre condition / porosity evidence;
- prior chemical treatments and approximate dates if known;
- confidence, observer, date, and standardized lighting/photo conditions.

Do not average zones into one base value if doing so conceals a material difference.

## 3. Natural level 1–10

The Elgon colour chart presents a depth scale labelled 1 through 10. Use that manufacturer chart as the reference when the exact Elgon line and market are established.

Rules:
1. Assess natural level only on virgin regrowth or a clearly documented virgin section.
2. Compare dry hair with the relevant current Elgon chart under neutral, repeatable lighting.
3. Record the observed level and confidence; do not infer a level from a filtered photo.
4. Record artificial colour separately. A previously dyed level is not the client's natural level.
5. If the hair is between levels, mixed, heavily grey, or not reliably comparable, record a range or UNKNOWN rather than force a single integer.
6. Do not assume the numeric scale is universally identical across brands or product families.

The repository's Moda&Styling catalogue currently marks its transcription in_review. Its level labels do not independently establish a complete current or Jordan-applicable technical chart.

## 4. Porosity and fibre condition

Porosity is a property of the fibre and damage state; it is not reliably diagnosed by a single folk test.

Capture observations such as:
- dryness, roughness, tangling, friction, and uneven wetting;
- breakage, elasticity/extension behaviour, and tensile weakness;
- cuticle/fibre appearance where appropriately examined;
- known oxidative bleach, heat, UV, mechanical, or chemical exposure;
- uneven uptake/fade from prior colour services, if documented.

Do not use the float-in-water test, a single touch test, or a photograph as a validated quantitative porosity measurement.

Scientific studies describe objective porosity measurement methods (for example gas sorption and pore-volume analysis) and show that oxidative bleach can alter hair-fibre pore structure. Salon observations are screening indicators, not laboratory measurements.

Store:
- porosity assessment: observed / unknown;
- evidence method: exact method;
- confidence: low / medium / high;
- damage flags: only observed facts;
- professional review required: true where condition is uncertain or compromised.

If a proposed service depends on porosity or integrity that has not been assessed, formula/service feasibility is BLOCKED pending professional review.

## 5. Grey / white hair percentage

Record grey percentage per zone, not as one unqualified whole-head number.

Protocol:
1. Divide the head into documented representative zones.
2. Estimate visible white/grey proportion against total hair in each zone using a consistent method and lighting.
3. Record estimate as a range if the distribution is mixed or hard to count.
4. Note resistant areas and whether grey is concentrated at hairline, temples, crown, or scattered.
5. Record whether the fibre is fully white, salt-and-pepper, or mixed with pigmented strands.
6. Record observer and confidence; do not turn an estimate into an exact laboratory measurement.

A percentage estimate is a diagnosis input only. It does not determine the amount of Natural/N shade, formula fractions, developer, or pre-pigmentation. Those are Elgon product-specific technical rules and remain blocked unless separately verified.

## 6. Previous colour and chemical history

Ask and record the client's known history, including:
- permanent oxidative colour, demi/semi-permanent colour, direct dyes, toners;
- bleach/lightener and overlapping applications;
- henna and "black henna" / unknown herbal mixes;
- metallic-salt or progressive dyes;
- relaxers, permanent waving, keratin/smoothing treatments, or other chemical services;
- home-colour products, unknown products, and product/brand uncertainty;
- recent heat, UV, swimming, or mechanical stress where relevant.

Record exact product and dates only when the client or salon can substantiate them. Otherwise use UNKNOWN.

Do not infer compatibility from a product name remembered imprecisely. If metallic salts, unknown henna, unknown progressive dyes, or incompatible chemical history are possible, block chemical service planning until the risk is professionally resolved.

Never assume a lighter artificial shade will lift old artificial pigment. Natural regrowth and coloured lengths require separate assessment.

## 7. Sensitivity, allergy, and scalp screening

This is a salon safety screen, not a medical diagnosis.

Ask about:
- prior reaction to hair dye or any listed ingredient;
- prior positive allergy / patch testing;
- reaction to temporary black henna tattoos;
- current scalp irritation, wounds, swelling, or active skin symptoms;
- known sensitivity to a specific product or ingredient;
- the exact manufacturer's warning and test instructions for the product being considered.

If the client reports a previous allergic reaction to a relevant dye ingredient, a prior positive test, or an active concerning scalp reaction:
- do not proceed with that dye service;
- do not attempt to diagnose or desensitize the client;
- refer for appropriate medical assessment where indicated;
- mark the service as BLOCKED.

Never interpret a negative consumer patch test as a guarantee of no future reaction. Follow the actual product label and applicable local rules; do not invent a substitute test protocol.

## 8. Diagnosis quality gate

Before a downstream skill may consider a formula, confirm:
- relevant zones are mapped;
- natural level is distinguished from artificial colour;
- prior chemical history is captured or explicitly UNKNOWN;
- grey estimate and distribution are recorded;
- fibre condition is assessed;
- allergy/scalp screen is complete;
- target and constraints are explicit;
- uncertainty and confidence are recorded.

A missing critical field does not receive a default. Return a structured blocker identifying the missing fact and the evidence needed to resolve it.

## 9. Required tests

For future implementation, test:
- natural level cannot be inferred from previously coloured lengths;
- zone-level differences are retained and not silently averaged;
- unknown history remains UNKNOWN;
- grey percentages outside valid bounds are rejected and ranges remain ranges;
- low-confidence porosity observations cannot satisfy a high-confidence prerequisite;
- a float test or image-only estimate cannot be promoted to measured porosity;
- allergy warning / previous reaction / active scalp concern blocks the relevant service;
- negative patch-test status never guarantees safety;
- missing diagnosis fields disable formula generation but leave unrelated app journeys available;
- diagnosis snapshots are versioned and immutable after case creation according to repository contracts.

This is a documentation-only PR. Runtime tests and clinical validation are NOT_TESTED here.

## 10. Elgon and scientific sources

### Elgon manufacturer sources
- MODA&STYLING official product page and depth chart: https://elgoncosmetic.com/en/products/moda-e-styling
- GET THE COLOR official page and colour chart: https://elgoncosmetic.com/en/products/get-the-color
- Official professional portal: https://elgoncosmetic.com/en/pages/elgon-b2b

The displayed chart scale is a manufacturer colour-reference scale, not a medical diagnostic instrument. Recheck the exact product line, revision, and market before use.

### Scientific / safety sources
- Hessefort et al., "True porosity measurement of hair: a new way to study hair damage mechanisms", Journal of Cosmetic Science (2008): https://pubmed.ncbi.nlm.nih.gov/18818850/
- Martins et al., "Atualização na avaliação da fibra capilar" / Update on hair-fibre assessment, Surgical & Cosmetic Dermatology (2024): https://caicaras.com.br/wordpress/wp-content/uploads/2025/05/AOFIO-Update-on-hair-fiber-assessment-Artigo-publicado-ago-24.pdf
- Chemical analysis of eumelanin and pheomelanin across human hair colours: https://pubmed.ncbi.nlm.nih.gov/22077870/
- DermNet, allergy to paraphenylenediamine (PPD): https://dermnetnz.org/topics/allergy-to-paraphenylenediamine
- FDA, Cosmetics Safety Q&A: Hair Dyes: https://www.fda.gov/cosmetics/resources-consumers-cosmetics/cosmetics-safety-qa-hair-dyes

The scientific sources support fibre-assessment concepts and allergy cautions; they do not supply Elgon formula values.

## 11. Platform safety

Diagnosis capture may proceed when formula evidence is incomplete. Formula generation and chemical execution remain disabled unless all independent evidence and professional approvals are satisfied.

When the formula prerequisites are missing, the formula action remains disabled and displays exactly:
"غير متوفرة - بانتظار بيانات Elgon الرسمية"
