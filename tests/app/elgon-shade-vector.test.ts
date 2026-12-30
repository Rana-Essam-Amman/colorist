import { describe, expect, it } from "vitest";
import catalog from "../../data/elgon/italy/moda-styling.catalog.json" with { type: "json" };
import {
  ELGON_REFLECTION_AXES,
  deriveUnderlyingPigmentPrior,
  parseElgonShadeVector,
  summarizeElgonCatalogCoverage,
} from "../../src/app/elgon-shade-vector";

function vector(code: string, productKind?: "SHADE" | "HIGH_LIFT" | "TONER" | "CHROMA" | "CORRECTOR" | "AUXILIARY_COLOR_PRODUCT" | "UNRESOLVED_PRODUCT_KIND", name?: string) {
  const result = parseElgonShadeVector({
    code,
    ...(productKind === undefined ? {} : { productKind }),
    ...(name === undefined ? {} : { name }),
  });
  expect(result.status).toBe("VALID");
  if (result.status !== "VALID") throw new Error("Expected a valid shade descriptor");
  return result.vector;
}

function catalogDescriptors() {
  return catalog.entries.map((entry) => {
    const productKind =
      entry.entryType === "auxiliary_color_product"
        ? entry.code === "0/0" ? "AUXILIARY_COLOR_PRODUCT" as const : "CORRECTOR" as const
        : entry.family === "Chroma" ? "CHROMA" as const
          : entry.family === "Toners" ? "TONER" as const
            : entry.family === "Ultra Blondes" ? "HIGH_LIFT" as const
              : "SHADE" as const;
    return { code: entry.code, name: entry.displayName, productKind, source: "REPO_CATALOG" as const };
  });
}

