# Elgon evidence registry — engineering contract

Status: foundation only; no chemical rule is executable.

## Purpose

This registry separates what an AI model said from what a primary source establishes. It is the evidence layer for the Elgon-first Colorist intelligence system. It does not calculate, recommend, or authorize a client formula.

## Evidence entities

- **Report**: an immutable artifact from Gemini, Grok, DeepSeek, Meta AI, or another reviewer. Preserve model, report title/version, receipt time, and SHA-256. A report is an assertion source, not a manufacturer source.
- **Source**: the actual document/page/artifact behind a claim. Record publisher, source type, product line, market, revision, retrieval time, artifact hash, authority, and verification state.
- **Claim**: one atomic statement with normalized meaning, units, product/market/hair-zone scope, source links, report assertions, and independent verification dimensions.
- **Conflict**: two or more claims that cannot safely be treated as equivalent. Conflicts remain visible until resolved by a traceable primary source or revision decision.

## Required separation of verification dimensions

Do not collapse these into one confidence score:

1. Authority: manufacturer, regulator, official education, secondary, model-only, or unknown.
2. Freshness: identified current revision, historical, unknown, or conflicting.
3. Market applicability: established, not established, not applicable, or conflicting.
4. Exactness: exact match, partial match, inferred, not checked, or conflicting.
5. Professional review: reviewed, not reviewed, or rejected.

A high-authority old document is not automatically current. A current manufacturer page does not automatically supersede an older chart unless supersession/applicability is established. Italy evidence is not automatically Jordan evidence.

## Source and report independence

- A model report may cite or reuse the same Elgon PDF as another model. Those are multiple interpretations of one source, not independent manufacturer corroboration.
- Record the cited source and whether the report reused it.
- Model consensus, majority voting, averaging, or confidence language cannot approve a ratio, dose, timing, oxidant, safety instruction, or product compatibility.
- General scientific literature may explain mechanisms. It cannot supply Elgon-specific ratios, grams, volumes, timing, or compatibility.

## Review records and manufacturer confirmation

Review records use pseudonymous reviewer references and record role, decision, review scope, time, and source references. A claim marked `manufacturer_confirmed` is schema-constrained to a manufacturer-primary authority, exact source match, current revision, established market applicability, completed professional review, and at least one linked review record. Cross-record ID resolution and reviewer credential validation remain ingestion/service responsibilities and must be independently tested before this registry is used operationally.

## Non-executable invariant

Every claim in this registry must have `executionStatus: not_executable`. Promotion into executable rules is a separate, reviewed change requiring:

- exact primary manufacturer evidence and page/section locator;
- confirmed product line, market, and revision applicability;
- qualified professional review;
- independent regression tests and conflict checks;
- a separately versioned rule-set release and explicit release approval.

The schema deliberately has no field that lets an AI report approve itself or turn a claim into an executable rule.

## Initial known source records

The current repository audit identifies the supplied 12-page Italy Moda&Styling PDF by SHA-256 `c82faa26d39bb899a59472c1e4d28e7b096998d08ed5ab4f78257a30fdb0523e`. Its embedded metadata date is not a controlled publisher revision. The catalog has 101 printed labels, classified as 95 shade entries and six auxiliary color-product labels; reconciliation with the manufacturer's declared nuance count remains unresolved. The 81-cell Oxi-Cream selector transcription was compared with this supplied artifact, but remains unapproved for formula execution.

The four research reports are known to exist (Gemini, Grok, DeepSeek, Meta AI). Do not fabricate report hashes, page locators, exact quotations, or atomized claims from summaries. Ingest their original artifacts and compute hashes before populating report records.

## Additional manufacturer-primary reference checked on 2026-11-30

