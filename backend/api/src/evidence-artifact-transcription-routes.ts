import type { Hono } from "hono";
import manifestData from "../../../data/elgon/evidence/oxi-cream-selector-review-manifest.json" with { type: "json" };
import registryData from "../../../data/elgon/evidence/initial-registry.json" with { type: "json" };
import type { EvidenceRegistry } from "./evidence-registry-validation.js";
import { isOxiCreamSelectorReviewManifestValid } from "./oxi-cream-selector-review-manifest-validation.js";
import type { ApiDependencies } from "./api-types.js";
import { authenticate } from "./request-auth.js";
import { fingerprint, readIdempotencyKey, readJsonObject } from "./request-validation.js";

interface OxiCreamReviewCell {
  cellId: string;
  naturalLevel: number;
  desiredLift: number;
  locator: { page: number; section: string };
  transcriptionStatus: string;
}

interface OxiCreamReviewManifest {
  sourceId: string;
  sourceArtifactSha256: string;
  productLine: string;
  sourceMarket: string;
  targetMarket: string | null;
  revisionStatus: "identified" | "unknown" | "superseded" | "conflicting";
  page: number;
  section: string;
  cells: OxiCreamReviewCell[];
}

const registry = registryData as EvidenceRegistry;
const manifest = manifestData as OxiCreamReviewManifest;
const source = registry.sources.find((item) => item.sourceId === manifest.sourceId);
const manifestReady = isOxiCreamSelectorReviewManifestValid(manifest, source);
const allowedCellContents = new Set(["R","S","D","3% / 10 Vol","3-6% / 10-20 Vol","6% / 20 Vol","9% / 30 Vol"]);

function hasExactKeys(value: Record<string, unknown>, keys: readonly string[]): boolean {
  const actual = Object.keys(value).sort();
  const expected = [...keys].sort();
  return actual.length === expected.length && actual.every((key, index) => key === expected[index]);
}

export function registerEvidenceArtifactTranscriptionRoutes(
  app: Hono,
  dependencies: ApiDependencies
): void {
  app.post("/v1/evidence/artifacts/oxi-cream/transcription-events", async (context) => {
    context.header("Cache-Control", "no-store");
    const principal = await authenticate(
      context.req.header("Authorization"), dependencies.verifyAccessToken
    );
    if (!principal) return context.json({ error: "unauthorized" }, 401);

    const idempotencyKey = readIdempotencyKey(context.req.header("Idempotency-Key"));
    if (!idempotencyKey) return context.json({ error: "idempotency_key_required" }, 400);

    const body = await readJsonObject(context.req.raw);
    if (!body || !hasExactKeys(body, ["reviewerRef", "cellId", "printedContent"]) ||
        typeof body.reviewerRef !== "string" ||
        !/^reviewer:[A-Za-z0-9._:-]{1,112}$/.test(body.reviewerRef) ||
        typeof body.cellId !== "string" ||
        !/^NL-[1-9]-DL-[1-9]$/.test(body.cellId) ||
        typeof body.printedContent !== "string" ||
        body.printedContent.trim().length < 1 ||
        body.printedContent.length > 300 ||
        !allowedCellContents.has(body.printedContent) ||
        body.printedContent.includes("\u0000")) {
      return context.json({ error: "invalid_artifact_transcription" }, 400);
    }

    if (!manifestReady || !source || !dependencies.identityIssuer.trim()) {
      return context.json({ error: "artifact_transcription_unavailable" }, 503);
    }

    const cell = manifest.cells.find((candidate) => candidate.cellId === body.cellId);
    if (!cell || cell.transcriptionStatus !== "NOT_TRANSCRIBED") {
      return context.json({ error: "artifact_cell_not_available" }, 404);
    }

    try {
      const result = await dependencies.recordArtifactTranscriptionEvent({
        sourceId: manifest.sourceId,
        sourceArtifactSha256: manifest.sourceArtifactSha256,
        productLineId: manifest.productLine,
        sourceMarketCode: manifest.sourceMarket,
        pageNumber: cell.locator.page,
        sectionName: cell.locator.section,
        cellId: cell.cellId,
        naturalLevel: cell.naturalLevel,
        desiredLift: cell.desiredLift,
        printedContent: body.printedContent,
        reviewerRef: body.reviewerRef,
        identityIssuer: dependencies.identityIssuer,
        identitySubjectRef: `subject:${principal.subject}`,
        idempotencyKey,
        requestFingerprint: fingerprint({
          operation: "oxi_cream_artifact_transcription",
          sourceId: manifest.sourceId,
          sourceArtifactSha256: manifest.sourceArtifactSha256,
          productLineId: manifest.productLine,
          sourceMarketCode: manifest.sourceMarket,
          pageNumber: cell.locator.page,
          sectionName: cell.locator.section,
          reviewerRef: body.reviewerRef,
          cellId: cell.cellId,
          naturalLevel: cell.naturalLevel,
          desiredLift: cell.desiredLift,
          printedContent: body.printedContent
        })
      });

      if (result.kind === "forbidden") {
        return context.json({ error: "reviewer_not_authorized_for_artifact_scope" }, 403);
      }
      if (result.kind === "invalid") {
        return context.json({ error: "invalid_artifact_transcription" }, 400);
      }
      if (result.kind === "conflict") {
        return context.json({ error: "idempotency_conflict" }, 409);
      }

      return context.json({
        eventId: `AREV-${result.eventId.toUpperCase()}`,
        status: result.kind === "created" ? "transcription_claim_recorded" : "transcription_claim_already_recorded",
        transcriptionStatus: "TRANSCRIBED",
        independentReviewStatus: "NOT_REVIEWED",
        reviewerIdentityStatus: "REVIEWER_IDENTITY_AND_SCOPE_CHECK_PASSED",
        reviewMethod: "SELF_ATTESTED_ORIGINAL_ARTIFACT_VISUAL_INSPECTION",
        technicalInterpretation: null,
        executionStatus: "not_executable",
        formulaGenerationAllowed: false,
        chemicalExecutionAllowed: false
      }, result.kind === "created" ? 201 : 200);
    } catch {
      return context.json({ error: "temporarily_unavailable" }, 503);
    }
  });
}