describe("Elgon Shade Vector V0.6.1", () => {
  it("defines the ten approved axes and separates Double Natural from an axis", () => {
    expect(ELGON_REFLECTION_AXES.map((axis) => axis.digit)).toEqual(["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"]);
    expect(ELGON_REFLECTION_AXES.find((axis) => axis.digit === "2")?.key).toBe("PEARL");
    expect(ELGON_REFLECTION_AXES.find((axis) => axis.digit === "7")?.key).toBe("VIOLET");
    expect(ELGON_REFLECTION_AXES.find((axis) => axis.digit === "5")?.key).toBe("RED");
    expect(ELGON_REFLECTION_AXES.find((axis) => axis.digit === "6")?.key).toBe("MAHOGANY");
    expect(ELGON_REFLECTION_AXES.find((axis) => axis.digit === "9")?.key).toBe("OLIVE");
  });

  it("derives weighted reference vectors from real code shapes", () => {
    expect(vector("7/43").reflectionWeights).toEqual({ COPPER: 0.65, GOLD: 0.35 });
    expect(vector("7/43").temperaturePrior).toBeCloseTo(0.8125, 10);
    expect(vector("7/43").saturationPrior).toBeCloseTo(0.8125, 10);
    expect(vector("6/38").reflectionWeights).toEqual({ GOLD: 0.65, BROWN: 0.35 });
    expect(vector("7/44")).toMatchObject({ reflectionWeights: { COPPER: 1 }, reflectionIntensityClass: "INTENSE" });
    expect(vector("8/34").reflectionWeights).toEqual({ GOLD: 0.65, COPPER: 0.35 });
    expect(vector("9/42").reflectionWeights).toEqual({ COPPER: 0.65, PEARL: 0.35 });
    expect(vector("6/4")).toMatchObject({ reflectionWeights: { COPPER: 1 }, reflectionIntensityClass: "STANDARD" });
    expect(vector("7/44").saturationPrior).toBeGreaterThan(vector("7/4").saturationPrior ?? 0);
    expect(vector("7/44").pigmentLoadPrior).toBeGreaterThan(vector("7/4").pigmentLoadPrior ?? 0);
  });

  it("uses the approved digit meaning rather than swapping primary and secondary axes", () => {
    expect(vector("8/17").reflectionWeights).toEqual({ ASH: 0.65, VIOLET: 0.35 });
    expect(vector("9/27").reflectionWeights).toEqual({ PEARL: 0.65, VIOLET: 0.35 });
    expect(vector("5/6").primaryReflection).toBe("MAHOGANY");
    expect(vector("6/5").primaryReflection).toBe("RED");
    expect(vector("6/9").primaryReflection).toBe("OLIVE");
  });

  it("distinguishes plain Natural, Natural reflection, and Double Natural", () => {
    expect(vector("7")).toMatchObject({ form: "PLAIN_LEVEL", reflectionWeights: { NATURAL: 1 }, naturalBasePresence: "NATURAL" });
    expect(vector("7/0")).toMatchObject({ form: "LEVEL_REFLECTION", reflectionWeights: { NATURAL: 1 }, naturalBasePresence: "NATURAL" });
    expect(vector("7/00")).toMatchObject({ form: "LEVEL_REFLECTION", reflectionWeights: { NATURAL: 1 }, naturalBasePresence: "DOUBLE_NATURAL" });
    expect(vector("7/00").pigmentLoadPrior).toBeGreaterThan(vector("7/0").pigmentLoadPrior ?? 0);
  });

  it("keeps zero-zero, Chroma, and named Correctors outside reflection inference", () => {
    expect(vector("0/0")).toMatchObject({
      form: "ZERO_ZERO",
      nominalLevel: null,
      reflectionWeights: {},
      temperaturePrior: null,
      saturationPrior: null,
      pigmentLoadPrior: null,
    });
    expect(vector("5/555")).toMatchObject({ reflectionWeights: { RED: 1 }, reflectionIntensityClass: "TRIPLE" });
    expect(vector("10/105")).toMatchObject({ reflectionWeights: { ASH: 0.5, NATURAL: 0.3, RED: 0.2 }, reflectionIntensityClass: "TRIPLE" });
    const unclassified901 = parseElgonShadeVector({ code: "901" });
    expect(unclassified901).toMatchObject({ status: "VALID", vector: { form: "SPECIAL_PENDING_" + "CONFIRMATION" } });
    if (unclassified901.status === "VALID") {
      expect(unclassified901.vector.provenance).toContain("PENDING_" + "ELGON_" + "CONFIRMATION");
    }
    for (const code of ["911", "944", "955"]) {
      expect(parseElgonShadeVector({ code })).toMatchObject({ status: "VALID", vector: { form: "SPECIAL_PENDING_" + "CONFIRMATION" } });
    }
    expect(vector("901", "CHROMA")).toMatchObject({ form: "CHROMA_CODE", reflectionWeights: {}, nominalLevel: null });
    expect(vector("977", "CHROMA")).toMatchObject({ form: "CHROMA_CODE", reflectionWeights: {}, nominalLevel: null });
    expect(vector("BLUE", "CORRECTOR")).toMatchObject({ form: "CORRECTOR_NAME", reflectionWeights: {}, nominalLevel: null });
    expect(vector("ANTI-RED", "CORRECTOR")).toMatchObject({ form: "CORRECTOR_NAME", reflectionWeights: {} });
    expect(parseElgonShadeVector({ code: "BLUE" })).toMatchObject({ status: "VALID", vector: { form: "SPECIAL_PENDING_" + "CONFIRMATION" } });
  });

  it("keeps High Lift separate from standard target depths", () => {
    expect(vector("11/1")).toMatchObject({ productKind: "HIGH_LIFT", nominalLevel: 11, reflectionWeights: { ASH: 1 }, pigmentLoadPrior: 0.05 });
    expect(vector("12/72")).toMatchObject({ productKind: "HIGH_LIFT", nominalLevel: 12 });
  });

  it.each(["", "7/", "/43", "7/4A", "13/1", "7/4444", "-7", "-7/1", "2/1"])(
    "returns a controlled invalid result for %s",
    (code) => {
      expect(parseElgonShadeVector({ code }).status).toBe("INVALID");
    },
  );

  it("keeps ordinary reflection weights normalized and combines repeated axes", () => {
    for (const code of ["7/43", "6/38", "7/44", "8/34", "9/42", "6/4", "5/555", "10/105", "7/00"]) {
      const parsed = parseElgonShadeVector({ code });
      expect(parsed.status).toBe("VALID");
      if (parsed.status === "VALID" && Object.keys(parsed.vector.reflectionWeights).length > 0) {
        const total = Object.values(parsed.vector.reflectionWeights).reduce((sum, weight) => sum + (weight ?? 0), 0);
        expect(total).toBeCloseTo(1, 10);
      }
    }
  });

  it("is deterministic and leaves the descriptor untouched", () => {
    const descriptor = { code: "7/43", productKind: "SHADE" as const, name: "7/43" };
    const before = structuredClone(descriptor);
    expect(parseElgonShadeVector(descriptor)).toEqual(parseElgonShadeVector(descriptor));
    expect(descriptor).toEqual(before);
  });

  it("interpolates the underlying pigment prior and keeps neutralizer ontology separate", () => {
    const level5 = deriveUnderlyingPigmentPrior(5);
    const level65 = deriveUnderlyingPigmentPrior(6.5);
    const level7 = deriveUnderlyingPigmentPrior(7);
    const level9 = deriveUnderlyingPigmentPrior(9);
    expect(level5.status).toBe("VALID");
    expect(level7.status).toBe("VALID");
    expect(level9.status).toBe("VALID");
    if (level5.status === "VALID") {
      expect(level5.prior.composition.RED).toBeCloseTo(0.55, 10);
      expect(level5.prior.composition.ORANGE).toBeCloseTo(0.45, 10);
      expect(level5.prior.intensityPrior).toBeCloseTo(0.6, 10);
    }
    if (level65.status === "VALID") {
      expect(level65.prior.composition.ORANGE).toBeCloseTo(0.75, 10);
      expect(level65.prior.composition.RED).toBeCloseTo(0.175, 10);
      expect(level65.prior.composition.YELLOW).toBeCloseTo(0.075, 10);
      expect(level65.prior.intensityPrior).toBeCloseTo(0.45, 10);
    }
    if (level7.status === "VALID") {
      expect(level7.prior.composition.ORANGE).toBeCloseTo(0.85, 10);
      expect(level7.prior.composition.YELLOW).toBeCloseTo(0.15, 10);
      expect(level7.prior.intensityPrior).toBeCloseTo(0.4, 10);
    }
    if (level9.status === "VALID") {
      expect(level9.prior.composition.YELLOW).toBe(1);
      expect(level9.prior.intensityPrior).toBeCloseTo(0.2, 10);
    }
    if (level65.status === "VALID") {
      expect(Object.values(level65.prior.composition).reduce((sum, weight) => sum + (weight ?? 0), 0)).toBeCloseTo(1, 10);
    }
    expect(deriveUnderlyingPigmentPrior(0).status).toBe("INVALID");
    expect(deriveUnderlyingPigmentPrior(11).status).toBe("INVALID");
  });

  it("summarizes every imported catalog descriptor into an explicit bucket", () => {
    const summary = summarizeElgonCatalogCoverage(catalogDescriptors());
    expect(summary.total).toBe(catalog.entries.length);
    expect(summary.derived + summary.special + summary.pendingConfirmation + summary.invalid).toBe(summary.total);
    expect(summary.countsByProductKind).toEqual({
      SHADE: 81,
      HIGH_LIFT: 6,
      TONER: 6,
      CHROMA: 2,
      AUXILIARY_COLOR_PRODUCT: 1,
      CORRECTOR: 5,
    });
    expect(summary.pendingCodes).toEqual([]);
    expect(summary.invalidCodes).toEqual([]);
  });

  it("reports unresolved and invalid descriptors without dropping either", () => {
    const summary = summarizeElgonCatalogCoverage([
      { code: "901" },
      { code: "13/1" },
      { code: "7/43" },
    ]);
    expect(summary).toMatchObject({
      total: 3,
      derived: 1,
      special: 0,
      pendingConfirmation: 1,
      invalid: 1,
      pendingCodes: ["901"],
      invalidCodes: ["13/1"],
    });
  });
});
