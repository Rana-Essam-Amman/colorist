import { describe, expect, it } from "vitest";
import {
  assessApplicationPlan,
  buildApplicationMap,
  type ApplicationPlan
} from "../../src/domain/application/application-plan.js";

const validPlan = (): ApplicationPlan => ({
  schemaVersion: 1,
  diagnosisId: "diagnosis-001",
  service: "colorWithHighlights",
  declaredZones: ["roots", "midLengths", "selectedSections"],
  sections: [
    { id: "S1", order: 1, headRegion: "frontHairline", zone: "roots", technique: "global", placement: "none", density: "none", geometry: { x: 100, y: 50, width: 250, height: 100 }, formulaSlotId: "ROOTS", notes: "" },
    { id: "S2", order: 2, headRegion: "crown", zone: "midLengths", technique: "weave", placement: "foil", density: "medium", geometry: { x: 300, y: 200, width: 300, height: 200 }, formulaSlotId: "LIGHTS", notes: "" },
    { id: "S3", order: 3, headRegion: "back", zone: "selectedSections", technique: "microWeave", placement: "foil", density: "low", geometry: { x: 200, y: 500, width: 400, height: 250 }, formulaSlotId: "LIGHTS", notes: "" }
  ],
  steps: [
    { order: 1, kind: "consultation", zone: null, sectionIds: [], formulaSlotId: null, instruction: "Confirm signed consultation and diagnosis." },
    { order: 2, kind: "sectioning", zone: null, sectionIds: ["S1", "S2", "S3"], formulaSlotId: null, instruction: "Create the sections exactly as drawn." },
    { order: 3, kind: "application", zone: "roots", sectionIds: ["S1"], formulaSlotId: "ROOTS", instruction: "Apply only the separately approved root protocol." },
    { order: 4, kind: "application", zone: "midLengths", sectionIds: ["S2"], formulaSlotId: "LIGHTS", instruction: "Apply only the separately approved mid-length protocol." },
    { order: 5, kind: "application", zone: "selectedSections", sectionIds: ["S3"], formulaSlotId: "LIGHTS", instruction: "Apply only the separately approved selected-section protocol." },
    { order: 6, kind: "professionalCheck", zone: null, sectionIds: [], formulaSlotId: null, instruction: "Perform the professional visual and strand assessment." }
  ],
  review: { status: "draft", reviewerId: null, reviewedAt: null, sourceRuleIds: [] }
});

describe("application plan contract", () => {
  it("accepts a complete draft as ready for professional review only", () => {
    const result = assessApplicationPlan(validPlan());
    expect(result.status).toBe("draft_ready_for_professional_review");
    expect(result.executionAllowed).toBe(false);
    expect(result.issues).toHaveLength(0);
  });

  it("rejects missing zone application coverage", () => {
    const plan = validPlan();
    plan.steps = plan.steps.filter((step) => step.zone !== "midLengths");
    const result = assessApplicationPlan(plan);
    expect(result.issues.some((issue) => issue.code === "zone_without_application_step")).toBe(true);
  });

  it("rejects geometry outside the normalized canvas", () => {
    const plan = validPlan();
    plan.sections[0]!.geometry.x = 900;
    const result = assessApplicationPlan(plan);
    expect(result.issues.some((issue) => issue.code === "invalid_geometry")).toBe(true);
  });

  it("rejects inconsistent foil isolation and density", () => {
    const plan = validPlan();
    plan.sections[1]!.density = "none";
    const result = assessApplicationPlan(plan);
    expect(result.issues.some((issue) => issue.code === "invalid_foil_configuration")).toBe(true);
  });

  it("rejects steps that reference unknown sections or mismatched zones", () => {
    const plan = validPlan();
    plan.steps[2]!.sectionIds = ["missing"];
    const result = assessApplicationPlan(plan);
    expect(result.issues.some((issue) => issue.code === "step_section_unknown")).toBe(true);
  });

  it("returns a stable map order without changing authored coordinates", () => {
    const plan = validPlan();
    plan.sections.reverse();
    const map = buildApplicationMap(plan);
    expect(map.map((section) => section.id)).toEqual(["S1", "S2", "S3"]);
    expect(map[0]?.geometry).toEqual({ x: 100, y: 50, width: 250, height: 100 });
  });

  it("requires reviewer and source provenance when a plan is marked reviewed", () => {
    const plan = validPlan();
    plan.review.status = "professionallyReviewed";
    const result = assessApplicationPlan(plan);
    expect(result.issues.map((issue) => issue.code)).toEqual(expect.arrayContaining([
      "review_metadata_incomplete", "source_rules_missing"
    ]));
  });
});
