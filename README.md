# colorist

Professional multi-brand hair color formulation and salon management platform.

## Verification scope

The verified journey coverage is **6 browser E2E tests + 4 scenario-library tests covering 16 synthetic training scenarios**. The four scenario-library tests are not additional E2E journeys. See [the verification and Reel 1 screen-scope note](docs/QA_E2E_AND_REEL1_SCREEN_SCOPE.md).

## Formula safety boundary

Experimental formula previews remain non-executable. `approved_for_formula_execution = false`. Reel 1 evidence is recorded in a screen-only layer; it does not infer a dose, processing time, or oxidant strength from the reel.
