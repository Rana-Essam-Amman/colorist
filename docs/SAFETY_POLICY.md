# Safety and Formula Governance

## Product posture
Colorist is decision support for trained salon professionals. It is not a diagnostic tool, does not guarantee outcomes, and must not replace product instructions, professional training, patch/allergy alert testing, strand testing, or local regulations.

## Rule classification
Every rule must carry one of these statuses:
- `manufacturer_verified`: directly supported by current manufacturer documentation for the exact product/region.
- `professionally_reviewed`: reviewed by a qualified color professional, but not stated as manufacturer instruction.
- `experimental`: hypothesis under controlled validation; disabled for live formula generation.
- `retired`: no longer active; retained for audit history.

## Hard-stop examples
The system must not produce a lift/correction formula when required history is unknown or indicates a potentially incompatible prior treatment (including henna, metallic salts, or unknown black/dark artificial color) until a qualified professional assesses the case and required tests are documented. Severe damage, scalp injury/irritation, or prior serious reaction must route to stop-and-refer according to product instructions and professional judgment.

## Tests and consent
- Do not conflate allergy alert testing with a strand test.
- Present the manufacturer's current test instructions and timing verbatim or as a faithful, sourced summary.
- Require explicit recording of completion and result; never default a test to passed.
- Record the exact tested product, test date, observation-completion date, current product/market instruction reference, and an explicit professional attestation that the instructions and observation period were completed.
- Treat that attestation as user-entered evidence, not independent manufacturer verification or permission to execute a formula.
- A negative test does not guarantee absence of a future reaction.

## Formula transparency
Show the exact products, shade codes, masses, ratio, oxidant strength, total mixture mass, processing instructions source, rule version, and warnings. Explain why a rule applied. No hidden grams, automatic substitutions, or cross-brand fallback.

## Privacy
Client data is sensitive business/customer information. Minimize collection, restrict access by salon and role, enforce server-side authorization, protect secrets, log security-relevant access, and provide export/deletion workflows consistent with applicable law.
