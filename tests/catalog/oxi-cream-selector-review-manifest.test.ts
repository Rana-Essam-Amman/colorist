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
    const candidate = structuredClone(manifestData) as unknown as { cells: Array<Record<string, unknown>> };
    const firstCell = candidate.cells[0];
    if (!firstCell) throw new Error("Expected first selector cell");
    candidate.cells[80] = structuredClone(firstCell);
    expect(isOxiCreamSelectorReviewManifestValid(candidate, source)).toBe(false);
  });

  it("rejects coordinates outside the source matrix axes", () => {
    const candidate = structuredClone(manifestData) as unknown as { cells: Array<Record<string, unknown>> };
    const firstCell = candidate.cells[0];
    if (!firstCell) throw new Error("Expected first selector cell");
    firstCell.naturalLevel = 10;
    expect(isOxiCreamSelectorReviewManifestValid(candidate, source)).toBe(false);
  });

  it("rejects a source digest mismatch", () => {
    const candidate = { ...structuredClone(manifestData), sourceArtifactSha256: "a".repeat(64) };
    expect(isOxiCreamSelectorReviewManifestValid(candidate, source)).toBe(false);
  });

  it("requires numeric axis labels and an unknown source revision", () => {
    const stringAxis = structuredClone(manifestData) as unknown as {
      axes: { naturalLevelRows: unknown[] };
    };
    stringAxis.axes.naturalLevelRows = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];
    expect(isOxiCreamSelectorReviewManifestValid(stringAxis, source)).toBe(false);

    const identifiedSource = { ...source, revisionStatus: "identified" };
    expect(isOxiCreamSelectorReviewManifestValid(manifestData, identifiedSource)).toBe(false);
  });


  it("keeps source-locale metadata distinct from product-market applicability", () => {
    const sourceWithUnconfirmedMarket = { ...source, marketApplicability: [] };
    expect(isOxiCreamSelectorReviewManifestValid(manifestData, sourceWithUnconfirmedMarket)).toBe(true);
  });

  it("rejects changing the source market or implying a target market", () => {
    const wrongSourceMarket = { ...structuredClone(manifestData), sourceMarket: "JO" };
    const assertedTargetMarket = { ...structuredClone(manifestData), targetMarket: "JO" };
    expect(isOxiCreamSelectorReviewManifestValid(wrongSourceMarket, source)).toBe(false);
    expect(isOxiCreamSelectorReviewManifestValid(assertedTargetMarket, source)).toBe(false);
  });

  it("rejects any unreviewed cell being populated or promoted", () => {
    const candidate = structuredClone(manifestData) as unknown as { cells: Array<Record<string, unknown>> };
    const firstCell = candidate.cells[0];
    if (!firstCell) throw new Error("Expected first selector cell");
    firstCell.printedContent = "invented";
    expect(isOxiCreamSelectorReviewManifestValid(candidate, source)).toBe(false);

    const promoted = structuredClone(manifestData) as unknown as { cells: Array<Record<string, unknown>> };
    const promotedCell = promoted.cells[0];
    if (!promotedCell) throw new Error("Expected first selector cell");
    promotedCell.independentReviewStatus = "INDEPENDENTLY_VERIFIED";
    expect(isOxiCreamSelectorReviewManifestValid(promoted, source)).toBe(false);
  });

  it("rejects any cell becoming executable", () => {
    const candidate = structuredClone(manifestData) as unknown as { cells: Array<Record<string, unknown>> };
    const firstCell = candidate.cells[0];
    if (!firstCell) throw new Error("Expected first selector cell");
    firstCell.executionStatus = "executable";
    expect(isOxiCreamSelectorReviewManifestValid(candidate, source)).toBe(false);
  });
});
