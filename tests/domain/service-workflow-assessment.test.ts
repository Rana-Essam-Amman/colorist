import { describe, expect, it } from "vitest";
import { SERVICE_TYPES, type ServiceType } from "../../src/domain/diagnosis/client-diagnosis.js";
import { getServiceWorkflowTemplate } from "../../src/domain/workflow/service-workflow.js";
import { assessServiceWorkflowAlignment } from "../../src/domain/workflow/service-workflow-assessment.js";

describe("service workflow and application-plan alignment", () => {
  it.each(SERVICE_TYPES)("accepts complete declared zones for %s", (service) => {
    const template = getServiceWorkflowTemplate(service);
    expect(template).not.toBeNull();
    const result = assessServiceWorkflowAlignment(service, {
      service,
      declaredZones: template?.requiredApplicationZones ?? []
    });
    expect(result.status).toBe("aligned_for_professional_review");
    expect(result.issues).toEqual([]);
    expect(result.executionAllowed).toBe(false);
    expect(result.formulaGenerationAllowed).toBe(false);
  });

  it("blocks when diagnosis service is missing", () => {
    const result = assessServiceWorkflowAlignment(null, { service: "fullColor", declaredZones: ["roots"] });
    expect(result.status).toBe("blocked");
    expect(result.issues[0]?.code).toBe("diagnosis_service_missing");
  });

  it("blocks unknown runtime service values without guessing", () => {
    const result = assessServiceWorkflowAlignment("unknown-service" as ServiceType, {
      service: "unknown-service",
      declaredZones: ["roots"]
    });
    expect(result.status).toBe("blocked");
    expect(result.issues[0]?.code).toBe("unsupported_diagnosis_service");
  });

  it("blocks a plan whose service differs from the diagnosis", () => {
    const result = assessServiceWorkflowAlignment("rootRetouch", {
      service: "fullColor",
      declaredZones: ["roots"]
    });
    expect(result.issues.map((issue) => issue.code)).toContain("plan_service_mismatch");
  });

  it("identifies every missing required zone", () => {
    const result = assessServiceWorkflowAlignment("fullColor", {
      service: "fullColor",
      declaredZones: ["roots"]
    });
    expect(result.issues.filter((issue) => issue.code === "required_zone_missing").map((issue) => issue.message))
      .toHaveLength(2);
  });

  it("never authorizes formula generation or staff execution", () => {
    for (const service of SERVICE_TYPES) {
      const result = assessServiceWorkflowAlignment(service, {
        service,
        declaredZones: getServiceWorkflowTemplate(service)?.requiredApplicationZones ?? []
      });
      expect(result.formulaGenerationAllowed).toBe(false);
      expect(result.executionAllowed).toBe(false);
    }
  });
});
