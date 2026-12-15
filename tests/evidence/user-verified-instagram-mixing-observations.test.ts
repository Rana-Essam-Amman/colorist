import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const readJson = (path: string) =>
  JSON.parse(readFileSync(resolve(process.cwd(), path), "utf8"));

const evidence = readJson(
  "data/elgon/evidence/user-verified-instagram-mixing-observations.json",
);
const excluded = readJson(
  "data/elgon/evidence/excluded/8-00-8-55-moda-code-exclusion.json",
);
const catalog = readJson("data/elgon/italy/moda-styling.catalog.json");
const modaShadeCodes = new Set(
  catalog.entries
    .filter((entry: { entryType: string }) => entry.entryType === "shade")
    .map((entry: { code: string }) => entry.code),
);

describe("user-verified Instagram mixing evidence", () => {
  it("keeps exactly the four user-supplied observations with exact source strings", () => {
    expect(evidence.observations).toHaveLength(4);
    expect(evidence.observations.map((item: { exactFormula: string }) => item.exactFormula)).toEqual([
      "5/555 + 5/5 + 6/5",
      "5/555 + 6/55 + 7/55",
      "1/4 6/5 + 1/4 5/5 + 1/2 6/57",
      "3 أجزاء 6.55 + 1 جزء 5.5 - Tonalight، مع جذر 6/00 + 20 Vol",
    ]);
    expect(evidence.observations.every((item: { sourceAttribution: string }) =>
      item.sourceAttribution === "USER VERIFIED FROM INSTAGRAM",
    )).toBe(true);
    expect(evidence.provenance.verificationActor).toBe("user");
    expect(evidence.provenance.assistantIndependentAccess).toBe("not_performed");
    expect(evidence.provenance.assistantIndependentVerification).toBe("not_claimed");
  });

  it("requires every Moda&Styling shade code in the observations to exist in the unchanged catalog", () => {
    const modaCodes = evidence.observations.flatMap((item: {
      productLine: string;
      components: Array<string | { code: string; productLine: string }>;
    }) => item.components
      .filter((component): component is string | { code: string; productLine: string } =>
        typeof component === "string" ? true : component.productLine === "Moda&Styling",
      )
      .map((component) => typeof component === "string" ? component : component.code)
      .filter((code) => code !== "20 Vol"));

    expect(modaCodes.length).toBeGreaterThan(0);
    for (const code of modaCodes) {
      expect(modaShadeCodes.has(code), `Missing Moda&Styling catalog shade: ${code}`).toBe(true);
    }
  });

  it("treats 6.55 and 5.5 only as Tonalight codes, not Moda catalog codes", () => {
    const tonalight = evidence.observations[3].components;
    expect(tonalight).toContainEqual({ code: "6.55", productLine: "Tonalight", parts: "3 أجزاء" });
    expect(tonalight).toContainEqual({ code: "5.5", productLine: "Tonalight", parts: "1 جزء" });
    expect(modaShadeCodes.has("6.55")).toBe(false);
    expect(modaShadeCodes.has("5.5")).toBe(false);
  });

  it("preserves source fractions and does not invent oxidant or processing time", () => {
    expect(evidence.observations[2].fractionsAsSupplied).toEqual(["1/4", "1/4", "1/2"]);
    expect(evidence.observations[0].oxidant).toBe("غير مذكور");
    expect(evidence.observations[0].processingTime).toBe("غير مذكور");
    expect(evidence.observations[1].oxidant).toBe("غير مذكور");
    expect(evidence.observations[1].processingTime).toBe("غير مذكور");
    expect(evidence.observations[2].oxidant).toBe("غير مذكور");
    expect(evidence.observations[2].processingTime).toBe("غير مذكور");
    expect(evidence.observations[3].processingTime).toBe("غير مذكور");
    expect(evidence.observations[3].oxidant).toContain("20 Vol مذكور للجذر فقط");
  });

  it("keeps evidence non-executable and out of application integration", () => {
    expect(evidence.evidenceOnly).toBe(true);
    expect(evidence.applicationIntegration).toBe("not_integrated");
    expect(evidence.executionStatus).toBe("not_executable");
    expect(evidence.observations.every((item: { executionStatus: string }) =>
      item.executionStatus === "not_executable",
    )).toBe(true);
    expect(evidence.ratioHandling.implementedInApplication).toBe(false);
    expect(evidence.constraints).toMatchObject({
      noAwrChanges: true,
      noCatalogChanges: true,
      noGateChanges: true,
      approved_for_formula_execution: false,
    });
    expect(evidence.observations.some((item: { exactFormula: string }) =>
      item.exactFormula.includes("8/55"),
    )).toBe(false);
  });

  it("records the 8/55 formula only in the separate exclusion record", () => {
    expect(excluded.status).toBe("EXCLUDED - CODE 8/55 NOT IN MODA CATALOG");
    expect(excluded.exactFormula).toBe("8/00 + 8/55");
    expect(excluded.applicationIntegration).toBe("not_integrated");
    expect(excluded.executionStatus).toBe("not_executable");
    expect(modaShadeCodes.has("8/55")).toBe(false);
  });
});
