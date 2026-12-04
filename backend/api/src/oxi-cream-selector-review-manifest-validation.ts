import type { EvidenceSource } from "./evidence-registry-validation.js";

const expectedAxis = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;
const digestPattern = /^[a-f0-9]{64}$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasOnlyKeys(record: Record<string, unknown>, keys: readonly string[]): boolean {
  return Object.keys(record).every((key) => keys.includes(key)) &&
    keys.every((key) => Object.hasOwn(record, key));
}

function matchesExpectedAxis(value: unknown): boolean {
  return Array.isArray(value) &&
    value.length === expectedAxis.length &&
    value.every((item, index) => item === expectedAxis[index]);
}

export function isOxiCreamSelectorReviewManifestValid(
  value: unknown,
  source: EvidenceSource | undefined
): boolean {
  if (!isRecord(value) || !source || !digestPattern.test(value.sourceArtifactSha256 as string)) {
    return false;
  }
  if (!hasOnlyKeys(value, [
    "manifestId", "manifestVersion", "sourceId", "sourceArtifactSha256", "productLine",
    "sourceMarket", "targetMarket", "revisionStatus", "page", "section", "axes", "cells"
  ])) return false;
  if (value.manifestId !== "OXI-CREAM-MODA-STYLING-ITALY-SELECTOR-REVIEW" ||
      value.manifestVersion !== "1.0.0" ||
      value.sourceId !== source.sourceId ||
      value.sourceArtifactSha256 !== source.artifactSha256 ||
      value.productLine !== source.productLine ||
      value.productLine !== "Moda&Styling" ||
      value.sourceMarket !== "IT" ||
      !source.marketApplicability.includes("IT") ||
      value.targetMarket !== null ||
      value.revisionStatus !== "unknown" ||
      source.revisionStatus !== "unknown" ||
      source.revisionLabel !== null ||
      value.page !== 12 ||
      value.section !== "Oxi-Cream selector" ||
      !isRecord(value.axes) ||
      !hasOnlyKeys(value.axes, ["naturalLevelRows", "desiredLiftColumns"]) ||
      !matchesExpectedAxis(value.axes.naturalLevelRows) ||
      !matchesExpectedAxis(value.axes.desiredLiftColumns) ||
      !Array.isArray(value.cells) ||
      value.cells.length !== 81) return false;

  const seen = new Set<string>();
  for (const candidate of value.cells) {
    if (!isRecord(candidate) || !hasOnlyKeys(candidate, [
      "cellId", "naturalLevel", "desiredLift", "locator", "printedContent",
      "technicalInterpretation", "transcriptionStatus", "transcriptionReviewEventId",
      "independentReviewStatus", "independentReviewEventId", "reviewerIdentityStatus",
      "executionStatus"
    ])) return false;
    const naturalLevel = candidate.naturalLevel;
    const desiredLift = candidate.desiredLift;
    if (typeof naturalLevel !== "number" || !expectedAxis.includes(naturalLevel as 1|2|3|4|5|6|7|8|9) ||
        typeof desiredLift !== "number" || !expectedAxis.includes(desiredLift as 1|2|3|4|5|6|7|8|9)) return false;
    const cellId = `NL-${naturalLevel}-DL-${desiredLift}`;
    if (candidate.cellId !== cellId || seen.has(cellId) ||
        candidate.printedContent !== null || candidate.technicalInterpretation !== null ||
        candidate.transcriptionStatus !== "NOT_TRANSCRIBED" ||
        candidate.transcriptionReviewEventId !== null ||
        candidate.independentReviewStatus !== "NOT_REVIEWED" ||
        candidate.independentReviewEventId !== null ||
        candidate.reviewerIdentityStatus !== "UNVERIFIED" ||
        candidate.executionStatus !== "not_executable" ||
        !isRecord(candidate.locator) ||
        !hasOnlyKeys(candidate.locator, ["page", "section", "rowLabel", "columnLabel"]) ||
        candidate.locator.page !== 12 ||
        candidate.locator.section !== "Oxi-Cream selector" ||
        candidate.locator.rowLabel !== String(naturalLevel) ||
        candidate.locator.columnLabel !== String(desiredLift)) return false;
    seen.add(cellId);
  }
  return seen.size === 81;
}
