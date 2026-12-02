import { describe, expect, it } from "vitest";
import { SERVICE_TYPES } from "../../src/domain/diagnosis/client-diagnosis.js";
import {
  getServiceWorkflowTemplate,
  SERVICE_WORKFLOW_TEMPLATES
} from "../../src/domain/workflow/service-workflow.js";

describe("service workflow templates", () => {
  it("defines exactly one workflow template for every supported diagnosis service", () => {
    expect(SERVICE_WORKFLOW_TEMPLATES).toHaveLength(SERVICE_TYPES.length);
    expect(SERVICE_WORKFLOW_TEMPLATES.map((item) => item.service).sort()).toEqual([...SERVICE_TYPES].sort());
  });

  it.each(SERVICE_TYPES)("provides a non-empty, fail-closed workflow for %s", (service) => {
    const workflow = getServiceWorkflowTemplate(service);
    expect(workflow).not.toBeNull();
    expect(workflow?.requiredApplicationZones.length).toBeGreaterThan(0);
    expect(workflow?.coreStages).toEqual([
      "consultation", "sectioning", "color_application",
      "processing_check", "removal", "aftercare"
    ]);
    expect(workflow?.unresolvedDecisions.length).toBeGreaterThan(0);
    expect(workflow?.formulaGenerationAllowed).toBe(false);
    expect(workflow?.executionAllowed).toBe(false);
  });

  it("does not guess a workflow for an unknown service", () => {
    expect(getServiceWorkflowTemplate("fantasyService")).toBeNull();
  });

  it("keeps lightening and toning stages explicitly conditional", () => {
    for (const service of [
      "highlightsOnly", "babylights", "balayage", "ombre", "foilyage",
      "lightening", "bleachAndColor"
    ] as const) {
      expect(getServiceWorkflowTemplate(service)?.conditionalStages).toEqual(["pre_lightening", "rinse", "toning"]);
    }
    expect(getServiceWorkflowTemplate("rootRetouch")?.conditionalStages).toEqual([]);
  });

  it("contains no formula values, ratios, oxidant strengths or processing durations", () => {
    for (const workflow of SERVICE_WORKFLOW_TEMPLATES) {
      expect("mixes" in workflow).toBe(false);
      expect("durationMinutes" in workflow).toBe(false);
      expect(workflow.executionAllowed).toBe(false);
    }
  });
});
