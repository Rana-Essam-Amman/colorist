# Chemical decision backlog audit

**Base:** `7a82d13fcfed8ad7ce608543a88a6a7d1e98d832`  
**Audit branch:** `audit/chemical-decision-backlog`  
**Purpose:** Readiness review for shadow-only salon cases; this document does not approve execution, a live UI, or automatic learning.

## 1. Search coverage and confidence

The recursive Git tree at the requested base was inventoried. It contains 405 text/code files under `src/`, `tests/`, and `docs/` (excluding build output and dependency directories). The semantic review inspected the active employee-input and chemical-brain paths, the zone service/formula shadow, the oxygen and timer tests, grey/corrector/toner/0/0/Chroma/Ultra-Blonde helpers, numeric solver, outcome record types, API adapters, learning ingestion, and the decision/learning contracts.

**Important limitation:** this is not a verified line-by-line content scan of all 405 files. Repository code-search returned no usable indexed matches, and the available repository-file retrieval path did not permit a complete bulk content scan. Therefore this PR does **not** claim that every keyword occurrence in every file has been read, and it does **not** claim a repository-wide zero for TRUE_MISSING or TRUE_CONFLICT. The classifications and counts below are scoped to the source paths semantically reviewed. A final repository-wide A–H count remains unverified.

## 2. Classified decision groups

Counts below are distinct decision groups in the reviewed paths, not raw keyword occurrences.

| Class | Reviewed groups | Classification |
|---|---:|---|
| A — RESOLVED_SELECTED | 8 | Ordinary DYE oxygen bands; explicit grey strategy paths; eligible toner path; eligible Chroma path; corrector purpose/dose paths; 0/0 dilution/enhancement/resistant-grey paths; numeric mix solver; multi-zone DYE plan and provisional timing. |
| B — INTENTIONAL_BLOCKED | 10 | Previously-coloured/lightened lift; ordinary DYE lift above +3; non-DYE path in the DYE-only Zone Service Plan; unavailable 5 Vol Chroma branch; 5 Vol-only clear gloss/Fantasy Pastel branches; missing/invalid grey strategy; 0/0 safety/eligibility failures; level-12/high-lift assessment gates; unresolved/unsafe corrector combinations; grey-coverage guards that explicitly fail closed. |
| C — NOT_APPLICABLE | 4 | Grey-strategy inputs when grey is zero; grey inputs ignored by service-specific TONER/CHROMA branches; DYE developer fields on non-DYE services; processing/checkpoint fields on blocked services (now explicitly BLOCKED in the timer-source classification). |
| D — PROVISIONAL_ADOPTED | 4 | Adopted exact +1/+2 lift boundary policy; Full Coverage grey fallback where the official wording does not specify the same-level case; provisional DYE processing/checkpoint values where no Elgon time rule is present; internal/cross-brand toner/Chroma eligibility and timing where explicitly labelled non-Elgon. |
| E — UNKNOWN_INPUT_WITH_DEFAULT | 2 | Unknown hair texture/resistance default to `unknown`, yielding +1 = 10 Vol with 20 Vol alternative and +2 = 20 Vol with 30 Vol alternative; the employee form initializes hair condition to `HEALTHY` rather than an unassessed value, so the displayed default must be explicitly checked by the stylist during real-case intake. |
| F — TRUE_MISSING | 0 verified in reviewed paths | No eligible ordinary DYE oxygen path was confirmed to lack a deterministic selected/blocked result in the reviewed cases. Repository-wide count is unverified due the search limitation above. |
| G — TRUE_CONFLICT | 0 verified in reviewed paths | No unresolved oxygen-rule conflict was confirmed in the reviewed ordinary DYE path. Corrector stacking/target conflicts are explicit blocked assessments, not unresolved competing rules. Repository-wide count is unverified. |
| H — TECHNICAL_ONLY | 4 | Experimental formula engine evidence gates; separate educational reel validators; independent toner preview with unknown shade mapping; learning-ingestion projection limitations. These do not establish an unresolved ordinary DYE oxygen rule. |

## 3. Provisional rules requiring real-case validation

