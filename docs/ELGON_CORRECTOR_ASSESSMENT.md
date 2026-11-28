# Evidence-gated Elgon corrector assessment

## Intent
This module separates diagnosis of an unwanted reflect from selection of a manufacturer corrector. A generic complementary wheel is educational; it is not a product compatibility table.

## Required observations
- Hair zone (roots, mid-lengths, ends assessed separately).
- Unwanted reflect and observed intensity.
- Documented neutral-lighting protocol.
- Observed and target depth, which must match before this hue-only screen proceeds.
- Exact manufacturer product mapping with source, revision, page/table locator, named reviewer and explicit approved market.

## Decision states
- `blocked_insufficient_observation`: hue/intensity/lighting is not reliable.
- `blocked_depth_mismatch`: depth must be resolved independently.
- `blocked_no_verified_product_mapping`: no Elgon product mapping is approved for this market.
- `professional_review_required`: evidence exists, but suitability still requires a qualified colorist.
- `no_neutralisation_indicated`: no meaningful unwanted reflect has been established.

## Non-negotiable boundaries
- No dose, grams, percentage, mixture denominator, developer, processing time or application sequence is produced.
- Product names such as BLUE, ANTI-RED, ORANGE, RED and VIOLET in a shade catalog do not by themselves establish full technical compatibility, neutralising strength, or an exact recipe.
- Never infer Elgon numbered corrector 1–6 hue identity from the general color wheel.
- Italian approval does not imply Jordanian approval.
- Formula generation remains disabled in every state.
