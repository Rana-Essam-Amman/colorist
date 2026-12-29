import { describe, expect, it } from "vitest";
import { evaluateColorPreview } from "./color-preview";

const fashionPair = () => evaluateColorPreview({
  currentHairCode: "5.0",
  shadeComponents: [{ code: "8.3", grams: 40 }, { code: "9.1", grams: 20 }],
  confirmedOxidantVol: 20,
});
const traceCases = {
  fashion_pair: fashionPair(),
  unsupported_codes: evaluateColorPreview({
    currentHairCode: "5.0",
    shadeComponents: [{ code: "10.11", grams: 20 }, { code: "10.12", grams: 20 }],
    confirmedOxidantVol: 20,
  }),
  rejected_oxidant: evaluateColorPreview({
    currentHairCode: "5.0",
    shadeComponents: [{ code: "8.3", grams: 40 }],
    confirmedOxidantVol: 20,
  }),
  known_code_without_digital_swatch: evaluateColorPreview({
    currentHairCode: "5.0",
    shadeComponents: [{ code: "8.3", grams: 40 }],
    confirmedOxidantVol: 30,
  }),
};

describe("Elgon colour preview safety", () => {
  it("blocks Fashion + Fashion and keeps the two entered components separate", () => {
    const result = fashionPair();
    expect(result.components.map(({ status }) => status)).toEqual(["VERIFIED_INPUT", "VERIFIED_INPUT"]);
    expect(result.trace.some(({ detail }) => detail.includes("Fashion + Fashion"))).toBe(true);
    expect(result.after.status).toBe("BLOCKED_UNKNOWN");
    expect(result.mixture.status).toBe("BLOCKED_UNKNOWN");
  });

  it("blocks unlisted 10.11 and 10.12 without rendering a fabricated strand", () => {
    const result = traceCases.unsupported_codes;
    expect(result.components.every(({ status }) => status === "BLOCKED_UNKNOWN")).toBe(true);
    expect(result.after.status).toBe("BLOCKED_UNKNOWN");
    expect(result.mixture.status).toBe("BLOCKED_UNKNOWN");
  });

  it("does not show a successful after-strand when 20 Vol is rejected by the existing AWR-018 guard", () => {
    const result = traceCases.rejected_oxidant;
    expect(result.trace.some(({ rule, detail }) => rule === "AWR-018" && detail.includes("REJECTED"))).toBe(true);
    expect(result.after.reason).toContain("20 Vol REJECTED");
  });

  it("keeps valid catalogue inputs separate but blocks unsupported digital colour values", () => {
    const result = traceCases.known_code_without_digital_swatch;
    expect(result.components[0]?.status).toBe("VERIFIED_INPUT");
    expect(result.before.status).toBe("BLOCKED_UNKNOWN");
    expect(result.mixture.status).toBe("BLOCKED_UNKNOWN");
  });

  it("preserves AWR-061 and AWR-142 blocking and formula execution remains false", () => {
    const result = fashionPair();
    expect(result.trace.some(({ rule, detail }) => rule === "AWR-061" && detail.includes("BLOCKED/UNKNOWN"))).toBe(true);
    expect(result.trace.some(({ rule, detail }) => rule === "AWR-142" && detail.includes("BLOCKED"))).toBe(true);
    expect(result.executionAuthorized).toBe(false);
    expect(result.approvedForFormulaExecution).toBe(false);
  });

  it("emits the complete runtime preview trace for the four acceptance cases", () => {
    console.log("PREVIEW_TRACE_OUTPUT_BEGIN");
    console.log(JSON.stringify(Object.fromEntries(Object.entries(traceCases).map(([key, value]) => [key, value.trace]))));
    console.log("PREVIEW_TRACE_OUTPUT_END");
  });
});