These are usable only as Shadow proposals, not Elgon-confirmed instructions:

1. Exact +1 defaults to 10 Vol; explicit Full Coverage grey, coarse texture, or resistant hair selects 20 Vol. When texture/resistance are unknown and no escalation is present, 10 Vol is selected and 20 Vol retained as an alternative.
2. Exact +2 defaults to 20 Vol; coarse/resistant hair or the explicit dark-base/cool-blonde condition selects 30 Vol. When texture/resistance are unknown, 20 Vol is selected and 30 Vol retained as an alternative. `stubbornGrey` alone does not escalate exact +2.
3. Ordinary DYE +2 to +3 uses 30 Vol, 1:1, provisional 40–45 minutes and checkpoint 40. Weak/damaged condition carries a strand-test warning.
4. Same-level Full Coverage grey can fall back to the legacy internal 20 Vol selector because AWR wording does not explicitly settle that exact Full Coverage use. This remains provisional, not Elgon authority.
5. The DYE shadow uses legacy processing-time/checkpoint values because AWR-017/AWR-018 do not provide Elgon DYE processing times/checkpoints.

## 4. Unknown inputs and defaults

- `hairTexture`: omitted input becomes `unknown`; it is not inferred from stubborn grey, level, grey percentage, or porosity.
- `hairResistance`: omitted input becomes `unknown`; it is not inferred from other signals.
- At exact +1 with both unknown and no other escalation: 10 Vol selected, 20 Vol alternative retained in trace.
- At exact +2 with both unknown and no other escalation: 20 Vol selected, 30 Vol alternative retained in trace.
- Employee hair condition is initialized to `HEALTHY` in the employee form and is not an explicit unknown state. The stylist must verify the condition rather than accept the default uncritically. This is an intake-quality risk, not a new chemical rule.
- Porosity is not defaulted to normal in the employee flow; `UNKNOWN` is blocked in relevant services.

## 5. Verified TRUE_MISSING / TRUE_CONFLICT

**No TRUE_MISSING or TRUE_CONFLICT was verified in the reviewed active ordinary-DYE oxygen and service-plan paths. This is not a repository-wide zero declaration.** The full keyword scan limitation in section 1 prevents that stronger conclusion.

Related scope limitations that must remain visible:

- `src/domain/toner.ts` is a separate generic preview with `UNKNOWN_ELGON_MAPPING`; it is not the employee TONER derivation path, which validates toner shade codes against the catalog. Do not treat the generic preview's unknown shade mapping as an Elgon formula.
- Chroma can require 5 Vol for the level-9/high-porosity/non-healthy branch; 5 Vol is unavailable in the approved catalog. The current behavior is to block and request review, not substitute 10 Vol.
- The grey-coverage guard records an unresolved market/line approval boundary and blocks the affected guard path; it does not invent the missing Elgon table.
- High-lift/Ultra-Blondes, bleach/lightener protocols, and educational reel techniques are separate from the current DYE-only Zone Service Plan. Their absence from that planner does not block a curated first 10 ordinary-DYE Shadow cases, but those services must not be silently included in that cohort.
- Repigmentation is an explicit assessment path, not an ordinary DYE formula with missing grams.

## 6. Oxygen decision matrix

Matrix result 6912 selected / 864 blocked is oxygen-only coverage and is not proof of the full zone service decision.

A representative boundary matrix was added to `tests/app/zone-service-plan-shadow.test.ts`. It covers:

- Lift deltas: negative, 0, +0.5, +1, +1.5, +2, +2.5, +3, and +3.5.
- Hair texture: fine, coarse, unknown; normal is represented with the ordinary case.
- Hair resistance: normal, resistant, unknown.
- Grey: none, Full Coverage, Blending with stubborn-grey-only case.
- Hair history: natural, previously coloured, previously lightened.
- Hair condition: healthy and dry/slightly damaged at +3.

Expected invariant for every representative case: `selected` or `blocked`; no `missing` or `conflict`. Blocked cases carry no provisional oxygen grams, processing minutes, or checkpoint. CI is the authority for whether the added test passes.

## 7. Blocked processing/checkpoint semantics

