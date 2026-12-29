import { describe, expect, it } from "vitest";
import { evaluateGreyCoverage } from "./grey-coverage-guards";

describe("Elgon-only grey coverage screening AWR-150–153", () => {
  it("blocks missing or invalid grey percentage and requires a supported distribution", () => {
    expect(evaluateGreyCoverage(undefined, { distribution: "FRONT" }).decisions[0]?.status).toBe("BLOCKED_UNKNOWN");
    expect(evaluateGreyCoverage(30, {}).decisions[0]).toMatchObject({ rule: "AWR-150", status: "BLOCKED_UNKNOWN" });
    expect(evaluateGreyCoverage(30, { distribution: "FULL" }).decisions[0]?.status).toBe("ALLOWED_SCREEN_ONLY");
    expect(evaluateGreyCoverage(0, { distribution: "SCATTERED" }).decisions[0]?.status).toBe("NOT_APPLICABLE");
    expect(evaluateGreyCoverage(101, { distribution: "FULL" }).decisions[0]?.status).toBe("BLOCKED_UNKNOWN");
  });

  it("requires dry hair and 30–40 minutes whenever grey percentage is above zero", () => {
    const valid = evaluateGreyCoverage(30, {
      distribution: "SCATTERED", applicationHairState: "DRY", applicationDurationMinutes: 35,
      resistantGrey: false, previouslyBlackColored: false,
    });
    expect(valid.decisions[1]?.status).toBe("ALLOWED_SCREEN_ONLY");
    const wet = evaluateGreyCoverage(30, {
      distribution: "FRONT", applicationHairState: "WET", applicationDurationMinutes: 35,
      resistantGrey: false, previouslyBlackColored: false,
    });
    expect(wet.decisions[1]?.status).toBe("BLOCKED");
    const tooShort = evaluateGreyCoverage(30, {
      distribution: "FULL", applicationHairState: "DRY", applicationDurationMinutes: 29,
      resistantGrey: false, previouslyBlackColored: false,
    });
    expect(tooShort.decisions[1]?.status).toBe("BLOCKED");
    const tooLong = evaluateGreyCoverage(30, {
      distribution: "FULL", applicationHairState: "DRY", applicationDurationMinutes: 41,
      resistantGrey: false, previouslyBlackColored: false,
    });
    expect(tooLong.decisions[1]?.status).toBe("BLOCKED");
    expect(evaluateGreyCoverage(0, { distribution: "FRONT" }).decisions[1]?.status).toBe("NOT_APPLICABLE");
  });

  it("rejects light-only coverage above 50% and never invents Elgon grey-coverage ratios", () => {
    const lightOnly = evaluateGreyCoverage(55, {
      distribution: "FULL", applicationHairState: "DRY", applicationDurationMinutes: 35,
      resistantGrey: false, previouslyBlackColored: false, coverageShadeCode: "9.1", productLine: "MODA_STYLING",
    }, "7.1");
    expect(lightOnly.decisions[2]?.status).toBe("REJECTED");

    const natural = evaluateGreyCoverage(55, {
      distribution: "FULL", applicationHairState: "DRY", applicationDurationMinutes: 35,
      resistantGrey: false, previouslyBlackColored: false, coverageShadeCode: "5/00", productLine: "MODA_STYLING",
    }, "7.1");
    expect(natural.decisions[2]?.status).toBe("BLOCKED_UNKNOWN");
    expect(natural.decisions[2]?.detail).toContain("قيد المراجعة");

    const unlistedNaturalLookingCode = evaluateGreyCoverage(55, {
      distribution: "FULL", applicationHairState: "DRY", applicationDurationMinutes: 35,
      resistantGrey: false, previouslyBlackColored: false, coverageShadeCode: "5.0", productLine: "MODA_STYLING",
    }, "7.1");
    expect(unlistedNaturalLookingCode.decisions[2]?.status).toBe("BLOCKED_UNKNOWN");
    expect(unlistedNaturalLookingCode.decisions[2]?.detail).toContain("NOT_LISTED_FOR_AWR_001");

    const unknownElgonCode = evaluateGreyCoverage(55, {
      distribution: "FULL", applicationHairState: "DRY", applicationDurationMinutes: 35,
      resistantGrey: false, previouslyBlackColored: false, coverageShadeCode: "2", productLine: "MODA_STYLING",
    }, "7.1");
    expect(unknownElgonCode.decisions[2]?.status).toBe("BLOCKED_UNKNOWN");
    expect(evaluateGreyCoverage(55, { distribution: "FULL" }, "7.1").decisions[2]?.status).toBe("BLOCKED_UNKNOWN");
  });

  it("requires a recorded strand test for resistant grey or previously black-coloured hair", () => {
    const resistant = evaluateGreyCoverage(30, {
      distribution: "FRONT", applicationHairState: "DRY", applicationDurationMinutes: 35,
      resistantGrey: true, previouslyBlackColored: false, strandTestCompleted: false,
    });
    expect(resistant.decisions[3]?.status).toBe("BLOCKED");
    const previousBlack = evaluateGreyCoverage(30, {
      distribution: "FULL", applicationHairState: "DRY", applicationDurationMinutes: 35,
      resistantGrey: false, previouslyBlackColored: true, strandTestCompleted: true,
    });
    expect(previousBlack.decisions[3]?.status).toBe("ALLOWED_SCREEN_ONLY");
    expect(evaluateGreyCoverage(30, { distribution: "SCATTERED" }).decisions[3]?.status).toBe("BLOCKED_UNKNOWN");
  });

  it("emits all four AWR decisions in order without authorizing execution", () => {
    const result = evaluateGreyCoverage(30, {
      distribution: "FULL", applicationHairState: "DRY", applicationDurationMinutes: 35,
      resistantGrey: false, previouslyBlackColored: false,
    });
    expect(result.trace.map(({ rule }) => rule)).toEqual(["AWR-150", "AWR-151", "AWR-152", "AWR-153"]);
    expect(result.trace.every((step) => Object.keys(step).sort().join(",") === "detail,rule")).toBe(true);
    expect(result.executionAuthorized).toBe(false);
  });
});