- Elgon Moda&Styling official product page: https://elgoncosmetic.com/products/moda-e-styling
- The page currently describes 101 nuances and states a general 1:1 mixing ratio with Oxi-Cream and 1:2 for super-lighteners. It directs users to the Oxi-Cream table for the applicable use instructions.
- This supports only those statements at the product-page level. It does not resolve the detailed 12-page chart transcription, corrector dose/mapping, grey-coverage grid, R/S/D procedures, per-cell developer selection, timing details, current controlled chart revision, or Jordan market applicability.
- Record this as a manufacturer product-page source with retrieval date 2026-11-30, but revision status remains unknown unless the publisher identifies a controlled revision.

## Seeded source-backed claim inventory

`data/elgon/evidence/initial-registry.json` currently contains 15 atomic claims from the supplied chart and the official Elgon product page. Each claim has a page/section locator, explicit market/product-line scope, independent verification dimensions, and `executionStatus: not_executable`. The seed includes the three white-hair bands, the corrector percentage scale, the three intensifier rows, application timing/mix labels, Ultra Blonde row, R/S/D legend, and the 9×9 Oxi-Cream selector matrix structure. It intentionally does not populate the 81 selector intersections as executable rules.

Two conflicts are recorded: the manufacturer's 101-nuance statement versus the 101 printed labels classified as 95 shades plus six auxiliary labels; and the overlap between the intensifier 7–4 range and the separate depth-5 row. The 0–40% grey-grid natural-base cell is retained as null rather than guessed.

The four AI research reports (Gemini, Grok, DeepSeek, Meta AI) remain identified research inputs, but their original report artifacts were not returned by the Library search in this turn. No hashes, quotations, page locators, or synthetic report records have been fabricated. Their exact artifacts must be attached or located before report-level assertions are ingested.

## Initial conflict topics to preserve

- Printed label count versus declared nuance count.
- Natural-level / desired-lift selector interpretation and product-line scope.
- White-hair coverage grid, including its blank cell.
- Numbered neutralisation scale versus named corrector products.
- Corrector percentage basis versus intensifier gram additions.
- Whether corrector additions alter developer quantity calculations.
- R/S/D meanings and their exact procedural scope.
- Product timings and developer compatibility by product line.
- Italy documentation applicability to Jordan and current product revision.

These are conflict topics, not conclusions. Do not invent resolutions.

## Acceptance checks for future implementation

- Schema rejects a claim with any execution status other than `not_executable`.
- Model-only claims cannot be marked manufacturer-confirmed without a linked manufacturer primary source and an independent review record.
- Unknown revision or market applicability cannot satisfy an executable-rule promotion gate.
- Same-source reuse is not counted as independent corroboration.
- Conflicting numeric claims block the affected recommendation; they are never averaged.
- Missing source locators, missing units, or ambiguous product-line scope keep a claim unverified.
- Any non-null `artifactSha256` must be exactly 64 lowercase hexadecimal characters; URL-only sources may retain a null digest. A digest match proves byte identity only, not revision, publisher control, market applicability, or approval.
- Outcome observations remain observational data and cannot mutate this registry or the rule-set.

## Out of scope

No live database migration, Neon write, production deployment, AI provider/model integration, formula calculation, formula execution, customer data, or feature activation is included in this foundation.


## Trusted server-side evidence resolution

The API-only resolver in `backend/api/src/evidence-resolver.ts` evaluates one registered claim against an explicit product-line and market scope. It loads the checked-in registry on the server; callers cannot provide source authority, verification dimensions, review records, or an evidence status. Registry integrity is checked before any claim can be resolved.

A claim is returned as `VERIFIED_FOR_SCOPE` only when all of the following hold:

- The claim and every referenced source/locator/review record resolve uniquely inside the registry.
- The claim is not part of an open or unresolved conflict.
- Claim scope and every supporting source match the requested product line and market.
- At least one supporting source is manufacturer-primary, has verified content, and identifies a controlled revision.
- The claim is manufacturer-confirmed with current-revision, exact-match, and applicable-market status.
- A linked qualified-colorist review and a linked manufacturer-representative confirmation are both approved, cover every supporting source, and predate the server assessment timestamp.
- A server-owned credential verifier independently authenticates both reviewer references, roles, qualifications, and scope; a role string stored in the registry is not identity proof.