The reviewed bug was in the Formula Sheet timer projection: a blocked oxygen decision with null processing/checkpoint values was labelled `MISSING` for both timer sources. That conflated a resolved service block with an eligible path lacking information.

The fix:
- Adds `BLOCKED` to processing/checkpoint rule statuses and timer-source vocabulary.
- If developer selection is blocked, duration and checkpoint are forced to `null` even if an upstream object were to contain stale values.
- Timer sources become `BLOCKED`, not `MISSING`.
- `armed` remains `false`.
- Existing blocker reason and alternative-service trace are preserved; no oxygen/time is invented.
- No chemical selection, mix component, ratio, Planner, or Benchmark logic is changed.

## 8. Learning-record readiness

| Requested learning field | Status | Evidence / gap |
|---|---|---|
| Diagnosis inputs | Partial | Diagnosis snapshot and diagnosis ID are linked, but the service outcome record is not a full append-only consultation aggregate. |
| Requested target | Partial | Diagnosis/plan linkage and summary exist; the outcome schema does not expose a fully normalized target snapshot in the service record itself. |
| Proposed mix by grams | Partial | Plan identity/summary and source rule IDs exist; the outcome record's planned zones are zone identifiers, not a complete structured proposed component-and-grams snapshot. |
| Provisional oxygen and time | Partial | Available in shadow result/trace; not captured as a complete immutable proposal snapshot by the current service outcome schema. |
| Stylist accept / modify / reject | Absent | Actual work and deviations can be recorded, but there is no explicit decision event for accept-as-proposed, modify, or reject-before-application. |
| Actual mixture if modified | Present | Actual zone products, measured grams, developer label, application order, and processing minutes are represented. |
| Actual colour result | Partial | Observed shade/level, evenness, condition, professional assessment, and notes exist; structured reflection and grey-coverage outcome are absent. |
| Actual grey coverage | Absent | No dedicated observed grey-coverage field in `ObservedZoneResult`. |
| Need for correction | Absent | No explicit corrective-follow-up or correction-needed field in the service outcome schema. |
| Client satisfaction | Present | `satisfied / partiallySatisfied / unsatisfied / notRecorded`. |
| `outcomeLabelStatus` | Absent | Not represented in the service outcome record or current learning contribution. |
| Rule / calibration version | Partial | `planVersion` and `sourceRuleIds` exist. Formula-request backend can stamp catalog/rule-set versions, but that lifecycle is default-off and not integrated into the frontend flow; no calibration-profile ID is recorded in the service outcome record. |

The current learning contribution projection is deliberately coarse: jurisdiction, service, catalog version, starting-level band, observed month, professional target-result category, and evenness. It does not retain exact shade/formula/developer/ratio/time or grey coverage. The service outcome UI/API foundation exists, but the consultation remains session-only and the formula-request lifecycle is default-off/not exposed through the frontend. Production persistence and the full learning capture path therefore cannot be assumed ready.

## 9. OUT_OF_SCOPE

| Service | Current boundary | Blocks first 10 ordinary-DYE Shadow cases? |
|---|---|---|
| Dedicated high-lift / Ultra-Blondes service | Separate level-12 and reel validators; not the ordinary DYE Zone Service Plan. | No, if the cohort is explicitly ordinary DYE only. Yes for a cohort that includes high-lift cases. |
| Bleach/lightener powder workflow | Separate assessment/educational validation; no integrated general bleach formula path in the DYE service planner. | No for ordinary DYE-only cases. |
| Educational Root Melt / reel techniques | Safety/evidence validators only; not a general salon formula service. | No. |
| Cross-brand or unverified Elgon line/product | Explicitly blocked from being treated as Moda&Styling instructions. | No, provided such cases are excluded or remain blocked in the shadow ledger. |

## 10. Readiness decision

**Not ready to start the first 10 cases as a structured learning cohort.** The ordinary-DYE Shadow decision path can produce provisional selected/blocked results, but the case-recording path does not yet preserve the complete proposed formula, explicit stylist accept/modify/reject decision, actual grey coverage, correction-needed label, `outcomeLabelStatus`, or exact calibration profile. Production persistence is also not confirmed/enabled. The hair-condition form begins at `HEALTHY`; the stylist must actively verify this input for each real case.

