# Technical rule applicability and market evidence

## Why this boundary exists

The Italian Elgon Moda&Styling catalog is the canonical shade-catalog source selected for the first implementation. That does not by itself prove that every technical instruction, package formulation, oxidant, or regulatory instruction is identical in Jordan.

The rule model therefore separates:
- `sourceMarket`: where the manufacturer document originates (currently Italy);
- `applicableMarkets`: markets explicitly approved for this rule;
- `status`: manufacturer-verified or professionally reviewed;
- `evidence`: exact document revision and page/table locator;
- `services`, `zones`, and `requiredInputs`: the precise scope in which the rule can be considered.

## Activation policy

- A manufacturer-verified rule may execute only in a market explicitly listed in `applicableMarkets`.
- Italian source evidence does not automatically authorize execution in Jordan.
- A Jordan-applicable rule based on Italian source material must be marked `professionally_reviewed`, name the qualified reviewer, and explicitly list JO as applicable after product/package equivalence and local instructions have been checked.
- Experimental and retired rules never execute.
- Missing required consultation inputs, service mismatch, zone mismatch, or incomplete source locator always prevents execution.
- This gate is a scope/evidence gate only. It does not supply chemical recommendations.

## Current state

No Elgon chemistry rule is loaded into the executable registry by this change. Test fixtures are illustrative and are not manufacturer rules. The rule contract exists to prevent future imported tables from becoming executable without explicit scope and review.
