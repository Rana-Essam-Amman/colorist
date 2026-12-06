# Elgon bounded evidence closure

**Purpose:** operationally contain missing or contradictory evidence without converting it into invented facts.

## Decision model

Every open item is represented as a bounded unknown until admissible evidence and the required review are recorded. A bounded unknown is a governance disposition, not factual resolution. The underlying source conflict remains unresolved.

## Register scope

`data/elgon/evidence/closure-register.json` is the authoritative list of currently bounded gaps. It covers:

- all six source conflicts registered in `initial-registry.json`;
- the Dolce chart identity gap and the ambiguous GET THE COLOR `102` token;
- the Oxi-Cream 81-cell independent review;
- independent professional review and claim-scoped dual-source scientific corroboration;
- Jordan market applicability, source revision/artifact identity, and the missing 10 MIN PDF digest;
- AWR-061 recolour interval;
- I | LIGHT code-level inventory and global product-portal completeness.

The register separates the status of an owner-adopted working decision from the authentication status of its supporting artifact. In particular, the second-source grey table and Intensify depth-5 precedence are preserved in the Moda&Styling closure-decision record. Their provenance limits remain explicit; neither becomes an authenticated manufacturer rule or executable formula.

## Reopening rules

1. Preserve exact manufacturer artifacts and record SHA-256, canonical URL, retrieval date, language, market, revision, page count, and locator.
2. Keep product identity, catalog transcription, technical instructions, scientific corroboration, professional review, and market applicability as separate review axes.
3. One claim represents one independently testable proposition; do not bundle ratios, developer, time, coverage, and shade identity into one approval.
4. Manufacturer evidence establishes what Elgon printed; it does not alone establish scientific corroboration or professional approval.
5. Scientific sources support only the proposition and conditions they actually studied; they cannot supply Elgon-specific ratios, doses, timing, compatibility, or market instructions.
6. If a source is unavailable, inaccessible, internally inconsistent, stale, or out of market scope, retain the bounded unknown and block the affected capability.
7. Human review requires an actual independent reviewer, qualification, date, exact artifact digest, scope, decision, and rationale. Tests and AI second passes are not human review.
8. No external contact with Elgon is performed by this workflow.
9. Do not apply database migrations, enable learning, or activate formulas as part of evidence closure.

## Technical enforcement

`tests/catalog/elgon-bounded-evidence-closure.test.ts` asserts conflict coverage, unique bounded dispositions, valid claim references, explicit blocking/reopening requirements, and the unchanged non-executable state. `tests/catalog/elgon-dolce-source-identity.test.ts` keeps the Italian Dolce sales tool distinct from the inaccessible linked chart artifact.

These are registry-integrity tests. They do not prove professional review, manufacturer clarification, market applicability, or runtime enforcement beyond the tested repository contract.

## Completion definition

The evidence workstream may be called **operationally closed — bounded unknowns retained** only when every open conflict and material evidence gap has a register entry, tests prove coverage and fail-closed disposition, resolved items carry admissible source evidence and independent review, remaining items retain precise reopening conditions, and the final merged commit has green CI.

It may not be called factually complete while material bounded unknowns remain. Formula execution remains disabled regardless of this documentation closure.