A restricted ordinary-DYE Shadow-only evaluation could be performed with a separately controlled manual record, provided all diagnosis inputs are explicitly verified and blocked services stay blocked. That is not equivalent to the requested in-app learning-ready first-10 workflow.

## 11. Safety invariants

- `approvedForFormulaExecution=false` remains mandatory.
- Confirmed oxygen, developer grams, processing duration, and checkpoint remain `null` in the shadow service plan/formula sheet.
- Provisional values remain distinct from confirmed values.
- Timer `armed=false`.
- Blocked services never gain an oxygen, duration, checkpoint, or executable work order.
- No Planner, Benchmark, mix component, ratio, or chemical decision logic is changed by this PR.
- No automatic learning or technical-rule mutation is enabled.


## 12. Unreviewed keyword-hit baseline (CI reconciliation only)

The current unreviewed keyword backlog is retained as an explicit **UNREVIEWED** baseline: **833 hits**, **220 file/term groups**, and **172 represented files**. Its current distribution is `missing=482`, `conflict=351`, with root counts `src=230`, `tests=363`, and `docs=240`. The current source-missing remainder is **183 hits in 38 groups**. Historical snapshots before batch 2 are retained only as history: immediately before batch 2 the baseline was 863 hits across 222 groups and 173 represented files (`missing=512`, `conflict=351`, `src=260`, `tests=363`, `docs=240`). The earlier pre-batch-1 and initial snapshots below are historical only. Audit-test self-exclusions are not classification or chemical resolution. Product tests remain scanned. This is not chemical approval.

The prior pinned `aggregateHash` was `6923692689041f53d737f8ff61dd3632b9ef48e65e4fb77efd65a22cf070f68a` (historical pre-batch snapshot). The batch 1 pinned `aggregateHash` is `cceccd7897800dfb5a6e0419fd8640886f73fb3e0d1a707bb2a38cb7a2067290`, taken verbatim from the first completed CI run and independently reproduced by the hash-reconciliation run.

Pre-batch source missing inventory: 239 hits in 42 groups. After batch 1, 213 source missing hits remain in 40 groups. Next burn-down candidates are the remaining source missing groups, beginning with `src/domain/formula/chemical-brain.ts` (28) and `src/app/zone-service-plan-shadow.ts` (27), subject to line-context review. Every resolved/classified hit must reduce the baseline in the same visible change.

Each hit is fingerprinted from the complete matching line after trimming only outer whitespace; internal whitespace and case are preserved. Duplicate file/term/lineHash fingerprints are counted together and the canonical sorted fingerprint JSON is SHA-256 hashed. Editing a line containing a hit changes its fingerprint and fails CI. The correct response is to review/classify the hit or make a visibly reviewed baseline update with the code change. Updating aggregateHash alone without classification or explanation of the code change is not acceptable: it could hide a same-count replacement.

The baseline file and exactly these two self-referential audit tests are excluded from scanning and never contribute to categoryCounts: `docs/chemical-decision-unreviewed-baseline.json`, `tests/audit/chemical-decision-inventory.test.ts`, and `tests/audit/audit-baseline.test.ts`. No product test file is excluded. CI rejects new/increased groups, stale/decreased groups, and aggregate hash mismatches. `hasCatchAll` is dynamically calculated from classification rules: a rule is flagged only when its file pattern spans all three scan roots and its context is absent/empty or matches arbitrary unrelated contexts. The execution gate stays closed: approvedForFormulaExecution=false; confirmed oxygen, developer grams, processing duration, and checkpoint remain null.


## 13. Source missing classification — batch 1 (semantic correction)

