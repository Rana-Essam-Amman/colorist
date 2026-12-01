# Elgon quarantined research audit package contract

**Status:** Validation foundation only. This contract does not import records into the trusted evidence registry and does not approve technical rules.

## Adopted reference

The package's `researchScope.referenceMarket` must be `IT`. Italy is the adopted Elgon project reference baseline. Additional market comparisons may be included as separately scoped research, but they must not replace the Italian baseline.

## Canonical collections

The cross-dataset validator expects these arrays after each dataset has passed its own JSON Schema validation:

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

1. Validate every individual JSON document against its dedicated JSON Schema.
2. Run `validateResearchAuditPackageReferences` for collection shape, identifier uniqueness, reference integrity, Italian reference-market invariant, and non-executable rule-candidate state.
3. Independently verify original source artifacts, their byte digests, publisher provenance, revision identity, product-line scope, and exact claim locators.
4. Keep the entire imported package quarantined as research input. It must not mutate `data/elgon/evidence/initial-registry.json`, create trusted review records, or affect diagnosis/formula decisions.

The TypeScript validator in this change implements step 2 only. It is not a JSON Schema engine and must only be called after step 1. It does not authenticate sources, verify artifact bytes, assess technical correctness, resolve contradictions, or authorize formula generation or chemical execution.

## Data boundary

Do not populate this contract with invented records or with a summary in place of the original Grok package. When the original `audit/data`, `audit/schemas`, source ledger, and actual source artifacts are available, map them into this canonical shape without losing original identifiers, wording, provenance, uncertainty, or revision metadata. Preserve unrecognized source fields in the quarantined source archive rather than silently discarding them.
