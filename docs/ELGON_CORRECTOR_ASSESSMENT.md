# Evidence-gated Elgon corrector assessment

## Intent
This module separates diagnosis of an unwanted reflect from selection of a manufacturer corrector. A generic complementary wheel is educational; it is not a product compatibility table.

## Required observations
- Hair zone (roots, mid-lengths, ends assessed separately).
- Unwanted and desired reflect, observed intensity, and a documented neutral-lighting protocol.
- Valid observed and target depth levels (1–12); hue-only assessment proceeds only when they match.
- Exact manufacturer product mapping with HTTPS source URL, document revision, page/table locator, access date, named reviewer, canonical Moda&Styling product-line ID, Italian source-market provenance, and explicit approved market.

## Decision states
- `blocked_insufficient_observation`: hue/intensity/lighting or desired reflect is not reliable.
- `blocked_depth_mismatch`: depth is invalid or must be resolved independently.
- `blocked_no_verified_product_mapping`: no complete Elgon product mapping is approved for this market.
- `professional_review_required`: evidence exists, but suitability still requires a qualified colorist.
- `no_neutralisation_indicated`: no meaningful unwanted reflect has been established.

## Non-negotiable boundaries
- No dose, grams, percentage, mixture denominator, developer, processing time or application sequence is produced.
- Mapping evidence must preserve the Italian source-market contract and use the canonical `moda-styling-125ml` product-line identifier.
- Product names such as BLUE, ANTI-RED, ORANGE, RED and VIOLET in a shade catalog do not by themselves establish full technical compatibility, neutralising strength, or an exact recipe.
- Never infer Elgon numbered corrector 1–6 hue identity from the general color wheel.
- Italian approval does not imply Jordanian approval.
- Formula generation remains disabled in every state.
