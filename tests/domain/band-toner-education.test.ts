import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const skill = readFileSync(".agents/skills/band-toner-education/SKILL.md", "utf8");
const rules = readFileSync("ADOPTED_WORKING_RULES.md", "utf8");
const router = readFileSync(".agents/skills/colorist-skill-router/SKILL.md", "utf8");

describe("band, seepage, and toner-weight educational boundary", () => {
  it("keeps every numeric or shade-depth hypothesis explicitly pending and execution-prohibited", () => {
    const requiredClaims = [
      "30 seconds",
      "5 minutes",
      "one level higher",
      "half a level lower",
      "20%",
      "base 8",
      "10%",
      "20%",
      "two levels darker",
      "copper reference"
    ];

    const lines = skill.split("\\n");
    for (const claim of requiredClaims) {
      const matchingLines = lines.filter((candidate) => candidate.includes(claim));
      expect(matchingLines.length, `missing educational claim: ${claim}`).toBeGreaterThan(0);
      for (const line of matchingLines) {
        expect(line).toContain("PENDING ELGON CONFIRMATION - التنفيذ محظور");
      }
    }
  });

  it("keeps the band re-lightening stop tied to porosity assessment", () => {
    expect(skill).toContain("Do not propose re-lightening the band alone when porosity and fibre integrity have not been assessed.");
    expect(skill).toContain("Missing or uncertain porosity evidence requires professional assessment and a BLOCKED chemical-service state.");
  });

  it("isolates the new material from formula and existing toner runtime", () => {
    expect(skill).toContain("not part of the chemical brain, formula engine, formula math, toner calculation");
    expect(skill).toContain("Do not modify or supersede any existing AWR");
    expect(skill).toContain("Do not change `src/domain/toner.ts`, its tests, V2, or any formula-engine code.");
    expect(skill).toContain("Do not store these values in application state, API contracts, catalog technical fields, or executable rule objects.");
  });

  it("preserves the closed catalog and all execution gates", () => {
    expect(skill).toContain("Elgon Moda & Styling");
    expect(skill).toContain("10 / 20 / 30 / 40 Vol");
    expect(skill).toContain("BLEACH_GREEN_STRONG");
    expect(skill).toContain("BLEACH_PURPLE_ANTI_YELLOW");
    expect(skill).toContain("BLEACH_GREEN_CLAY");
    expect(skill).toContain("`approved_for_formula_execution = false`");
    expect(skill).toContain("Export and print remain disabled.");
  });

  it("appends AWR-156 without removing the prior Root Melt rule", () => {
    expect(rules).toContain("## AWR-155 - Root Melt");
    expect(rules).toContain("## AWR-156 - تصحيح الباند والسيبيج ووزن التونر");
    expect(rules.slice(rules.indexOf("## AWR-156"))).toContain("ADOPTED_WORKING_RULE — PENDING ELGON CONFIRMATION");
    expect(rules.slice(rules.indexOf("## AWR-156"))).toContain("approved_for_formula_execution = false");
  });

  it("routes this topic to Skill 38 as an educational-only overlay", () => {
    expect(router).toContain("| 38 | band-toner-education | .agents/skills/band-toner-education/SKILL.md");
    expect(router).toContain("Never route skill 38 values into formula math, the existing toner preview");
  });
});
