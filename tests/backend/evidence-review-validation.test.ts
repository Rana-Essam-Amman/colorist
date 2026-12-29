import { describe, expect, it } from "vitest";
import Ajv2020 from "ajv/dist/2020.js";
import evidenceSchema from "../../schemas/elgon-evidence-registry.schema.json" with { type: "json" };
import evidenceRegistryData from "../../data/elgon/evidence/initial-registry.json" with { type: "json" };
import {
  isTrustedEvidenceRegistry,
  type EvidenceArtifactReviewEvent,
  type EvidenceRegistry
} from "../../backend/api/src/evidence-registry-validation.js";
import { resolveEvidenceArtifactFieldReview } from "../../backend/api/src/evidence-review-validation.js";

const validateRegistrySchema = new Ajv2020({ allErrors: true, strict: false, validateFormats: false })
  .compile(evidenceSchema);
const registry: EvidenceRegistry = evidenceRegistryData;
const source = registry.sources.find((item) => item.sourceId === "SRC-ELGON-MODA-ITALY-PDF");
if (source === undefined || typeof source.artifactSha256 !== "string") {
  throw new Error("Expected immutable PDF source digest");
}
const sourceId = source.sourceId;
const sourceArtifactSha256 = source.artifactSha256;
const sourceRevisionLabel = source.revisionLabel;
const sourceRevisionStatus = source.revisionStatus;

function transcription(overrides: Partial<EvidenceArtifactReviewEvent> = {}): EvidenceArtifactReviewEvent {
  return {
    reviewEventId: "AREV-MODA-TRANSCRIPTION-001",
    sourceId: sourceId,
    sourceArtifactSha256: sourceArtifactSha256,
    productLine: "Moda&Styling",
    sourceMarket: "IT",
    targetMarket: null,
    revisionLabel: sourceRevisionLabel,
    revisionStatus: sourceRevisionStatus as EvidenceArtifactReviewEvent["revisionStatus"],
    locator: {
      page: 1,
      region: "synthetic test fixture; not an actual source review",
      recordId: "test-fixture-only",
      row: null,
      column: null
    },
    fieldStates: [{ field: "printedLabels", status: "TRANSCRIBED" }],
    reviewerRef: "reviewer:transcriber-001",
    reviewerRole: "transcriber",
    reviewKind: "transcription",
    decision: "confirmed",
    reviewedAt: "2026-12-04T15:00:00.000Z",
    method: "original_artifact_visual_inspection",
    independentOfReviewEventId: null,
    conflictIds: [],
    ...overrides
  };
}

function independentReview(
  original: EvidenceArtifactReviewEvent,
  overrides: Partial<EvidenceArtifactReviewEvent> = {}
): EvidenceArtifactReviewEvent {
  return {
    ...original,
    reviewEventId: "AREV-MODA-INDEPENDENT-001",
    fieldStates: [{ field: "printedLabels", status: "VISUALLY_CHECKED" }],
    reviewerRef: "reviewer:independent-002",
    reviewerRole: "independent_reviewer",
    reviewKind: "independent_verification",
    independentOfReviewEventId: original.reviewEventId,
    reviewedAt: "2026-12-04T15:05:00.000Z",
    ...overrides
  };
}

function withEvents(events: EvidenceArtifactReviewEvent[]): EvidenceRegistry {
  return { ...registry, artifactReviewEvents: events };
}

