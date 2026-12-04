import { describe, expect, it } from "vitest";
import manifestData from "../../data/elgon/evidence/oxi-cream-selector-review-manifest.json" with { type: "json" };
import registryData from "../../data/elgon/evidence/initial-registry.json" with { type: "json" };
import type { EvidenceRegistry } from "../../backend/api/src/evidence-registry-validation.js";
import { isOxiCreamSelectorReviewManifestValid } from "../../backend/api/src/oxi-cream-selector-review-manifest-validation.js";

const registry: EvidenceRegistry = registryData;
const source = registry.sources.find((item) => item.sourceId === "SRC-ELGON-MODA-ITALY-PDF");
if (!source) throw new Error("Expected source record is missing");

describe("Oxi-Cream selector review manifest", () => {
  it("covers every 9×9 coordinate exactly once without transcribing a cell value", () => {
    expect(manifestData.cells).toHaveLength(81);
    expect(isOxiCreamSelectorReviewManifestValid(manifestData, source)).toBe(true);
  });

  it("rejects a missing coordinate", () => {
    const candidate = structuredClone(manifestData);
    candidate.cells.pop();
    expect(isOxiCreamSelectorReviewManifestValid(candidate, source)).toBe(false);
  });

  it("rejects duplicate coordinates even when the array still has 81 entries", () => {
    const candidate = structuredClone(manifestData);
    candidate.cells[80] = structuredClone(candidate.cells[0]);
    expect(isOxiCreamSelectorReviewManifestValid(candidate, source)).toBe(false);
  });

  it("rejects coordinates outside the source matrix axes", () => {
    const candidate = structuredClone(manifestData);
    candidate.cells[0].naturalLevel = 10;
    expect(isOxiCreamSelectorReviewManifestValid(candidate, source)).toBe(false);
  });

  it("rejects a source digest mismatch", () => {
    const candidate = { ...structuredClone(manifestData), sourceArtifactSha256: "a".repeat(64) };
    expect(isOxiCreamSelectorReviewManifestValid(candidate, source)).toBe(false);
  });

  it("rejects changing the source market or implying a target market", () => {
    const wrongSourceMarket = { ...structuredClone(manifestData), sourceMarket: "JO" };
    const assertedTargetMarket = { ...structuredClone(manifestData), targetMarket: "JO" };
    expect(isOxiCreamSelectorReviewManifestValid(wrongSourceMarket, source)).toBe(false);
    expect(isOxiCreamSelectorReviewManifestValid(assertedTargetMarket, source)).toBe(false);
  });

  it("rejects any unreviewed cell being populated or promoted", () => {
    const candidate = structuredClone(manifestData);
    candidate.cells[0].printedContent = "invented";
    expect(isOxiCreamSelectorReviewManifestValid(candidate, source)).toBe(false);

    const promoted = structuredClone(manifestData);
    promoted.cells[0].independentReviewStatus = "INDEPENDENTLY_VERIFIED";
    expect(isOxiCreamSelectorReviewManifestValid(promoted, source)).toBe(false);
  });

  it("rejects any cell becoming executable", () => {
    const candidate = structuredClone(manifestData);
    candidate.cells[0].executionStatus = "executable";
    expect(isOxiCreamSelectorReviewManifestValid(candidate, source)).toBe(false);
  });
});