All other outcomes remain explicit holds: `NOT_FOUND`, `INVALID_REGISTRY`, `REJECTED`, `CONFLICT`, `NOT_APPLICABLE`, `EVIDENCE_INCOMPLETE`, `MANUFACTURER_CONFIRMATION_REQUIRED`, `PROFESSIONAL_REVIEW_REQUIRED`, or `REVIEWER_IDENTITY_UNVERIFIED`.

**This is not a formula authorization.** Every resolver response hard-codes `formulaGenerationAllowed: false` and `chemicalExecutionAllowed: false`, including `VERIFIED_FOR_SCOPE`. A separately reviewed manufacturer-rule registry and deterministic solver are still required.

### Diagnosis preview integration boundary

The diagnosis preview API now loads the selected tenant's catalog context through the existing tenant-scoped, forced-RLS reader and passes that server-owned context to `backend/api/src/evidence-scope-readiness.ts`. The client cannot submit a market, product-line ID, claim ID, evidence status, or assessment timestamp.

The readiness adapter maps only the explicitly supported server product-line identifier `moda-styling-125ml` to the evidence registry's canonical `Moda&Styling` name. Unknown identifiers fail closed. A `project_owner_attestation` mapping returns `mapping_confirmation_required`; it is not promoted to manufacturer or regulatory confirmation. For a mapping recorded as manufacturer/regulatory confirmation, only claims whose market and product-line scope exactly match the server-resolved context are evaluated. An empty matching set is `no_applicable_claims`, never success.

This is deliberately **product-line evidence readiness**, not diagnosis-specific evidence. There is not yet a reviewed mapping from diagnosis fields/services/swatches to the exact claim IDs needed for a case. The API therefore reports readiness metadata separately and continues to call `evaluateDiagnosisDecision` with `evidenceStatus: "not_resolved"` for every diagnosis preview. Even `scope_verified` cannot authorize a diagnosis, formula, or chemical action. A separate phase must establish and test the diagnosis-to-claim map before diagnosis-specific evidence can influence decisions.

The seeded Moda&Styling evidence remains unverified for operational use: its supplied sources are Italy-scoped, revision status is unknown, and professional/manufacturer approval records are absent. It must not be treated as Jordan-market evidence or executable technical guidance.

The resolver requires an injected server-side reviewer credential verifier. Migration 0015 adds an operator-managed identity/credential registry and a server-only adapter (`backend/api/src/evidence-reviewer-credential-verification.ts`) that calls one restricted boolean database function. The registry stores opaque identity references, issuer/credential references, role, market/product-line scope, effective validity, and append-only verification/revocation events. The review scope must use the exact canonical form `market={MARKET};productLine={PRODUCT_LINE}`. The API runtime receives no direct registry-table access and cannot provision or mutate reviewer records. The database function checks the operator-recorded verification events and does not contact credential issuers; the verification workflow must therefore be backed by an actual external issuer/public-registry/document check performed by an authorized operator. A reference string or role label alone is not proof. Migration 0015 is source-only until separately approved and applied, no reviewer records are seeded, and no production reviewer credentials are provisioned. Do not instantiate the resolver with a permissive verifier.


## Artifact byte-integrity verification foundation

`backend/api/src/evidence-artifact-integrity.ts` computes SHA-256 from caller-supplied artifact bytes and compares it with the source record's expected digest. It distinguishes an empty payload, missing or malformed expected digest, digest mismatch, and digest match. It reports controlled-revision identification separately; a matching byte digest does not establish publisher revision, market applicability, manufacturer authority, or approval.