- Branch: `audit/src-missing-batch-1`; base: `ad6e933a6291d6e7a22908ef310b32b553cc1a5b`.
- Selected complete groups: `src/domain/formula/staff-work-order-assessment.ts` (14) and `src/domain/formula/experimental-formula-engine.test.ts` (12). No group was split.
- N = 26; corrected classification: `B_INTENTIONAL_BLOCKED=16`, `H_TECHNICAL_ONLY=10`; seven narrow rules cover the same 26 hits.
- Work-order provenance: `work-order-missing-rule-provenance-blocks` (5, B) includes the `ruleState` return-type context (line 14) plus missing source-rule IDs / missing rule-decision records (lines 15, 18, 75, 98). These paths emit `mix_rule_missing` or `stage_rule_missing`, then `blocked_unverified_rules`, and `staffCanExecute=false`.
- Work-order structure: `work-order-structural-missing-fields` (9, H) retains only lines 27, 29, 46, 79, 86, 87, 103, 106, 107. These are identity, mix/ingredient/stage completeness and structural issue-code contexts. They yield `status=invalid`, not `blocked_unverified_rules`, and do not determine oxidant, grams, processing time or checkpoint. The line-14 type context was transferred unchanged to the provenance rule.
- Experimental formula input: `experimental-missing-formula-inputs-blocked` (4, B; lines 63–66) records missing `naturalLevel`, `desiredLevel` and `tone`; evaluation returns `INVALID_INPUT` and `formula=null`.
- Last-colour date: `experimental-missing-last-colour-date-blocked` (3, B; lines 466, 471, 473) records an absent last-colour date and `BLOCKED_UNKNOWN`.
- Moisture: `experimental-missing-moisture-blocked` (3, B; lines 475, 476, 478) records absent Moisture and `BLOCKED_UNKNOWN`.
- Evidence gates: `experimental-missing-evidence-gates-block-execution` (1, B; line 85) records seven missing evidence gates. An experimental formula may be present, but `approvedForFormulaExecution=false`; execution approval remains blocked.
- Complete gates: `experimental-no-missing-gates-technical` (1, H; line 82) asserts `missingGates=[]`; this is a technical test context with no actual missing gate.
- The previous combined rule `technical-experimental-engine-missing-input-regressions` is removed and replaced by the five separate semantic rules above. No other pre-existing classification rule was changed, removed, or reprioritized.
- Batch arithmetic: `B=5+4+3+3+1=16`; `H=9+1=10`; `16+10=26`.
- Before → after, overall categories: B 52 → 64; H 69 → 57; D remains 6; E remains 12; all other categories remain 0. Classified hits remain 139. Rule count 104 → 108. Reviewed decision sites remain 1. Largest rule remains `employee-hair-condition-default-fallback=12`; `healthyDefaultHitCount=12`.
- The unreviewed baseline is unchanged: 863 total; missing 512; conflict 351; src 260; tests 363; docs 240; 222 groups; 173 represented files; source missing 213. The batch removes the same two missing groups (14 + 12) from that baseline; classification-only changes do not modify its aggregate hash.
- Previous distribution B=52/H=69 and ruleCount=104 are historical pre-correction values only, not current values.
- Previous completed CI on the pre-correction head: `51375758507`. The corrected head was validated by completed CI run `51383570893` (success): 137 test files, 2,196 tests and 57 browser E2E passed. This batch is not a chemical-rule change and does not authorize formula execution.


## 14. Source missing classification — batch 2 (current state)

