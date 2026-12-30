# V0.6.2 — Policy Registry and Diagnosis Gates Foundation

## Purpose and boundaries

This slice adds an independent, in-memory Shadow Policy Registry and a pure deterministic diagnosis/safety gate evaluator. It records existing repository policy decisions, their provenance, status, applicability, effect, severity, and known disagreements. It is a foundation and seed set, not a claim that every AWR or every repository policy has been migrated.

Exactly ten seed policies are registered. No new Elgon chemical rule, shade interpretation, mixing ratio, developer selection, grey Natural share, processing time, or stock assertion is introduced.

Only these files are added:
- `src/app/policy-registry.ts`
- `tests/app/policy-registry.test.ts`
- `docs/policy-registry-v062.md`

The module imports the existing `ClientDiagnosis`, `DiagnosisAssessment`, and `HairZone` types as type-only imports. It does not create a parallel diagnosis model, invoke the diagnosis assessor, call a production service, or wire into UI, adapters, ranking, formula generation, or orchestration.

## Repository evidence audit and reference counts

The source audit was performed against base `701e20e76eefd5d8d782e468717e8383139bcfe8` before implementation.

AWR-specific evidence discovered:
- **11 grouped AWR documents** under `docs/AWR-*` (AWR-001, AWR-019, AWR-050–053, AWR-060–063, AWR-140–143, AWR-160–164, AWR-190–194, AWR-200–204, AWR-210–214, AWR-220–223, AWR-230–234).
- **1 consolidated ledger**: `ADOPTED&#95;WORKING_RULES.md`, containing **14 numbered AWR entries** in its current recovered sections (AWR-001, AWR-010–018, AWR-154–157).
- **1 unresolved AWR map**: `docs/UNKNOWN-MAP-AWR-061-ELGON-MODA-STYLING-RECOLOUR-INTERVAL.md`.
- **1 AWR regression test**: `tests/domain/awr-061-recolour-interval.test.ts`.

That is **14 AWR-specific source artifacts** in the audit set (11 grouped documents + ledger + unresolved map + test). It is a repository discovery count, not a claim that all AWRs have been migrated into the registry.

The policy/diagnosis/safety evidence set also includes:
- `docs/SAFETY_POLICY.md`
- `docs/DIAGNOSIS_DECISION_CONTRACT.md`
- `docs/CLIENT_DIAGNOSIS_MODEL.md`
- `docs/DIAGNOSIS_MIX_PLANNER_SHADOW.md`
- `docs/CONSENT_POLICY_BASELINE.md`
- `docs/ELGON_ACCEPTANCE.md`
- `src/domain/diagnosis/client-diagnosis-types.ts`
- `src/domain/diagnosis/client-diagnosis-assessment.ts`
- `src/domain/safety/decision.ts`
- `src/domain/formula/safety-boundary-guards.ts`
- `src/domain/grey-service-strategy.ts`
- `src/domain/formula/grey-coverage-guards.ts`
- `data/elgon/italy/moda-styling.catalog.json`
- `src/domain/formula/elgon-shade-code.ts`
- `src/app/elgon-shade-vector.ts` and `docs/elgon-shade-vector-v061.md`

AWR-018 exists in the consolidated ledger as a cross-brand consensus statement about 10/20 Vol. This slice does not adopt it as a general Elgon rule, resolve its disagreements, or change any developer policy. AWR-001 natural-share content and AWR-154 grey blending references are not used to calculate or infer a grey formula. The existing 5 Vol exclusion/availability boundary is not changed; salon stock remains unknown unless explicitly confirmed.

## Policy taxonomy

### Statuses
- `ADOPTED_INTERNAL_RULE`: an existing internal project rule, not automatically manufacturer-verified.
- `UNRESOLVED_EXTERNAL_EVIDENCE`: unresolved evidence without a recorded external manufacturer decision.
- `DISPUTED`: repository sources disagree; preserve the disagreement.
- `BLOCKED`: an unverified or unsafe action remains blocked.
- `TECHNICAL_ONLY`: records a technical/catalog/parser fact without authorizing salon use.

### Domains
`EXECUTION`, `DIAGNOSIS`, `SAFETY`, `SERVICE`, `FORMULA`, `DEVELOPER`, `GREY`, `INVENTORY`, `SHADE_CODE`.

### Effects
`ALLOW_SHADOW`, `WARN`, `REQUIRE_INPUT`, `REQUIRE_CONFIRMATION`, `BLOCK_SHADOW`, `BLOCK_EXECUTION`.

Every policy contains a stable unique `id`, `version`, `domain`, `title`, `status`, internal `sourceReferences`, `applicability`, `effect`, `severity`, explicit `con\u0066lictsWith: PolicyId[]`, `supersedes: PolicyId[]`, and `notes`. Validation accepts untrusted input as `unknown`, checks the complete policy shape with explicit type guards, and rejects malformed records, duplicate IDs, empty source references, self-links, and links to unknown policies.

## Ten seeded policies

