import { describe, expect, it, vi } from "vitest";
import { createApi } from "../../backend/api/src/app.js";
import type { ApiDependencies } from "../../backend/api/src/api-types.js";
import type { ArtifactTranscriptionInput, ArtifactTranscriptionResult } from "../../backend/api/src/evidence-artifact-transcription-write.js";

function createTestApi(result: ArtifactTranscriptionResult = {
  kind: "created",
  eventId: "11111111-2222-4333-8444-555555555555"
}) {
  const recordArtifactTranscriptionEvent = vi.fn(async (
    _input: ArtifactTranscriptionInput
  ): Promise<ArtifactTranscriptionResult> => result);
  const dependencies = {
    identityIssuer: "https://identity.example",
    verifyAccessToken: async (token: string) => {
      if (token !== "valid-token") throw new Error("invalid_token");
      return { subject: "opaque-reviewer-subject" };
    },
    recordArtifactTranscriptionEvent,
    allowedOrigins: []
  } as unknown as ApiDependencies;
  return { app: createApi(dependencies), recordArtifactTranscriptionEvent };
}

function request(
  body: unknown = {
    reviewerRef: "reviewer:transcriber-001",
    cellId: "NL-1-DL-1",
    printedContent: "3% / 10 Vol"
  },
  headers: Record<string, string> = {}
) {
  return new Request("http://localhost/v1/evidence/artifacts/oxi-cream/transcription-events", {
    method: "POST",
    headers: {
      Authorization: "Bearer valid-token",
      "Content-Type": "application/json",
      "Idempotency-Key": "artifact-transcription-key-01",
      ...headers
    },
    body: JSON.stringify(body)
  });
}

describe("authenticated Oxi-Cream transcription API", () => {
  it("requires a verified bearer principal before writing", async () => {
    const { app, recordArtifactTranscriptionEvent } = createTestApi();
    const response = await app.request(request(undefined, { Authorization: "Bearer invalid-token" }));
    expect(response.status).toBe(401);
    expect(recordArtifactTranscriptionEvent).not.toHaveBeenCalled();
  });

  it("rejects malformed, oversized-shape, or client-extended payloads", async () => {
    const { app, recordArtifactTranscriptionEvent } = createTestApi();
    const forged = await app.request(request({
      reviewerRef: "reviewer:transcriber-001",
      cellId: "NL-1-DL-1",
      printedContent: "Text",
      sourceArtifactSha256: "forged",
      reviewerRole: "independent_reviewer"
    }));
    const invalidCell = await app.request(request({
      reviewerRef: "reviewer:transcriber-001",
      cellId: "NL-10-DL-1",
      printedContent: "Text"
    }));
    const invalidText = await app.request(request({
      reviewerRef: "reviewer:transcriber-001",
      cellId: "NL-1-DL-1",
      printedContent: "   "
    }));
    const unsupportedText = await app.request(request({
      reviewerRef: "reviewer:transcriber-001",
      cellId: "NL-1-DL-1",
      printedContent: "arbitrary free text"
    }));
    expect(forged.status).toBe(400);
    expect(invalidCell.status).toBe(400);
    expect(invalidText.status).toBe(400);
    expect(unsupportedText.status).toBe(400);
    expect(recordArtifactTranscriptionEvent).not.toHaveBeenCalled();
  });

  it("requires an idempotency key before persistence", async () => {
    const { app, recordArtifactTranscriptionEvent } = createTestApi();
    const response = await app.request(request(undefined, { "Idempotency-Key": "short" }));
    expect(response.status).toBe(400);
    expect(recordArtifactTranscriptionEvent).not.toHaveBeenCalled();
  });

  it("uses only server-owned source scope and binds the authenticated subject", async () => {
    const { app, recordArtifactTranscriptionEvent } = createTestApi();
    const response = await app.request(request());
    expect(response.status).toBe(201);
    expect(recordArtifactTranscriptionEvent).toHaveBeenCalledWith(expect.objectContaining({
      sourceId: "SRC-ELGON-MODA-ITALY-PDF",
      sourceArtifactSha256: "c82faa26d39bb899a59472c1e4d28e7b096998d08ed5ab4f78257a30fdb0523e",
      productLineId: "Moda&Styling",
      sourceMarketCode: "IT",
      pageNumber: 12,
      sectionName: "Oxi-Cream selector",
      cellId: "NL-1-DL-1",
      naturalLevel: 1,
      desiredLift: 1,
      reviewerRef: "reviewer:transcriber-001",
      identityIssuer: "https://identity.example",
      identitySubjectRef: "subject:opaque-reviewer-subject",
      printedContent: "3% / 10 Vol"
    }));
    const payload = await response.json();
    expect(payload).toMatchObject({
      status: "transcription_claim_recorded",
      transcriptionStatus: "TRANSCRIBED",
      independentReviewStatus: "NOT_REVIEWED",
      reviewerIdentityStatus: "REVIEWER_IDENTITY_AND_SCOPE_CHECK_PASSED",
      technicalInterpretation: null,
      executionStatus: "not_executable",
      formulaGenerationAllowed: false,
      chemicalExecutionAllowed: false
    });
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  it.each([
    [{ kind: "replayed", eventId: "11111111-2222-4333-8444-555555555555" } as const, 200],
    [{ kind: "forbidden" } as const, 403],
    [{ kind: "conflict" } as const, 409],
    [{ kind: "invalid" } as const, 400]
  ])("maps database result %j to HTTP %i", async (result, expectedStatus) => {
    const { app, recordArtifactTranscriptionEvent } = createTestApi(result);
    const response = await app.request(request());
    expect(response.status).toBe(expectedStatus);
    expect(recordArtifactTranscriptionEvent).toHaveBeenCalledTimes(1);
  });

  it("fails closed when the database writer is unavailable", async () => {
    const { app, recordArtifactTranscriptionEvent } = createTestApi();
    recordArtifactTranscriptionEvent.mockRejectedValueOnce(new Error("database unavailable"));
    const response = await app.request(request());
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "temporarily_unavailable" });
  });
});