- Branch: `audit/src-missing-batch-2`; PR #365; base: `b98d986bee8ffa24e813bf51c098547ad3cf9abe`.
- Selected groups: `src/domain/formula/clarification.ts` (13 missing hits), `src/domain/diagnosis/client-diagnosis-assessment.ts` (9), and `src/domain/diagnosis/client-diagnosis-types.ts` (9), 31 total source-missing hits reviewed.
- Classified N=30: `B_INTENTIONAL_BLOCKED=27`; `F_TRUE_MISSING=3`. One clarification comment at line 379 remains unclassified in the baseline; it concerns missing commercial data and is retained for separate scope review, with `OUT_OF_SCOPE` the likely future classification.
- B paths: required diagnosis fields, level/target interpretation, keratin history, pigment observation, supported service, and issue-code definitions whose corresponding assessment emits blocking issues or returns BLOCKED.
- F paths: the grey band is diagnostic only, not a coverage percentage; the exact percentage is absent. The bridge permits the missing-percentage issue and defaults `greyPercent` to 0; that zero enters the coverage split and yields 100% Fashion / 0% Natural. The missing-percentage assessment issue and issue-code type are therefore true missing-decision evidence, not a safe or approved default.
- Open product decision (not resolved in this audit PR): either require an exact grey percentage before formula generation, or define and approve a band-to-percentage conversion in a separate product PR. No conversion is invented here, and no product code or product test is changed.
- Rules: 28 exact-context rules, all with `terms: ["missing"]` and one anchored file each. Clarification: 9 B rules (11 hits) + 1 F rule (1 hit); assessment: 8 B rules + 1 F rule; types: 8 B rules + 1 F rule. The grouped clarification BLOCKED rule covers 3 hits. The three F rule IDs are `clarification-grey-percent-default-zero-true-missing`, `diagnosis-assessment-grey-percent-optional-true-missing`, and `diagnosis-issue-code-grey-percent-missing-true-gap`. Their file patterns, terms, context patterns, and priorities are unchanged; only IDs, category, and rationale changed. No catch-all; no old rule outside these three was changed or reprioritized.
- Before → after, classified hits: 139 → 169; baseline: 863 → 833; missing: 512 → 482; conflict: 351 → 351; src: 260 → 230; tests: 363 → 363; docs: 240 → 240; groups: 222 → 220; represented files: 173 → 172. Source missing: 213 → 183; source-missing groups/files: 40 → 38.
- Category totals: B 64 → 91; E 15 → 12; F 0 → 3; A=0, C=0, D=6, G=0, H=57, OUT_OF_SCOPE=0. Rule count 108 → 136; reviewed decision sites=1; largest rule remains `employee-hair-condition-default-fallback=12`; `healthyDefaultHitCount=12`. The E count and healthy-default count are independent assertions; both are 12.
- Baseline file is not modified by this repair. The candidate aggregate hash must remain exactly `d253901163b09fa13285734c70039a4f04d6b1065896e41fdb8832b67c91f7ff`, equal to the pinned baseline hash, with `baselineExact=true`.
- Execution gate: this audit does not change product behavior. The confirmed Zone Shadow oxygen, developer-gram, processing-time, and checkpoint fields are expected to remain `null`; execution approval and export/print remain closed. Educational preview values may be non-null and are not confirmed execution values. This document does not claim that every educational preview field is null or that a separate runtime execution payload was exhaustively inspected.
- No `src` code, product tests, Scanner, package manifest, or baseline file is modified. Formula execution remains closed.

- CI reconciliation history before this repair: runs `51398294989`, `51399581647`, `51400517586`, and `51402067734` are historical. Run `51402067734` reported exact baseline reconciliation but the full CI job failed at the unrelated performance assertion in `tests/app/mixing-calibration-benchmark-shadow.test.ts:287` (`maxSingleCallAt3Ms=2105.55764`, limit 2000). Run `51403544734` was a completed green run on its then-current hash-pinned head; it is not the latest pre-repair validation. The latest completed green run before this repair was `51405250536`, on the pre-repair head `f20881d2469e64cf3b64ffc7fc2a1026a46734f4` (137 test files, 2,196 tests, 57 browser E2E tests, and 1 API integration test). The hostile review of that head then identified three blockers: the three grey-percentage rules were incorrectly E; the 28 new rules lacked individual inventory assertions; and this document contained stale current-state group/file counts and an outdated CI-current marker. Any CI run after this repair must be reported against its exact head SHA; no earlier run is described as final for the repaired head.


## 15. Elgon grey-band coverage decision — implemented on 2026-12-24

The previous section's grey-percentage classification describes the pre-decision state. This section supersedes only those three grey-coverage rows; all other batch-2 history remains intact.

The approved Elgon band table for the Moda&Styling preview is:

| Recorded band | Target shade share | Same-level Natural share |
|---|---:|---:|
| 0-40 | 100% | 0% |
| 41-70 | 75% | 25% |
| 71-100 | 50% | 50% |

