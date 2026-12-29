import { describe, expect, it } from "vitest";
import evidenceRegistryData from "../../data/elgon/evidence/initial-registry.json" with { type: "json" };
import {
  isTrustedEvidenceRegistry,
  type EvidenceRegistry
} from "../../backend/api/src/evidence-registry-validation.js";

const registry: EvidenceRegistry = evidenceRegistryData;
const chartSourceId = "SRC-ELGON-MODA-ITALY-PDF";

function withArtifactDigest(artifactSha256: string | null): EvidenceRegistry {
  return {
    ...registry,
    sources: registry.sources.map((source) => source.sourceId === chartSourceId
      ? { ...source, artifactSha256 }
      : source)
  };
}

describe("evidence registry artifact digest metadata", () => {
  it("accepts the checked-in registry and a valid lowercase SHA-256 digest", () => {
    expect(isTrustedEvidenceRegistry(registry)).toBe(true);
    expect(isTrustedEvidenceRegistry(withArtifactDigest("a".repeat(64)))).toBe(true);
  });

  it("accepts unknown market applicability as metadata without treating it as applicable", () => {
    const withUnknownMarket: EvidenceRegistry = {
      ...registry,
      sources: registry.sources.map((source) => source.sourceId === chartSourceId
        ? { ...source, marketApplicability: [] }
        : source)
    };
    expect(isTrustedEvidenceRegistry(withUnknownMarket)).toBe(true);
  });

  it("allows a missing digest for a source that is not a byte artifact", () => {
    expect(isTrustedEvidenceRegistry(withArtifactDigest(null))).toBe(true);
  });

  it.each([
    "",
    "not-a-digest",
    "a".repeat(63),
    "a".repeat(65),
    "A".repeat(64)
  ])("rejects malformed artifact digest metadata: %s", (artifactSha256) => {
    expect(isTrustedEvidenceRegistry(withArtifactDigest(artifactSha256))).toBe(false);
  });
});
