# V0.4.7 — Service Planner Shadow

## Purpose and boundaries

V0.4.7 converts confirmed target profiles, per-zone `HairDiagnosisSnapshot` values, and an explicit service pattern into deterministic, reviewable service decisions. The multi-target entry point accepts one target profile per supplied zone and emits one plan with one ordered role sequence. The result is an educational Shadow plan, not an execution instruction.

The implementation has three separate responsibilities:

1. `diagnosis-movement-classifier.ts` is the canonical pure classifier for level movement and the existing primary assessment gates. It receives only the current/target levels and the diagnosis fields needed by those gates. It returns movement, level delta, assessment state, and the first existing reason code.
2. `service-planner-shadow.ts` translates that classification into per-zone service actions and roles. `planServiceForZoneTargetsShadow` validates one matching target/diagnosis pair per zone, rejects duplicates and empty input, and classifies each zone against its own target. `planServiceShadow` remains the shared-target compatibility entry point. It does not import the mix planner, the zone service planner, the employee adapter, a numeric solver, or a Developer decision module.
3. `diagnosis-mix-planner-shadow.ts` delegates its existing movement and ordered primary gates to the pure classifier, then continues its existing numeric candidate path. The service planner does not call that numeric path.

The numeric mix generator and Developer selection remain separate downstream concerns. Neither is called by the classifier or service planner. No formula components, percentages, grams, or Developer volume are produced here.

## Dependency outline

```text
Employee-confirmed TargetProfile + per-zone HairDiagnosisSnapshot + explicit ServicePattern
                                  |
                                  v
                    diagnosis-movement-classifier
                       /                    \
                      v                      v
       diagnosis-mix-planner-shadow   service-planner-shadow
                      |                      |
                      v                      v
            existing numeric mix       ServicePlanDecision-derived
              generation path           per-zone Shadow actions
```

The service planner imports only the pure classifier and the V0.4.5/V0.4.6 type contracts. `GreyCoverageStrategy` is owned and exported here; the formula candidate generator re-exports that type for compatibility. The service planner does not depend on formula generation or Developer selection.

## Movement-to-service translation

| Movement or condition | Service action | Notes |
|---|---|---|
| Deposit; target darker | `DEPOSIT_ONLY` | `DEEPEN_ROOT` for a Root Melt root; `LOWLIGHT` for a requested lowlight panel. |
| Same-level reflection change on previously lightened hair | `TONE_ONLY` | 10 Vol policy remains `DISPUTED`; `developerVol = null`. |
| Natural lift of one or two levels without primary blockers | `LIFT_AND_DEPOSIT` | Confidence reflects diagnosis completeness. |
| Large lift | `LIGHTEN_AND_TONE` | AWR-018 and the dark-base/cool-blonde exception remain `DISPUTED`; no Developer decision. |
| Prior colour/lightening blocks lift | `CORRECTIVE_CONSULTATION` or `STRAND_TEST_FIRST` | Damage, high porosity, or unprovided porosity favours strand testing. No lift guarantee. |
| Damage or high porosity with lift | `STRAND_TEST_FIRST` | Consultation is required. |
| Grey above 50% with no strategy on the multi-target entry point | Existing movement action plus `GREY_STRATEGY_REQUIRED` blocker | Consultation remains required; the generator blocks with zero candidates. The legacy shared-target entry point preserves its original corrective-consultation result.
| Grey above 50% with explicit strategy | Existing movement action | Grey alone does not set `requiredConsultation`; Natural remains unresolved downstream and is never assigned a ratio. |
| Porosity unknown or history unprovided | Lower confidence and assessment | Larger movement increases the need for strand test or consultation. |

## Multi-zone roles

Balayage and Root Melt are classified independently per supplied zone and each uses its own `TargetProfile.targetLevel`. The canonical output order is roots, mid-lengths, ends, then face-frame (global follows these when used by the legacy planner). This order is independent of input order.

| Zone | Role |
|---|---|
| Roots | `ROOT_DEPTH` |
| Mid-lengths | `MID_BLEND` |
| Ends | `END_LIGHTNESS` |
| Face-frame | `FACE_FRAME` |
| Global | `GLOBAL` |
| Requested lowlight panel | `LOWLIGHT_PANEL` |

The pattern supplies the intended service context; it does not override the diagnosis or force one global action onto every zone.

## Unprovided diagnosis

Unprovided diagnosis fields are not inferred. An absent hair history or porosity reduces confidence and may require consultation or a strand test. An unprovided grey percentage or coverage strategy is not treated as zero. For known grey above 50%, an unspecified strategy retains `GREY_STRATEGY_REQUIRED` and consultation; an explicit `FULL_COVERAGE` or `GREY_BLENDING` removes only that unspecified-strategy blocker. Other blockers remain intact. A strategy supplied with low or zero grey does not create a blocker or alter movement classification.

## Disputed items

The following remain unresolved and are not promoted to adopted rules in this slice:

- AWR-018 and the dark-base/cool-blonde exception.
- Multi-step service policy involving 10 Vol.
- Natural grey coverage ratio.

These items are explicitly tagged `DISPUTED`. New service translations are internal calibration with provisional status only.

## Safety

Every result keeps `approvedForFormulaExecution = false`, `developerGramsConfirmed = null`, and each zone's `developerVol = null`. This slice does not create formula components, ratios, grams, Developer selections, execution permissions, export permissions, print permissions, UI, or Vision/API paths.

The output is for consultation, education, and review only. It is not a salon execution protocol or a promise of a result.