| ID | Status / Domain | Effect | Internal source basis |
|---|---|---|---|
| `EXECUTION-CLOSED-SHADOW-ONLY` | ADOPTED_INTERNAL_RULE / EXECUTION | BLOCK_EXECUTION | `ADOPTED&#95;WORKING_RULES.md`; diagnosis decision contract; existing solver contract |
| `DIAGNOSIS-COMPLETE-BEFORE-SERVICE` | ADOPTED_INTERNAL_RULE / DIAGNOSIS | REQUIRE_INPUT | Existing diagnosis decision contract, client diagnosis model/types and assessor |
| `NO-SILENT-CHEMICAL-OR-DIAGNOSIS-DEFAULTS` | ADOPTED_INTERNAL_RULE / DIAGNOSIS | REQUIRE_INPUT | Client diagnosis model, safety policy and assessor |
| `GREY-STRATEGY-EXPLICIT` | ADOPTED_INTERNAL_RULE / GREY | REQUIRE_INPUT | AWR-154, `resolveGreyStrategy`, Shadow planner |
| `SHADE-AXIS-2-PEARL-BEIGE-DISPUTE` | DISPUTED / SHADE_CODE | WARN | V0.6.1 vector docs, legacy parser and AWR-001 |
| `SPECIAL-CODES-NOT-ORDINARY-SHADES` | TECHNICAL_ONLY / SHADE_CODE | REQUIRE_CONFIRMATION | Moda & Styling catalog, V0.6.1 vector module/docs |
| `ANTI-RED-NOT-GREEN-ALIAS` | TECHNICAL_ONLY / SHADE_CODE | REQUIRE_CONFIRMATION | Catalog, AWR-016 naming, existing AWR-063 guard |
| `INVENTORY-AVAILABILITY-REQUIRES-EVIDENCE` | ADOPTED_INTERNAL_RULE / INVENTORY | REQUIRE_CONFIRMATION | Product directory inventory, Elgon acceptance and solver confirmation contract |
| `SAFETY-BLOCKER-PRECEDENCE` | ADOPTED_INTERNAL_RULE / SAFETY | BLOCK_SHADOW | Safety policy, existing safety combiner and diagnosis hard-hold status |
| `NUMERIC-TARGET-CONFIRMED-BEFORE-SERVICE` | ADOPTED_INTERNAL_RULE / SERVICE | REQUIRE_CONFIRMATION | Diagnosis decision contract, Shadow planner and target profile/ranking core |

The seed registry is deliberately limited to the ten requested decisions. The axis-2 dispute is represented by one disputed policy with both legacy and new source references; the legacy parser itself remains untouched and still maps digit 2 to BEIGE.

## Gate evaluator contract

`evaluateDiagnosisGates(context)` is pure and deterministic:
- Accepts the existing diagnosis model and its existing assessment result, required zones, a proposed service, an explicitly confirmed numeric target, candidate shade codes, optional stock confirmation, and explicit safety blockers.
- Does not call `assessDiagnosis`; the caller supplies the assessment, so the evaluator has no clock dependency.
- Does not mutate context, registry, or nested arrays.
- Returns a separate Shadow status/findings object and an independent Execution object.
- Each finding contains `policyId`, `outcome`, `severity`, `reasonCode`, and `miss\u0069ngInputs: string[]` (empty when no inputs are required).
- Findings are sorted by severity, outcome priority, policy ID, then reason code. Safety blockers therefore precede warnings and non-blocking outcomes, independent of input order.
- Execution always returns `status: BLOCKED`, `approvedForFormulaExecution: false`, and `developerGramsConfirmed: null`.

### Required gate behavior

- An absent diagnosis/assessment or a `needs_input` assessment emits `REQUIRE_INPUT` with existing issue field paths when available.
- Grey-positive required zones without an explicit `FULL_COVERAGE` or `GREY_BLENDING` selection emit `REQUIRE_INPUT`. No Natural percentage/share is inferred.
- Reflection axis 2 emits a `DISPUTED` warning; Shadow review can continue, but Execution remains blocked.
- The eight special codes (901, 977, 0/0, BLUE, ANTI-RED, ORANGE, RED, VIOLET) require typed special handling and confirmation rather than ordinary Shade parsing.
- ANTI-RED is not mapped or rewritten to GREEN.
- Unknown or unavailable stock emits `REQUIRE_CONFIRMATION`; catalog presence is not salon stock.
- An unconfirmed/non-numeric target before a proposed service emits `REQUIRE_CONFIRMATION`.
- A diagnosis hard hold or explicit safety blocker emits `BLOCK_SHADOW`; it sorts ahead of warnings.

## Unresolved decisions deliberately preserved

This slice does not decide:
- Natural percentage/share or any grey formula ratio.
- A general 10 Vol policy or the AWR-018 disagreement.
- The identity of any shade code whose meaning is unresolved.
- Whether 5 Vol exists in salon stock.
- Any product/developer availability not explicitly confirmed.
- Any external manufacturer confirmation not already documented in the repository.

These remain disputed, pending, blocked, or unknown according to their source evidence. No external chemical rule is imported.

## Shadow versus Execution

Shadow is a non-executable assessment record: it can explain absent inputs, disagreements, and safety holds. It does not generate a formula, calculate developer grams, rank candidates, or produce an application plan. An absence of a Shadow blocker is not authorization to execute.

Execution is a separate literal closed result in this foundation. No policy can switch it to allowed. No UI, adapter, orchestrator, service planner, formula solver, ranking path, API route, database schema, or feature flag is wired by this change.

## Future migration without production behavior changes

Later policy migrations should add source-backed records in isolated increments, preserve each original source and status, validate all relation links, and add registry-only tests. A migration must not alter a live consumer or production behavior merely by registering a policy. Any future consumer integration requires its own explicitly scoped slice, compatibility tests, and separate authorization. Do not bulk-convert every AWR into adopted policy status.

## Non-regression acceptance

The PR must verify, without modifying existing files:
- Chemical decision Inventory: `1010 = 274 + 736 + 0`.
- Protected blob: `src/app/dye-formula-gates.ts` = `655086de147b48818bc555ec2dc7ead678a11633`.
- V0.4.5 ranking outcomes: `93, 83, 78, 72, 60, 50`.
- PR #384 remains Closed / Not Merged.
- Formula execution remains closed: `approvedForFormulaExecution = false`, `developerGramsConfirmed = null`.