This helper is a pure verification primitive with focused unit tests. It does not download URLs, persist verification events, mutate the evidence registry, or mark a source as approved/content-verified. The current seeded Italy PDF digest has **not** been rechecked against freshly retrieved original bytes in this change. The next acceptance step is to acquire the exact publisher artifact through a controlled source-ingestion process, retain immutable bytes and retrieval metadata, run this verifier, and independently establish its controlled revision before changing any registry status.


## Salon-supplied catalog evidence receipt — 2026-12-02

A new upload of the salon-held Moda&Styling catalog was received on 2026-12-02 and hashed from the uploaded bytes:

- Uploaded file name: `Moda_Styling__Cartella_Fotografica_digitale_low_copy.pdf`
- Printed title: `Moda&Styling Cartella Fotografica Digitale`
- Product line: Elgon Moda&Styling
- Page count: 12
- File size: 780,143 bytes
- SHA-256: `c82faa26d39bb899a59472c1e4d28e7b096998d08ed5ab4f78257a30fdb0523e`
- Receipt date: 2026-12-02
- Provenance: user-supplied salon copy; the user attests it is the same version held at the salon.
- Controlled publisher revision: unknown; no controlled revision/date is identified in the PDF.
- Market applicability: not independently established by this receipt; the PDF is Italian-language catalog material.
- Execution status: non-executable; catalog and technical transcription remain in review.

The recomputed digest matches the existing registered Moda&Styling chart artifact. This confirms byte identity with the prior registered copy only. It does not prove a controlled publisher revision, manufacturer issuance of this particular copy, Jordan pack equivalence, or professional approval. The uploaded binary remains the original conversation attachment; this registry records its identity and receipt metadata and does not claim that the binary itself has been committed to the repository.

The new page-by-page gap and PPD disposition is recorded in `docs/ELGON-GAPS.md`. The user has designated this PDF as the controlling catalog source for Moda&Styling facts it explicitly states. No new Elgon website research was performed for this receipt; missing facts remain unknown and non-executable.


## Stage B evidence lifecycle contract (2026-12-04)

This section extends the existing registry contract; it does not create a second evidence store or change any existing claim's approval state.

### Evidence states are dimension-specific

The following labels are not interchangeable:

- `OBSERVED_IN_SOURCE`: the exact text/label is visibly present at the recorded locator.
- `TRANSCRIBED`: a repository record reproduces the observed source content.
- `VISUALLY_CHECKED`: one reviewer inspected the source representation for the stated fields.
- `INDEPENDENTLY_VERIFIED`: a second reviewer, independent of the original transcription, checked the same fields against the original artifact and recorded a distinct review event.
- `VERIFIED_FOR_SCOPE`: the server-side resolver's narrowly defined evidence-readiness result. It is not formula approval or execution authority.
- `MANUFACTURER_CONFIRMED`: reserved for an explicit manufacturer-primary confirmation meeting the existing source, revision, market, professional-review, and reviewer-identity constraints.

A source observation, transcription, byte-digest match, catalog membership, or successful schema test must never automatically promote another state.

### Required review-event provenance

A visual or independent review event must identify:

- immutable source artifact digest and source record ID;
- product line, source market, target market, and revision state;
- exact page and region/table/cell or catalog-record IDs reviewed;
- exact fields reviewed (code, family, printed name, depth, selector coordinate/value, etc.);
- reviewer reference and role, without exposing personal credentials;
- review timestamp and review method;
- outcome: `confirmed`, `rejected`, or `ambiguous`;
- discrepancies and linked conflict IDs.

The second review must be performed by a distinct reviewer and must not merely repeat the first reviewer's transcription or rely only on a derived JSON file. If reviewer independence or original-artifact access cannot be established, the result remains `REVIEW_REQUIRED`.

### Catalog identity is not technical authority

A catalog code may be `VERIFIED_INPUT` for identity/picker use only after its exact printed identity and applicable catalog scope are established. That state does not establish reflection semantics, product compatibility, corrector mapping, developer selection, ratios, doses, timing, safety, or formula eligibility.

