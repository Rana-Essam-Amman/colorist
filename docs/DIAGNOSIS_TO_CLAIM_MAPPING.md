# Diagnosis-to-claim mapping resolver

Status: server-side service/scope selector with required-field completeness checks and claim-source provenance gates. No mapping is approved or resolvable.

## Runtime behavior

The authenticated diagnosis preview returns a separate `diagnosisClaimMapping` result. The resolver uses server-resolved tenant market/product-line scope and the validated diagnosis service. The browser cannot submit mapping IDs, claims, market, product line, or review state.

For one exact-scope proposal, the resolver evaluates only the proposal's allowlisted `requiredDiagnosisFields`. It distinguishes absent values from explicit unknown/incomplete values. Numeric zero and boolean false are valid recorded values. Chemical history and allergy-test evidence have explicit completeness semantics. This is data completeness only: safety decisions remain owned by the diagnosis assessment, and a complete diagnosis does not approve the mapping.

Possible states:

- `scope_unavailable`: no qualifying server-resolved catalog scope is available.
- `invalid_registry`: the mapping or trusted evidence registry fails strict validation.
- `not_configured`: the mapping registry is empty.
- `no_service_match`: no proposal targets the diagnosis service.
- `ambiguous_proposals`: multiple proposals target the same service and scope.
- `diagnosis_fields_incomplete`: at least one required field is missing or explicitly unknown.
- `proposal_pending_review`: one matching proposal has complete required fields but remains unapproved and non-resolvable.

The mapping validator now requires every supporting claim source to match the claim's product line and market, have an identified non-empty revision label, carry a valid SHA-256 digest for the exact artifact, be content-verified or independently reviewed, and have a source locator on the claim. An artifact with an unknown revision or no immutable digest cannot support a diagnosis-to-claim proposal. This is provenance readiness, not manufacturer approval or diagnosis-specific proof.

The resolver does not evaluate chemical rules, change the safety decision, or set evidence to verified. Product-line evidence readiness remains separate from diagnosis-specific evidence.

## Why no mappings are seeded

The current registry contains Italy-scoped Moda&Styling claims whose source revisions are currently marked unknown; the official product-page source has no immutable artifact digest. The registry also contains unresolved conflicts and no approved professional/manufacturer review records. Consequently, these sources cannot yet pass the new provenance gate. Project-owner attestation for Jordan is not manufacturer confirmation. No diagnosis-to-claim relationship is inferred from service names or broad claim topics.

## Next acceptance gates

1. Establish claim-specific predicates and provenance requirements from current manufacturer evidence.
2. Select claim IDs only after each claim has the required market/product scope and no unresolved conflict.
3. Add a server-side approval workflow bound to exact mapping version, claims, scope, and evidence revision, with verified reviewer identity.
4. Only then allow a separately versioned approved mapping to resolve diagnosis-specific evidence in preview.
5. Add route-level contract tests proving browser input cannot override mapping IDs, review status, market, product line, or evidence status.

Formula generation and chemical execution remain disabled. No database migration, production data, live Neon operation, deployment, or feature activation is part of this phase.
