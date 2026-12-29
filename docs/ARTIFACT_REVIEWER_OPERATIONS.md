# Oxi-Cream artifact reviewer operations

**Status:** Operator runbook for controlled, non-customer evidence review. It does not authorize live provisioning, migration, deployment, or formula execution.

## 1. Required separation of duties

For one Oxi-Cream cell, the workflow requires:

1. One authenticated reviewer with an operator-provisioned `transcriber` role for `IT / Moda&Styling`.
2. A different authenticated reviewer with an operator-provisioned `independent_reviewer` role for the same exact scope.
3. Both reviewer references must resolve to different verified identity subjects. The identity registry's unique `(identity_issuer, identity_subject_ref)` constraint prevents assigning one provider subject to two reviewer references.
4. The independent reviewer must inspect the original PDF page 12 and enter their own observation, not copy the transcriber's text or use the derived JSON as their only source.

The artifact roles are authorization scopes only. They do not prove professional qualification, Elgon manufacturer authority, regulatory authority, or competence to approve chemical instructions. Do not insert artifact reviewers into the separate professional credential registry unless a distinct professional review role and its evidence are actually being established.

## 2. Identity provisioning requirements

Before any operator inserts an identity:

- Verify the person through the configured identity provider and obtain the exact verified JWT `iss` and opaque `sub` values from a controlled authentication session.
- Use the exact configured issuer origin; do not infer it from an email address or a client request.
- Choose a stable opaque reference such as `reviewer:oxi-transcriber-01`. Do not use a person's name, email, phone, or other personal data in `reviewer_ref`.
- Retain the identity-verification evidence reference in the operator's controlled audit process. The database stores only the method and opaque evidence reference, not credential documents or personal data.
- Use only a verification method that was actually performed: `issuer_direct`, `issuer_public_registry`, `credential_document_review`, or `contractual_authority_confirmation`.
- Record an honest effective timestamp. Do not backdate verification or scope grants.

The database identity record is inserted into `app.evidence_reviewer_identities`; its verification history is appended to `app.evidence_reviewer_identity_events` with decision `verified`. These are operator-only tables. Runtime cannot read or mutate them directly.

## 3. Exact artifact scope

The first controlled review scope is fixed to:

- Market: `IT`
- Product line: `Moda&Styling`
- Source: `SRC-ELGON-MODA-ITALY-PDF`
- Artifact SHA-256 reference: `c82faa26d39bb899a59472c1e4d28e7b096998d08ed5ab4f78257a30fdb0523e`
- Page: `12`
- Section: `Oxi-Cream selector`
- Cell axis: `NL-1..9 × DL-1..9`

Each reviewer receives a separate append-only scope grant in `app.evidence_artifact_reviewer_scope_grants` and a `granted` event in `app.evidence_artifact_reviewer_scope_events`. The two permitted roles are `transcriber` and `independent_reviewer`. Scope is exact to the identity, role, market, and product line. Do not broaden to Jordan or another Elgon product line by analogy.

Revocation is a new `revoked` event, not an UPDATE or DELETE. Expiry is represented by `valid_until`. The verifier checks identity and scope at the event time and current database time, so later revocation blocks new writes without rewriting history.

## 4. Controlled cell workflow

### Transcription

The transcriber opens the original PDF and reads the printed cell at its exact NL/DL coordinate. The API accepts only these canonical printed labels:

- `R`
- `S`
- `D`
- `3% / 10 Vol`
- `3-6% / 10-20 Vol`
- `6% / 20 Vol`
- `9% / 30 Vol`

The transcriber submits one cell to:

`POST /v1/evidence/artifacts/oxi-cream/transcription-events`

with an authenticated Bearer token, an `Idempotency-Key`, and exactly `reviewerRef`, `cellId`, and `printedContent`. The API returns an opaque `AREV-<uuid>` event ID. The transcriber must preserve that ID for the second reviewer.

A successful event is a transcriber claim only. It remains `TRANSCRIBED / NOT_REVIEWED / not_executable`.

### Independent comparison

The second reviewer independently opens the original PDF page 12, locates the same cell, and reads the printed value without copying the first reviewer's answer. They submit:

`POST /v1/evidence/artifacts/oxi-cream/independent-review-events`

with an authenticated Bearer token, an `Idempotency-Key`, and exactly `reviewerRef`, `transcriptionEventId`, `cellId`, and `independentlyObservedContent`.

The database rejects self-review and verifies the second reviewer's issuer, subject, and active `independent_reviewer` scope. It records:

- `MATCHED`: exact text equality between the two submitted strings.
- `DISCREPANCY`: the two strings differ.

A discrepancy is not auto-corrected. Preserve both observations and require a further documented adjudication by an authorized human. A match proves text agreement only.

## 5. What the workflow does not prove

Neither a successful transcription nor a `MATCHED` review establishes:

- that the reviewer actually opened or inspected the original bytes (the API records a self-attested method);
- that the PDF is the current publisher-controlled revision;
- that Italy instructions apply in Jordan;
- that the shade/developer mapping is chemically correct or safe for a client;
- professional qualification, manufacturer representation, or regulatory authority;
- technical interpretation, formula approval, or permission to execute a chemical service.

The registered SHA binds the event to the source artifact reference. The API does not upload, retrieve, or re-hash the PDF. Source-byte verification is a separate evidence check.

## 6. Operational release gates

Do not use the endpoints operationally until all of the following are separately approved and verified:

1. Migration 0019 and migration 0020 are reviewed and applied to the intended Neon project/branch.
2. The exact API source is deployed and the deployed Function SHA is recorded.
3. The two real reviewer identities and exact IT / Moda&Styling scopes are provisioned by an authorized operator.
4. A controlled non-customer test proves a valid transcriber write, a different reviewer match, a discrepancy, self-review denial, revoked-scope denial, and idempotent replay.
5. The original PDF is available to both reviewers, and their review records preserve the source locator and exact event IDs.

PR merge and disposable CI do not satisfy these release gates. No reviewer identities or scopes are seeded by migrations or CI.

## 7. Permanent non-promotion rules

- No review event updates the static review manifest or the source technical-chart JSON.
- No review event changes the evidence resolver or promotes Manufacturer Knowledge.
- No `MATCHED` event changes a technical claim to `VERIFIED_FOR_SCOPE`.
- No reviewer role or review outcome changes `APPROVED_FOR_FORMULA_EXECUTION`.
- `technicalInterpretation` remains null unless a separate, source-backed interpretation workflow is implemented and approved.
- `executionStatus` remains `not_executable`; formula generation and chemical execution remain false.
The API response names the result `reviewEventStatus` and exposes the method as `reviewMethodClaim`. The original transcription event remains `independentReviewStatus=NOT_REVIEWED`; do not treat the review event response as a mutation or promotion of that source claim.


### Source locale versus product-market applicability

For the Oxi-Cream selector transcription workflow, the manifest's `sourceMarket: "IT"` and the database's `source_market_code = 'IT'` identify the source-artifact review scope used to authorize transcribers for this specific Italian-language source artifact. They do **not** establish that the Moda&Styling product or its technical instructions are authorized for sale/use in Italy, Jordan, or any other destination market. Product-market applicability is independently represented by the evidence registry's `marketApplicability`; an empty list means unknown and must remain blocking for market-specific formula use. The manifest validator must not infer product-market applicability from the source-locale/reviewer-scope marker.
