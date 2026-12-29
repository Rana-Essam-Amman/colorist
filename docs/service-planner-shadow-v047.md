# V0.4.7 — Service Planner Shadow

## Purpose and boundaries

V0.4.7 converts a confirmed V0.4.5 `TargetProfile`, a per-zone `HairDiagnosisSnapshot`, and an explicit service pattern into deterministic, reviewable service decisions. The result is an educational Shadow plan, not an execution instruction.

The implementation has three separate responsibilities:

1. `diagnosis-movement-classifier.ts` is the canonical pure classifier for level movement and the existing primary assessment gates. It receives only the current/target levels and the diagnosis fields needed by those gates. It returns movement, level delta, assessment state, and the first existing reason code.
2. `service-planner-shadow.ts` translates that classification into per-zone service actions and roles. It does not import the mix planner, the zone service planner, the employee adapter, a numeric solver, or a Developer decision module.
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

The service planner imports only the pure classifier and the V0.4.5/V0.4.6 type contracts. It does not depend on formula generation or Developer selection.

## Movement-to-service translation

| Movement or condition | Service action | Notes |
|---|---|---|
| Deposit; target darker | `DEPOSIT_ONLY` | `DEEPEN_ROOT` for a Root Melt root; `LOWLIGHT` for a requested lowlight panel. |
| Same-level reflection change on previously lightened hair | `TONE_ONLY` | 10 Vol policy remains `DISPUTED`; `developerVol = null`. |
| Natural lift of one or two levels without primary blockers | `LIFT_AND_DEPOSIT` | Confidence reflects diagnosis completeness. |
| Large lift | `LIGHTEN_AND_TONE` | AWR-018 and the dark-base/cool-blonde exception remain `DISPUTED`; no Developer decision. |
| Prior colour/lightening blocks lift | `CORRECTIVE_CONSULTATION` or `STRAND_TEST_FIRST` | Damage, high porosity, or unprovided porosity favours strand testing. No lift guarantee. |
| Damage or high porosity with lift | `STRAND_TEST_FIRST` | Consultation is required. |
| Grey strategy absent | `CORRECTIVE_CONSULTATION` | Coverage risk is surfaced; no Natural share is selected. |
| Porosity unknown or history unprovided | Lower confidence and assessment | Larger movement increases the need for strand test or consultation. |

## Multi-zone roles

Balayage and Root Melt are classified independently per supplied zone. The canonical output order is roots, mid-lengths, ends, then face-frame.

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

Unprovided diagnosis fields are not inferred. An absent hair history or porosity reduces confidence and may require consultation or a strand test. An unprovided grey percentage or coverage strategy is not treated as zero. The planner records blockers and requests the unprovided decision instead of calculating a replacement.

## Disputed items

The following remain unresolved and are not promoted to adopted rules in this slice:

- AWR-018 and the dark-base/cool-blonde exception.
- Multi-step service policy involving 10 Vol.
- Natural grey coverage ratio.

These items are explicitly tagged `DISPUTED`. New service translations are internal calibration with provisional status only.

## Safety

Every result keeps `approvedForFormulaExecution = false`, `developerGramsConfirmed = null`, and each zone's `developerVol = null`. This slice does not create formula components, ratios, grams, Developer selections, execution permissions, export permissions, print permissions, UI, or Vision/API paths.

The output is for consultation, education, and review only. It is not a salon execution protocol or a promise of a result.
