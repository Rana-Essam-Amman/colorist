# Elgon bounded evidence closure

**Purpose:** close the knowledge phase operationally without converting missing or contradictory information into invented facts.

## Decision model

Every open item receives one of two dispositions:

- **RESOLVED WITH EVIDENCE** — only after the exact required evidence is attached, independently checked, and applicable to the exact product, market, revision, and conditions.
- **BOUNDED UNKNOWN** — the fact remains unknown or conflicted, but its impact, blocking behavior, owner, required evidence, and reopening condition are explicit and machine-checked.

A BOUNDED UNKNOWN is a successful governance outcome, not a factual resolution. The underlying conflict remains unresolved. It must never be reported as verified or complete.

## What this closes

The register at `data/elgon/evidence/closure-register.json` is the authoritative list of currently bounded gaps. It covers:

- all six source conflicts currently in the evidence registry;
- the Dolce chart identity gap and the ambiguous GET THE COLOR `102` token;
- the Oxi-Cream 81-cell independent review;
- independent professional review and Skill 27 dual-source corroboration;
- Jordan market applicability, source revision/artifact identity, and the missing 10 MIN PDF digest;
- AWR-061 recolor interval;
- I | LIGHT code-level inventory and global portal completeness.

Each entry records a stable ID, disposition, owner role, affected claims, blocking effect, exact evidence needed, and reopening condition. The registry deliberately does not claim that the required evidence exists.

## Rules for resolving or reopening

1. Preserve original manufacturer artifacts immutably and record SHA-256, URL, retrieval date, language, market, revision, page count, and exact locator.
2. Keep product identity, catalog transcription, technical instructions, scientific corroboration, professional review, and market applicability as separate review axes.
3. One claim represents one independently testable proposition. Do not bundle a ratio, developer, time, coverage, and shade identity into one approval.
4. A manufacturer source can establish what Elgon printed; it does not by itself satisfy independent scientific corroboration or professional approval.
5. A scientific source can support only the proposition and conditions it actually studied. It cannot supply an Elgon-specific ratio, dose, timing, compatibility, or market instruction.
6. If a source is unavailable, inaccessible, internally inconsistent, stale, or out of market scope, retain BOUNDED UNKNOWN and block the affected capability.
7. A human review event must identify an actual independent reviewer, qualification, date, exact artifact digest, claim/cell scope, decision, and rationale. Never create a review event for the assistant or infer review from tests.
8. Do not contact Elgon. Manufacturer clarification is a required evidence condition only if it is independently supplied through an authorized channel; until then the item stays blocked.
9. Do not apply database migrations, enable learning, or activate formulas as part of evidence closure.

## Technical enforcement

`tests/catalog/elgon-bounded-evidence-closure.test.ts` asserts:

- every currently unresolved conflict has exactly one bounded disposition;
- every disposition includes a blocking effect and exact reopening evidence;
- conflicts remain unresolved until their source evidence is formally adjudicated;
- every current registry claim remains `not_executable`;
- all affected claim references exist;
- the formula, chemical execution, AI prediction, and manufacturer-rule mutation gates remain false.

These are registry-integrity tests. They do not prove a professional review, manufacturer clarification, market applicability, or runtime enforcement beyond the tested repository contract.

## Completion definition

The knowledge phase may be called **operationally closed — bounded unknowns retained** only when:

- every open conflict and material evidence gap has a register entry;
- the test proves complete coverage and fail-closed disposition;
- each genuinely resolved item carries admissible source evidence and independent review;
- all remaining items stay visibly blocked with an owner and precise reopening condition;
- the final merged commit has green CI.

It may not be called factually complete while any material BOUNDED UNKNOWN remains. Formula execution remains disabled regardless of this documentation closure.
