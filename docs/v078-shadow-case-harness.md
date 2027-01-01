# V0.7.9 — Canonical Case Input Harness

## Scope

This slice adds audit-only characterization. It does not change production code,
production contracts, ranking, shade selection, formula derivation, or execution
gates. It does not create an adapter between Expert Shadow and Employee DYE.

The test uses the existing diagnosis/target/context constructors, the existing
Expert Shadow service decision, and the current Employee DYE adapter/solver
functions. The case is a controlled fixture, not a real client record.

## Fixture

- Current hair: natural level 5 in root, mid, ends, and face frame.
- Grey: 0%.
- Porosity assumption: NORMAL. The Employee contract accepts NORMAL; the Expert diagnosis contract does not, so the Expert fixture records UNKNOWN rather than silently translating it.
- Elasticity: GOOD; damage: NONE; banding: NONE.
- Hair history: NATURAL; no previous chemical services.
- Expert target representation: level 6.9, WARM, MEDIUM saturation, LOW contrast.
- User target intent: level range 6.8–7.0; muted cinnamon copper brown with beige nuance;
  copper intensity 35–40%; high shine.
- Product family scope: Elgon Moda & Styling catalogue only.
- Employee solver demonstration weight: 60 g of dye (provisional input only).

The 6.9 Expert target is a single numeric test point inside the requested range.
The Employee target is represented as level 7 with catalog code 7/44 because the
Employee adapter requires a catalog-valid target code. The catalogue identifies
7/44 as Copper. This is a test mapping, not a claim that 7/44 fully represents
the requested muted copper/beige target.

## Path A — Expert Shadow

Functions:
- `createTargetObservation`
- `summarizeTargetObservation`
- `createExpertDecisionContext`
- `assessExpertDecisionContext`
- `summarizeExpertDecisionContext`
- `decideExpertShadowService`

The recommendation argument is the narrow input accepted by the service decision:
`status` plus `aggregatedWarnings`. It is not a full ranking packet and no new
recommendation/ranking computation is introduced by this harness.

Full packet assembly was deliberately not invoked. In
`src/app/expert-shadow-recommendation.ts`, `createExpertShadowRecommendationRequest`
and `assembleExpertShadowRecommendation` require `jointRequest.blends`. The
`JointBlendDeveloperRankingRequest` in
`src/app/joint-blend-developer-ranking.ts` requires each supplied blend to carry
`components[].shadeCode`, `components[].percentage`, `predictedLevel`,
`naturalShare`, and `blendScore`. No existing builder derives those candidate
blend records from this target description and diagnosis. Supplying them here
would inject an assumed formula candidate into the audit case. The harness
therefore passes the service's declared recommendation projection
(`READY_FOR_EMPLOYEE_REVIEW` plus an empty warning list) and separately records
that the context blocker keeps the service decision at `UNDECIDED`.

Target conversion:
- Numeric depth: 6.9.
- Warmth: WARM.
- Saturation: MEDIUM.
- Contrast: LOW.
- Reflection vector: empty. The TargetObservation contract accepts numeric
  reflection IDs but does not define a grounded mapping from those IDs to the
  verbal Elgon copper/beige description. The harness deliberately does not guess.

The Expert context contains the confirmed structured diagnosis and target
summary, no eligible reference labels, NO_COVERAGE grey strategy, and explicit
test constraints. Its porosity remains UNKNOWN because the Expert diagnosis enum
has LOW/MEDIUM/HIGH/UNKNOWN but no NORMAL value. The service decision therefore
returns UNDECIDED with HAIR_POROSITY unresolved rather than inventing a conversion.
Strand-test state is UNKNOWN and bleach permission is UNDECIDED; these are
fixture inputs, not facts about a real client.

The service decision returns only route, zone strategy, strand requirement,
session plan, reason/blocker codes, unresolved input list, hypothesis flags, and its
shadow safety flags. It does not return a formula, shade ratios, developer
volume/grams, or processing time.

## Path B — Employee DYE adapter → formula solver

Functions:
- `buildEmployeeDyeSolverInput`
- `deriveEmployeeDyeAdapter`
- `solveDyeFormula`
- `currentShadeOptions` for the existing Moda & Styling catalog-code set

Employee fields:
- `serviceType = DYE`
- `hairHistory = NATURAL`
- `currentShadeCode = "5"`
- `targetLevel = "7"`
- `targetReflection = "/44"` (catalog code 7/44)
- `greyPercentage = 0`
- `porosity = NORMAL`
- `hairCondition = HEALTHY`
- `correctorReinforcement = NONE`
- `zeroZeroUse = NONE`
- `totalDyeGrams = 60`

