import { describe, expect, it } from "vitest";
import { evaluateSafetyBoundaries } from "./safety-boundary-guards";

const completeInput = {
  hairCondition: "HEALTHY" as const,
  lastColorDate: "2026-11-30",
  assessmentDate: "2026-12-03",
  moisture: "NORMAL" as const,
  unwantedHue: "ORANGE" as const,
  selectedCorrector: "BLUE" as const,
};

describe("AWR-061 Elgon re-colour interval", () => {
  it("blocks when the last-colour date is missing", () => {
    const result = evaluateSafetyBoundaries({
      ...completeInput,
      lastColorDate: undefined,
    });
    expect(result.decisions[1]).toMatchObject({
      rule: "AWR-061",
      status: "BLOCKED_UNKNOWN",
    });
    expect(result.decisions[1]?.detail).toContain("تاريخ آخر صبغة مفقود");
  });

  it("blocks when the assessment date is missing, invalid, or earlier than the last-colour date", () => {
    for (const assessmentDate of [undefined, "2026-02-30", "2026-11-29"]) {
      const result = evaluateSafetyBoundaries({
        ...completeInput,
        assessmentDate,
      });
      expect(result.decisions[1]?.status).toBe("BLOCKED_UNKNOWN");
    }
  });

  it("requires the user hair-condition assessment independently for AWR-061", () => {
    for (const hairCondition of [undefined, "UNKNOWN"] as const) {
      const result = evaluateSafetyBoundaries({
        ...completeInput,
        hairCondition,
      });
      expect(result.decisions[1]).toMatchObject({
        rule: "AWR-061",
        status: "BLOCKED_UNKNOWN",
      });
      expect(result.decisions[1]?.detail).toContain("سؤال المستخدم عن حالة الشعر");
    }
  });

  it("keeps the rule BLOCKED even with valid dates and a known hair condition when no official Elgon interval exists", () => {
    const result = evaluateSafetyBoundaries(completeInput);
    expect(result.decisions[1]).toMatchObject({
      rule: "AWR-061",
      status: "BLOCKED_UNKNOWN",
    });
    expect(result.decisions[1]?.detail).toContain("لا يوجد بروتوكول Elgon رسمي");
    expect(result.decisions[1]?.detail).toContain("معلومة زمنية فقط");
    expect(result.executionAuthorized).toBe(false);
  });

  it("does not turn elapsed days into a minimum interval or an allow decision", () => {
    const earlier = evaluateSafetyBoundaries({
      ...completeInput,
      assessmentDate: "2026-12-01",
    });
    const later = evaluateSafetyBoundaries({
      ...completeInput,
      assessmentDate: "2027-12-01",
    });
    expect(earlier.decisions[1]?.status).toBe("BLOCKED_UNKNOWN");
    expect(later.decisions[1]?.status).toBe("BLOCKED_UNKNOWN");
  });
});