The following must remain separate:
- shade identity and printed family;
- auxiliary product identity (including named corrector labels);
- technical-chart transcription;
- technical-rule interpretation;
- manufacturer confirmation and professional approval.

Do not infer that a marketing count such as “101 nuances” includes or excludes auxiliary labels unless the manufacturer explicitly defines the count's scope. Record the observed arithmetic (for this supplied artifact: 95 shade entries plus 6 auxiliary labels = 101 printed labels) separately from the unresolved meaning of the manufacturer's count.

### Conflict handling

Conflicts are first-class records, not values to be silently normalized. For the supplied catalog, the `7/88` family disagreement between the catalog JSON and `ELGON-GAPS.md` remains unresolved until a reviewer records the exact source region and a defensible visual determination. Until then, neither representation may be promoted as independently verified.

The 9×9 Oxi-Cream selector has 81 transcribed intersections. Structural completeness (9 rows × 9 columns) is a schema/data-integrity check only. Each cell requires its own source locator and independent visual verification before the matrix can be described as cell-by-cell verified. Even then, cell verification does not authorize selecting or executing a developer.

### Non-promotion and execution invariants

- Existing claims remain `not_executable`.
- `VERIFIED_INPUT`, `VISUALLY_CHECKED`, `INDEPENDENTLY_VERIFIED`, and `VERIFIED_FOR_SCOPE` never enable formula generation or chemical execution.
- A conflict, missing locator, unknown revision, unknown market applicability, or missing independent review blocks promotion for the affected scope.
- AI/reel/research assertions remain research evidence and cannot become manufacturer knowledge by consensus, repetition, or import.
- No registry status is changed by a report import, catalog import, digest match, or test run alone.
- `APPROVED_FOR_FORMULA_EXECUTION = false` remains invariant until a separately approved release process explicitly changes it.


### Reviewer-reference versus verified reviewer identity

An artifact-review event's pseudonymous `reviewerRef` and role establish only a recorded reference and a structural distinction between the transcriber and the second reviewer. They do not prove that either reference maps to a distinct authenticated human, that the person is authorized for the stated scope, or that a credential is current.

Accordingly, the artifact-field resolver returns `REVIEW_REQUIRED` even after a matching two-person visual-review pair. Promotion to `INDEPENDENTLY_VERIFIED` remains blocked until an approved server-side identity process verifies both reviewers, their roles and scope, and the original-artifact review event. The existing reviewer-credential verifier is scoped to professional, manufacturer, and regulatory review roles; it is not silently reused for artifact-transcription roles.


## Oxi-Cream selector: cell-level review inventory

`data/elgon/evidence/oxi-cream-selector-review-manifest.json` is a review inventory for the 9×9 selector only. It binds all 81 row/column coordinates to the registered Italy Moda&Styling source ID and SHA-256 digest. It does not contain selector values, developer choices, procedural meanings, or formula rules.

All 81 cells begin with `NOT_TRANSCRIBED`, `NOT_REVIEWED`, and `UNVERIFIED` reviewer identity states. The target market is null and the source revision remains unknown. The manifest's SHA binding establishes only which bytes the inventory refers to; it does not re-verify those bytes, establish publisher-controlled revision, or prove market applicability.

A structural validator requires exactly one record for each coordinate, rejects missing/duplicate/out-of-range cells and source-scope/digest mismatches, and prevents a cell from being populated, promoted, or marked executable through this manifest. Actual cell transcription requires access to the original artifact and a separate review event under the artifact-review process. Independent verification remains blocked until reviewer identity and role/scope authorization are verified server-side.

No Oxi-Cream selector cell has been transcribed or independently verified by this change. Formula generation and chemical execution remain disabled.


### Artifact reviewer role/scope authorization boundary (Stage B)