The adapter builds the canonical `DyeFormulaSolverInput` and passes it to
`solveDyeFormula`. The harness also calls the solver directly with the exact
built input so the input and solver output are visible in CI logs.

The Employee contract has no fields for beige contribution, copper intensity
percentage, or shine. It accepts a single target reflection suffix and a
catalog-valid target level. The 6.8 intermediate depth is not represented in
this Employee run; level 7 and 7/44 are used to keep the input valid against the
current catalogue. No ungrounded multi-shade blend is synthesized.

The DYE solver input also has no available-developer-stock list. Therefore the
fixture's mention of available 10/20/30/40 Vol is not converted into a stock
constraint; the solver's returned oxidant volume is reported as its own output,
not as a checked inventory choice.

The Employee path does not return the Expert service route, zone plan, session
plan, or strand-test requirement. It returns the existing formula components,
provisional component grams, mixing ratio, oxidant volume/grams, processing
time/checkpoint, trace, reasons, and warnings where its contract provides them.

## Safety and evidence

The harness logs three JSON records with stable markers:
- `V078_EXPERT_SHADOW_JSON=`
- `V078_EMPLOYEE_DYE_JSON=`
- `V078_GREY_30_BOUNDARY_JSON=`

Assertions keep Expert Shadow at `shadowOnly=true`,
`approvedForFormulaExecution=false`, and
`developerGramsConfirmed=null`. Employee adapter and solver outputs must keep
`approvedForFormulaExecution=false` and `developerGramsConfirmed=null`.
Any formula grams are provisional solver output only; the 60 g input is not
confirmation to execute.

A direct service-decision test passes
`recommendation.status = NEEDS_SAFETY_REVIEW` and expects `DEFER_SERVICE`.

The grey boundary characterization uses a separate controlled fixture with
porosity LOW (a supported Expert enum) to isolate the grey threshold from the
NORMAL-porosity schema gap. 29.99% is below the impactful-grey threshold; 30%
is at the threshold and is expected to route to `DIRECT_GREY_COVERAGE`. This documents the current
inclusive boundary without changing production logic. The threshold is an
existing shadow hypothesis, not confirmed Elgon policy.

## Known integration gaps

1. Porosity: Expert CurrentHairDiagnosis has no NORMAL enum. The case therefore
   remains UNKNOWN on the Expert path and is blocked because HAIR_POROSITY is unrepresented;
   the Employee path can pass NORMAL. A future contract decision is required
   before the Expert path can represent this assumption exactly.
2. Target semantics: Expert TargetObservation does not define the meaning of its
   numeric reflection IDs. It cannot encode the copper/beige mix percentage or
   shine. EmployeeInputValues has only one `targetReflection` string and one
   `targetLevel`, so it cannot preserve the complete target brief.
3. Depth precision: Employee catalogue input uses a valid whole-level target
   code here; it does not preserve the Expert 6.9 test point.
4. Developer inventory: DyeFormulaSolverInput has no available-volume inventory
   field, so the 10/20/30/40 Vol availability statement cannot be validated.
5. Service plan: Employee adapter/solver does not expose Expert route, zone
   strategy, session plan, or strand-test requirement.
6. Recommendation provenance: this harness supplies the existing narrow
   recommendation status/warnings input directly; it does not construct or
   rank a full ExpertShadowRecommendationPacket.

No production adapter is added to conceal these gaps.


## V0.7.9 update

The case is now passed through buildCanonicalCaseInput. The employee-level
NORMAL porosity is explicitly mapped to Expert MEDIUM, removing the previous
HAIR_POROSITY blocker. UNKNOWN remains UNKNOWN. The target appearance is
preserved as structured COPPER 35–40%, BEIGE with unknown secondary intensity,
and HIGH shine. It is not converted into numeric reflection identifiers.

The additional diagnosis values used to isolate the next decision state are
explicit synthetic fixture assumptions. They are not client facts. The
Employee input does not yet collect per-zone porosity or the full set of Expert
diagnosis readings. The new adapter documents that the single global porosity
reading is copied to all Expert zones until the UI collects per-zone values
using structured controls.

The service decision still accepts only a recommendation status/warning
projection. The full recommendation assembly is not invoked because no
evidence-backed blend-candidate builder is present for the required joint
request. The harness logs this as
BLEND_CANDIDATE_BUILDER_ABSENT; it does not invent candidates or hide this
integration boundary. The decision output is not a blend recommendation.
