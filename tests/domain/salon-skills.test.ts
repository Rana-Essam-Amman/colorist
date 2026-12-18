import { describe, expect, it } from "vitest";
import { salonSkills } from "../../src/domain/skills.js";

describe("educational salon journeys", () => {
  it("preserves the six existing salon skills and appends exactly four new journeys", () => {
    expect(salonSkills.map((skill) => skill.id)).toEqual([
      "SKILL-001",
      "SKILL-002",
      "SKILL-003",
      "SKILL-004",
      "SKILL-005",
      "SKILL-006",
      "SKILL-007",
      "SKILL-008",
      "SKILL-009",
      "SKILL-010"
    ]);
    expect(salonSkills.slice(0, 6).map((skill) => skill.title)).toEqual([
      "ورقة برم للشيب العنيد على الجبهة",
      "فرشاية عريضة وكثيفة للجذور",
      "تسييح الجذور",
      "تمويه الشيب",
      "ترتيب السحب",
      "تقييم الرينساج"
    ]);
  });

  it("adds only the four requested educational journey topics", () => {
    expect(salonSkills.slice(6).map((skill) => skill.title)).toEqual([
      "رحلة تعليمية: دمج الشيب 60%",
      "رحلة تعليمية: Root Melt بعد السحب",
      "رحلة تعليمية: باند برتقالي",
      "رحلة تعليمية: تونر أبيض على أصفر"
    ]);
  });

  it("marks every new journey as an adopted internal decision and prohibits execution", () => {
    for (const skill of salonSkills.slice(6)) {
      expect(skill.withModa).toContain("قرار داخلي معتمد.");
      expect(skill.sourceBasis).toBe("CROSS_BRAND_CONSENSUS");
      expect(skill.boundary).toContain("EDUCATIONAL ONLY — EXECUTION PROHIBITED");
      expect(skill.doNotUseWhen).toMatch(/ممنوع/);
    }
  });

});
