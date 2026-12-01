# Elgon quarantined research audit package contract

**Status:** Validation foundation only. This contract does not import records into the trusted evidence registry and does not approve technical rules.

## Adopted reference

The package's `researchScope.referenceMarket` must be `IT`. Italy is the adopted Elgon project reference baseline. Additional market comparisons may be included as separately scoped research, but they must not replace the Italian baseline.

## Canonical collections

The canonical package JSON Schema validates the shape and core required fields of these ten arrays. The cross-dataset validator then verifies uniqueness and relationships between their records:

| Collection | Stable identifier | Required relationships |
| --- | --- | --- |
| `sources` | `sourceId` | None |
| `productLines` | `productLineId` | `sourceIds` |
| `products` | `productId` | `productLineId`, `sourceIds` |
| `shades` | `shadeId` | `productLineId`, `sourceIds`; optional `productId` |
| `claims` | `claimId` | `productLineId`, `sourceIds`; optional `productIds` |
| `rules` | `ruleId` | `productLineId`, `sourceIds`, `claimIds`, and `approved_for_formula_execution: false` |
| `contradictions` | `contradictionId` | At least two distinct `claimIds` and one or more `sourceIds` |
| `gaps` | `gapId` | Optional `claimIds` |
| `manufacturerQuestions` | `questionId` | `gapIds` |
| `safetyRequirements` | `requirementId` | `productLineId`, `sourceIds` |

Every identifier must be non-empty and unique within its collection. Every supplied relationship must resolve to a record in the referenced collection. A contradiction must refer to at least two distinct known claims. Rule candidates must explicitly carry `approved_for_formula_execution: false`; missing or true values are rejected.

## Validation order

1. Validate the complete package document against `schemas/elgon-research-audit-package.schema.json`. Its collection-specific definitions enforce the ten collection shapes, required core fields, list constraints, the Italian reference-market invariant, and non-executable rule-candidate state.
2. Run `validateResearchAuditPackageReferences` for identifier uniqueness and cross-collection reference integrity. `validateResearchAuditPackage` orchestrates these steps in that order.
3. Independently verify original source artifacts, their byte digests, publisher provenance, revision identity, product-line scope, and exact claim locators.
4. Keep the entire imported package quarantined as research input. It must not mutate `data/elgon/evidence/initial-registry.json`, create trusted review records, or affect diagnosis/formula decisions.

The JSON Schema validator implements step 1; the TypeScript relationship validator implements step 2. The relationship validator is not a JSON Schema engine. Neither step authenticates sources, verifies artifact bytes, assesses technical correctness, resolves contradictions, or authorizes formula generation or chemical execution.

## Data boundary

Do not populate this contract with invented records or with a summary in place of the original Grok package. When the original `audit/data`, `audit/schemas`, source ledger, and actual source artifacts are available, map them into this canonical shape without losing original identifiers, wording, provenance, uncertainty, or revision metadata. Preserve unrecognized source fields in the quarantined source archive rather than silently discarding them.
