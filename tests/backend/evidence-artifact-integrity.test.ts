import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import evidenceRegistryData from "../../data/elgon/evidence/initial-registry.json" with { type: "json" };
import type { EvidenceRegistry } from "../../backend/api/src/evidence-registry-validation.js";
import { verifyEvidenceArtifactBytes } from "../../backend/api/src/evidence-artifact-integrity.js";

const registry: EvidenceRegistry = evidenceRegistryData;
const source = registry.sources.find((item) => item.sourceId === "SRC-ELGON-MODA-ITALY-PDF");
if (!source) throw new Error("Expected seeded Elgon evidence source is missing");
const artifactBytes = new TextEncoder().encode("controlled artifact bytes");
const digest = createHash("sha256").update(artifactBytes).digest("hex");

describe("evidence artifact byte integrity", () => {
  it("matches the computed SHA-256 against the source's expected digest", () => {
    const result = verifyEvidenceArtifactBytes({ ...source, artifactSha256: digest }, artifactBytes);
    expect(result.status).toBe("digest_match");
    expect(result.actualSha256).toBe(digest);
  });

  it("detects bytes that differ from the recorded artifact digest", () => {
    const result = verifyEvidenceArtifactBytes({ ...source, artifactSha256: "a".repeat(64) }, artifactBytes);
    expect(result.status).toBe("digest_mismatch");
    expect(result.actualSha256).toBe(digest);
  });

  it("does not treat a matching digest as proof of an identified revision", () => {
    const result = verifyEvidenceArtifactBytes({
      ...source,
      artifactSha256: digest,
      revisionLabel: null,
      revisionStatus: "unknown"
    }, artifactBytes);
    expect(result.status).toBe("digest_match");
    expect(result.revisionIdentified).toBe(false);
  });

  it("reports a missing expected digest without inventing one", () => {
    const result = verifyEvidenceArtifactBytes({ ...source, artifactSha256: null }, artifactBytes);
    expect(result.status).toBe("expected_digest_missing");
    expect(result.expectedSha256).toBeNull();
    expect(result.actualSha256).toBe(digest);
  });

  it("rejects malformed expected digest metadata", () => {
    const result = verifyEvidenceArtifactBytes({ ...source, artifactSha256: "not-a-digest" }, artifactBytes);
    expect(result.status).toBe("expected_digest_invalid");
  });

  it("rejects an empty artifact payload", () => {
    const result = verifyEvidenceArtifactBytes({ ...source, artifactSha256: digest }, new Uint8Array());
    expect(result.status).toBe("empty_artifact");
    expect(result.actualSha256).toBeNull();
  });
});