Integer boundaries are inclusive at 40, 41, 70 and 71 respectively. A band alone is sufficient. An exact percentage alone derives the band. When both are present they must agree; a disagreement blocks the preview. When neither is present the diagnosis and bridge block. No zero is synthesized.

The source catalogue is `data/elgon/italy/moda-styling.catalog.json`, product line Elgon Moda&Styling, Italy market, sourced from the manufacturer colour-chart PDF and manufacturer product page; the catalogue records retrieval date 2026-11-28 and revision status unknown. Available Double Naturals are `5/00`, `6/00`, `7/00`, `8/00`, `9/00`, and `10/00` (levels 5-10 only). Natural shades in the catalogue are stored as plain codes `1`, `3`, `4`, `5`, `6`, `7`, `8`, `9`, and `10` (Naturals family), plus `12/0` (Ultra Blondes family). Thus the catalogue's same-level Natural /0 equivalents are level 1=`1/0` notation (catalogue code `1`), level 3=`3/0` (code `3`), level 4=`4/0` (code `4`), levels 5-10=`5/0` through `10/0` (plain catalogue codes `5` through `10`), and level 12=`12/0` (Ultra Blondes only; not eligible as a Natural base). Level 2 and level 11 have no same-level Natural /0 code and must block whenever a Natural base is required. Level 12 likewise has no Natural-family /0 base. No /00 exists at levels 1-4, 11, or 12.

For 41-70 the same-level Natural /0 is selected even where /00 also exists. For 71-100 the same-level /00 is preferred. If that exact level has no /00, the same-level Natural /0 is used and the preview warns that the base was reduced from /00 to /0. If neither same-level shade exists, the preview blocks. No adjacent level is substituted and `0/0` remains a Corrector product, never a Natural base. A target shade that is itself /00 receives 100% target shade and no separate Natural component.

The total colour grams entered by the employee remain unchanged. The band split is calculated from that total, rounded target grams are reconciled by assigning the remainder to the Natural component, and ordinary Oxi-Cream remains 1:1 against total colour grams. These values remain educational preview values, not execution-confirmed values.

The former AWR-100 grey-coverage percentage thresholds are superseded for this split only by the approved Elgon band table above, recorded here on 2026-12-24 from the project-owner decision and the Elgon Moda&Styling catalogue. The historical AWR-100 record is retained. Its separate resistant-grey behavior remains unchanged: add 10 minutes and fix developer at 20 Vol.

The three former F rows are now classified B_INTENTIONAL_BLOCKED. The final measured movement is B 91→94 and F 3→0; H increases 57→58 for the new mismatch assertion. The scanner now measures 1,003 total hits = 170 classified + 833 unchanged baseline hits, with zero hits outside baseline, 220 groups, 172 represented files, and zero trueMissing. The candidate aggregate fingerprint must equal the pinned baseline fingerprint `d253901163b09fa13285734c70039a4f04d6b1065896e41fdb8832b67c91f7ff`; CI is authoritative for this reconciliation.

Deferred for independent review: resistant-grey `0/0` handling; red-family exception; brown `/8` exception; 71-100 target `/0` policy; zone-specific coverage; repigmentation; and the independent coverage strategy in `chemical-brain.ts`. The latter is deliberately untouched here; its difference from the clarification path is not resolved by this PR.

Execution remains closed: `approved_for_formula_execution=false`, `executionAllowed=false`, `canExport=false`, and `canPrint=false`. The result remains `DRAFT_EDUCATIONAL_PREVIEW` or `BLOCKED`; none of these values authorizes chemical execution.

## PR #366 — baseline fingerprint reconciliation

The approved aggregate fingerprint is now `d6f49e6c7940b07d8a1116be5e167d11b7414d3ddfb438acf223b5224cf07ee7`. Its change reflects a unit-test signal identity replacement inside the existing `clarification.test.ts` file/term group: `zones.condition.elasticity` was replaced by `zones.roots.greyCoverageBand`. The group count remains 1; the 220-group inventory and root distribution remain unchanged. The inventory test now explicitly requires `baselineExact === true`, `aggregateHashMismatch === false`, the candidate fingerprint to equal the stored fingerprint, and exit status 0.