describe("Elgon artifact review lifecycle", () => {
  it("executes the JSON Schema against the seed registry and review event shape", () => {
    expect(validateRegistrySchema(registry)).toBe(true);
    expect(validateRegistrySchema(withEvents([transcription()]))).toBe(true);

    const missingDigest = {
      ...transcription(),
      sourceArtifactSha256: undefined
    } as unknown as EvidenceArtifactReviewEvent;
    expect(validateRegistrySchema(withEvents([missingDigest]))).toBe(false);
  });

  it("rejects self-asserted independent verification at the JSON Schema boundary", () => {
    const invalid = {
      ...transcription(),
      fieldStates: [{ field: "printedLabels", status: "INDEPENDENTLY_VERIFIED" }]
    } as unknown as EvidenceArtifactReviewEvent;
    expect(validateRegistrySchema(withEvents([invalid]))).toBe(false);
  });

  it("adds a field-level artifact review contract to the existing registry schema", () => {
    expect(evidenceSchema.required).toContain("artifactReviewEvents");
    expect(evidenceSchema.properties.artifactReviewEvents.items.$ref)
      .toBe("#/$defs/artifactReviewEvent");
    expect(evidenceSchema.$defs.artifactReviewEvent.required)
      .toContain("sourceArtifactSha256");
    expect(evidenceSchema.$defs.artifactReviewEvent.required)
      .toContain("fieldStates");
    expect(evidenceSchema.$defs.artifactReviewEvent.properties.method.const)
      .toBe("original_artifact_visual_inspection");
  });

  it("does not allow a review event to self-assert independent or manufacturer verification", () => {
    const allowed = evidenceSchema.$defs.artifactReviewFieldState.properties.status.enum;
    expect(allowed).not.toContain("INDEPENDENTLY_VERIFIED");
    expect(allowed).not.toContain("VERIFIED_FOR_SCOPE");
    expect(allowed).not.toContain("MANUFACTURER_CONFIRMED");
  });

  it("binds every review event to the exact source artifact digest", () => {
    const first = transcription();
    expect(isTrustedEvidenceRegistry(withEvents([first]))).toBe(true);
    const mismatched = { ...first, sourceArtifactSha256: "b".repeat(64) };
    expect(isTrustedEvidenceRegistry(withEvents([mismatched]))).toBe(false);
  });

  it("requires a distinct reviewer for independent verification", () => {
    const first = transcription();
    const sameReviewer = independentReview(first, { reviewerRef: first.reviewerRef });
    expect(isTrustedEvidenceRegistry(withEvents([first, sameReviewer]))).toBe(false);
    expect(isTrustedEvidenceRegistry(withEvents([first, independentReview(first)]))).toBe(true);
  });

  it("requires the independent review to cover the same source, digest, scope, locator, and fields", () => {
    const first = transcription();
    const wrongPage = independentReview(first, {
      locator: { ...first.locator, page: first.locator.page + 1 }
    });
    expect(isTrustedEvidenceRegistry(withEvents([first, wrongPage]))).toBe(false);
  });

  it("keeps a matching two-person review pending reviewer identity verification", () => {
    const first = transcription();
    const result = resolveEvidenceArtifactFieldReview(
      withEvents([first, independentReview(first)]),
      first.reviewEventId,
      "printedLabels",
      "2026-12-04T15:10:00.000Z"
    );
    expect(result).toEqual({
      status: "REVIEW_REQUIRED",
      fieldState: "TRANSCRIBED",
      reason: "REVIEWER_IDENTITY_VERIFICATION_REQUIRED"
    });
  });



  it("does not use a future independent review before its recorded review time", () => {
    const first = transcription();
    const result = resolveEvidenceArtifactFieldReview(
      withEvents([first, independentReview(first)]),
      first.reviewEventId,
      "printedLabels",
      "2026-12-04T15:02:00.000Z"
    );
    expect(result.status).toBe("REVIEW_REQUIRED");
    expect(result.reason).toBe("SECOND_REVIEW_REQUIRED");
  });

  it("does not promote an independent review that did not visually check the field", () => {
    const first = transcription();
    const incomplete = independentReview(first, {
      fieldStates: [{ field: "printedLabels", status: "UNKNOWN" }]
    });
    const result = resolveEvidenceArtifactFieldReview(
      withEvents([first, incomplete]),
      first.reviewEventId,
      "printedLabels",
      "2026-12-04T15:10:00.000Z"
    );
    expect(result.status).toBe("BLOCKED");
    expect(result.reason).toBe("INDEPENDENT_REVIEW_INCOMPLETE");
  });

  it("holds a field as conflicted while its linked conflict remains unresolved", () => {
    const first = transcription({ conflictIds: ["CNF-MODA-COUNT-001"] });
    const second = independentReview(first, { conflictIds: ["CNF-MODA-COUNT-001"] });
    const result = resolveEvidenceArtifactFieldReview(
      withEvents([first, second]),
      first.reviewEventId,
      "printedLabels",
      "2026-12-04T15:10:00.000Z"
    );
    expect(result.status).toBe("CONFLICTED");
    expect(result.reason).toBe("UNRESOLVED_CONFLICT");
  });

  it("returns BLOCKED when a review is rejected or ambiguous", () => {
    const rejected = transcription({ decision: "ambiguous" });
    const result = resolveEvidenceArtifactFieldReview(
      withEvents([rejected]),
      rejected.reviewEventId,
      "printedLabels",
      "2026-12-04T15:10:00.000Z"
    );
    expect(result.status).toBe("BLOCKED");
    expect(result.reason).toBe("REVIEW_REJECTED_OR_AMBIGUOUS");
  });

  it("never promotes field review into formula generation or chemical execution authority", () => {
    const first = transcription();
    const result = resolveEvidenceArtifactFieldReview(
      withEvents([first, independentReview(first)]),
      first.reviewEventId,
      "printedLabels",
      "2026-12-04T15:10:00.000Z"
    );
    expect(result.status).toBe("REVIEW_REQUIRED");
    expect(["UNKNOWN", "OBSERVED_IN_SOURCE", "TRANSCRIBED", "VISUALLY_CHECKED",
      "REVIEW_REQUIRED", "CONFLICTED", "BLOCKED"]).toContain(result.status);
    expect(registry.claims.every((claim) => claim.executionStatus === "not_executable")).toBe(true);
    expect(registry.artifactReviewEvents).toEqual([]);
  });

  it("keeps the existing seed registry unchanged except for an empty event collection", () => {
    expect(registry.artifactReviewEvents).toEqual([]);
    expect(isTrustedEvidenceRegistry(registry)).toBe(true);
  });
});
