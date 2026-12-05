import { describe, expect, it, vi } from "vitest";
import { createApi } from "../../backend/api/src/app.js";
import type { ApiDependencies } from "../../backend/api/src/api-types.js";
import type {
  ArtifactTranscriptionReviewInput,
  ArtifactTranscriptionReviewResult
} from "../../backend/api/src/evidence-artifact-transcription-review-write.js";

function createTestApi(result: ArtifactTranscriptionReviewResult = {
  kind: "created",
  eventId: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
  reviewOutcome: "MATCHED"
}) {
  const recordArtifactTranscriptionReviewEvent = vi.fn(async (
    _input: ArtifactTranscriptionReviewInput
  ): Promise<ArtifactTranscriptionReviewResult> => result);
  const dependencies = {
    identityIssuer: "https://identity.example",
    verifyAccessToken: async (token: string) => {
      if (token !== "valid-token") throw new Error("invalid_token");
      return { subject: "opaque-independent-reviewer-subject" };
    },
    recordArtifactTranscriptionEvent: async () => ({ kind: "invalid" }),
    recordArtifactTranscriptionReviewEvent,
    allowedOrigins: []
  } as unknown as ApiDependencies;
  return { app: createApi(dependencies), recordArtifactTranscriptionReviewEvent };
}

function request(
  body: unknown = {
    reviewerRef: "reviewer:artifact-independent-001",
    transcriptionEventId: "AREV-11111111-2222-4333-8444-555555555555",
    cellId: "NL-1-DL-1",
    independentlyObservedContent: "3% / 10 Vol"
  },
  headers: Record<string, string> = {}
) {
  return new Request("http://localhost/v1/evidence/artifacts/oxi-cream/independent-review-events", {
    method: "POST",
    headers: {
      Authorization: "Bearer valid-token",
      "Content-Type": "application/json",
      "Idempotency-Key": "artifact-independent-review-001",
      ...headers
    },
    body: JSON.stringify(body)
  });
}

describe("authenticated independent Oxi-Cream transcription review API", () => {
  it("authenticates before invoking the review writer", async () => {
    const { app, recordArtifactTranscriptionReviewEvent } = createTestApi();
    const response = await app.request(request(undefined, { Authorization: "Bearer invalid-token" }));
    expect(response.status).toBe(401);
    expect(recordArtifactTranscriptionReviewEvent).not.toHaveBeenCalled();
  });

  it("rejects malformed, client-extended, or invalid event/cell payloads", async () => {
    const { app, recordArtifactTranscriptionReviewEvent } = createTestApi();
    const extended = await app.request(request({
      reviewerRef: "reviewer:artifact-independent-001",
      transcriptionEventId: "AREV-11111111-2222-4333-8444-555555555555",
      cellId: "NL-1-DL-1",
      independentlyObservedContent: "3% / 10 Vol",
      reviewerRole: "transcriber"
    }));
    const invalidEvent = await app.request(request({
      reviewerRef: "reviewer:artifact-independent-001",
      transcriptionEventId: "not-an-event",
      cellId: "NL-1-DL-1",
      independentlyObservedContent: "3% / 10 Vol"
    }));
    const invalidCell = await app.request(request({
      reviewerRef: "reviewer:artifact-independent-001",
      transcriptionEventId: "AREV-11111111-2222-4333-8444-555555555555",
      cellId: "NL-10-DL-1",
      independentlyObservedContent: "3% / 10 Vol"
    }));
    const invalidText = await app.request(request({
      reviewerRef: "reviewer:artifact-independent-001",
      transcriptionEventId: "AREV-11111111-2222-4333-8444-555555555555",
      cellId: "NL-1-DL-1",
      independentlyObservedContent: "   "
    }));
    const unsupportedText = await app.request(request({
      reviewerRef: "reviewer:artifact-independent-001",
      transcriptionEventId: "AREV-11111111-2222-4333-8444-555555555555",
      cellId: "NL-1-DL-1",
      independentlyObservedContent: "arbitrary free text"
    }));
    expect(extended.status).toBe(400);
    expect(invalidEvent.status).toBe(400);
    expect(invalidCell.status).toBe(400);
    expect(invalidText.status).toBe(400);
    expect(unsupportedText.status).toBe(400);
    expect(recordArtifactTranscriptionReviewEvent).not.toHaveBeenCalled();
  });

  it("requires an idempotency key before persistence", async () => {
    const { app, recordArtifactTranscriptionReviewEvent } = createTestApi();
    const response = await app.request(request(undefined, { "Idempotency-Key": "short" }));
    expect(response.status).toBe(400);
    expect(recordArtifactTranscriptionReviewEvent).not.toHaveBeenCalled();
  });

  it("uses the authenticated subject and server-owned source scope", async () => {
    const { app, recordArtifactTranscriptionReviewEvent } = createTestApi();
    const response = await app.request(request());
    expect(response.status).toBe(201);
    expect(recordArtifactTranscriptionReviewEvent).toHaveBeenCalledWith(expect.objectContaining({
      transcriptionEventId: "11111111-2222-4333-8444-555555555555",
      cellId: "NL-1-DL-1",
      independentlyObservedContent: "3% / 10 Vol",
      reviewerRef: "reviewer:artifact-independent-001",
      identityIssuer: "https://identity.example",
      identitySubjectRef: "subject:opaque-independent-reviewer-subject",
      idempotencyKey: "artifact-independent-review-001"
    }));
    expect(recordArtifactTranscriptionReviewEvent.mock.calls[0]?.[0].requestFingerprint)
      .toMatch(/^[a-f0-9]{64}$/);
    expect(await response.json()).toMatchObject({
      status: "independent_review_recorded",
      reviewOutcome: "MATCHED",
      independentReviewStatus: "TRANSCRIPTION_MATCHED",
      reviewerIdentityStatus: "REVIEWER_IDENTITY_AND_SCOPE_CHECK_PASSED",
      technicalInterpretation: null,
      executionStatus: "not_executable",
      formulaGenerationAllowed: false,
      chemicalExecutionAllowed: false
    });
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  it("records a discrepancy without promoting the source claim", async () => {
    const { app } = createTestApi({
      kind: "created",
      eventId: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
      reviewOutcome: "DISCREPANCY"
    });
    const response = await app.request(request());
    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({
      reviewOutcome: "DISCREPANCY",
      independentReviewStatus: "TRANSCRIPTION_DISCREPANCY",
      executionStatus: "not_executable",
      formulaGenerationAllowed: false,
      chemicalExecutionAllowed: false
    });
  });

  it.each([
    [{ kind: "replayed", eventId: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee", reviewOutcome: "MATCHED" } as const, 200],
    [{ kind: "forbidden" } as const, 403],
    [{ kind: "not_found" } as const, 404],
    [{ kind: "conflict" } as const, 409],
    [{ kind: "invalid" } as const, 400]
  ])("maps database result %j to HTTP %i", async (result, expectedStatus) => {
    const { app, recordArtifactTranscriptionReviewEvent } = createTestApi(result);
    const response = await app.request(request());
    expect(response.status).toBe(expectedStatus);
    expect(recordArtifactTranscriptionReviewEvent).toHaveBeenCalledTimes(1);
  });

  it("fails closed when the database review writer is unavailable", async () => {
    const { app, recordArtifactTranscriptionReviewEvent } = createTestApi();
    recordArtifactTranscriptionReviewEvent.mockRejectedValueOnce(new Error("database unavailable"));
    const response = await app.request(request());
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "temporarily_unavailable" });
  });
});