Migration 0018 introduces operator-provisioned authorization for the `transcriber` and `independent_reviewer` roles, scoped to an exact reviewer identity, market, and product line. The database verifier binds the reviewer reference to the stored identity issuer and opaque subject reference and checks active identity/scope status at review time and current time.

This is an authorization primitive only. It does not certify professional competence, manufacturer authority, visual inspection, source-byte identity, or review-event authenticity. No reviewer identities or role grants are seeded. No artifact-review write API or resolver promotion is introduced by this migration. Artifact fields remain `REVIEW_REQUIRED` until authenticated review-event capture, exact event-to-principal binding, and original-artifact inspection evidence are implemented and verified.


### Authenticated transcription capture (Stage B, migration 0019)

The API now has a narrowly scoped write route for transcriber-submitted text against the fixed 81-cell Oxi-Cream manifest. It derives the source reference and locator from the committed manifest, binds the opaque reviewer reference to the verified token issuer/subject, checks the active Italy / Moda&Styling `transcriber` grant, and persists an append-only, idempotent event through a database function. Runtime has no direct event-table access.

This records a **transcription claim**, not verified source truth. The review method is explicitly self-attested; the route does not possess or re-hash the original PDF bytes and cannot prove visual inspection. It does not create technical interpretations, independent reviews, or Manufacturer Knowledge. Static manifest cells remain `NOT_TRANSCRIBED`; the resolver does not consume these events. The response and stored event preserve `independentReviewStatus=NOT_REVIEWED` and `executionStatus=not_executable`. No production reviewer was provisioned and no live migration/deployment was performed.

### Independent second-person transcription review capture (Stage B, migration 0020)

A separate authenticated API route now accepts an independent review against one exact transcriber event. The reviewer must have a distinct operator-provisioned reviewer identity and an active `independent_reviewer` scope for Italy / Moda&Styling. The database rejects self-review, checks issuer/subject binding and current scope, and records the second person's independently observed text as either `MATCHED` (exact text equality) or `DISCREPANCY`. Review events are append-only and idempotent; runtime has no direct table access.

This event proves only that two separately registered reviewer references submitted matching or differing text under the authenticated identity/scope checks. It does not prove professional qualification, manufacturer authority, current revision, Jordan applicability, or source-byte possession. It does not change the original transcription event's `NOT_REVIEWED` field, static manifest, technical-chart review state, or evidence resolver. No automatic promotion to `INDEPENDENTLY_VERIFIED` or `VERIFIED_FOR_SCOPE` is allowed. The original PDF must be visually inspected by the second reviewer; if identity distinctness, reviewer scope, or actual original-artifact inspection cannot be evidenced, the claim remains `REVIEW_REQUIRED`.

Migration 0020 and the API route are source-only until separately approved for live application/deployment. No reviewer identities or scopes are provisioned by this change, and no formula or chemical execution path is enabled.


## Assistant-only Oxi-Cream page-12 consistency comparison (2026-12-05)

An assistant-only visual comparison of the salon-supplied PDF page 12 against `data/elgon/italy/moda-styling.technical-chart.json` found 81/81 literal cell values matching (45 oxidant labels and 36 R/S/D markers), with no mismatch detected. The source PDF bytes were re-hashed from the Library file and matched the registered digest `c82faa26d39bb899a59472c1e4d28e7b096998d08ed5ab4f78257a30fdb0523e`.

The exact comparison method, limits, and retained expected matrix test are documented in `docs/ELGON_OXI_CREAM_SELECTOR_SOURCE_COMPARISON.md` and `tests/catalog/oxi-cream-selector-source-consistency.test.ts`.

This is **not** a transcriber event, an authenticated human review, or an independent second-person review. It does not update the 81-cell manifest, technical interpretation, source verification status, market applicability, manufacturer confirmation, or execution state. The manifest remains `NOT_TRANSCRIBED / NOT_REVIEWED / UNVERIFIED`; all execution gates remain false.
