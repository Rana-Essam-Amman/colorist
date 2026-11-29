import { describe, expect, it } from "vitest";
import {
  parseLearningQualityReviewVersion,
  parseServiceCatalogVersions
} from "../../backend/api/src/catalog-config.js";

describe("server-owned catalog configuration", () => {
  it("fails closed when the catalog map is absent", () => {
    expect(parseServiceCatalogVersions(undefined)).toEqual({});
  });

  it("accepts a bounded service-to-catalog-version map", () => {
    expect(parseServiceCatalogVersions(
      '{"hair-color":"elgon-catalog-v1","highlights":"elgon-highlights-v2"}'
    )).toEqual({
      "hair-color": "elgon-catalog-v1",
      highlights: "elgon-highlights-v2"
    });
  });

  it("rejects malformed, oversized, or invalid catalog maps", () => {
    expect(parseServiceCatalogVersions("{")).toBeNull();
    expect(parseServiceCatalogVersions("[]")).toBeNull();
    expect(parseServiceCatalogVersions('{"hair-color":""}')).toBeNull();
    expect(parseServiceCatalogVersions('{"bad key":"catalog-v1"}')).toBeNull();
    const oversized = Object.fromEntries(
      Array.from({ length: 101 }, (_, index) => ["service-" + index, "v1"])
    );
    expect(parseServiceCatalogVersions(JSON.stringify(oversized))).toBeNull();
  });
});

describe("server-owned quality review version", () => {
  it("accepts only a bounded version token", () => {
    expect(parseLearningQualityReviewVersion("quality-review-v1")).toBe("quality-review-v1");
    expect(parseLearningQualityReviewVersion(undefined)).toBeNull();
    expect(parseLearningQualityReviewVersion("bad version")).toBeNull();
  });
});
