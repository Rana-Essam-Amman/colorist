import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import ServiceCaseDetail from "../../src/app/ServiceCaseDetail.js";
import type { StoredServiceCase } from "../../src/lib/api/client.js";

const record: StoredServiceCase = {
  id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  tenantId: "11111111-1111-4111-8111-111111111111",
  clientRef: "client-ref-000001",
  serviceKey: "fullColor",
  schemaVersion: 1,
  caseVersion: 1,
  createdAt: "2026-11-29T12:00:00.000Z",
  diagnosis: {
    service: "fullColor",
    currentSwatchId: "5/0",
    targetSwatchId: "6/0",
    length: "medium",
    density: "medium",
    notes: "PRIVATE_DIAGNOSIS_NOTE",
    zones: {
      roots: {
        naturalLevel: 5,
        artificialLevel: null,
        greyPercent: 20,
        porosity: "medium",
        condition: "healthy",
        shadeCode: "5/0"
      }
    },
    chemicalHistory: { details: "PRIVATE_HISTORY_NOTE" }
  },
  plannedSnapshot: {
    planId: "plan-000001",
    planVersion: "plan-v1",
    diagnosisId: "diagnosis-session-0001",
    sourceRuleIds: ["rule-000001"],
    zones: ["roots"],
    summary: "PRIVATE_PLAN_NOTE"
  },
  actualWork: {
    recordedAt: "2026-11-29T12:30:00.000Z",
    recordedBy: "staff-ref-000001",
    deviationsFromPlan: ["PRIVATE_DEVIATION_NOTE"],
    zones: [{
      zone: "roots",
      products: [{ productCode: "ELGON-5/0", amountGrams: 30, purpose: "actual recorded use" }],
      developerLabel: "20 vol",
      processingMinutes: 30,
      applicationOrder: 1,
      notes: "PRIVATE_ACTUAL_NOTE"
    }]
  },
  observedResult: {
    observedAt: "2026-11-29T13:00:00.000Z",
    professionalAssessment: "metTarget",
    clientSatisfaction: "satisfied",
    zones: [{
      zone: "roots",
      observedLevel: 6,
      evenness: "even",
      conditionAfterService: "unchanged",
      observedShade: "PRIVATE_SHADE_NOTE",
      notes: "PRIVATE_OUTCOME_NOTE"
    }]
  },
  consents: [{
    scope: "salon_record",
    decision: "granted",
    policyVersion: "policy-v1",
    decidedAt: "2026-11-29T12:00:00.000Z"
  }]
};

describe("service case detail view", () => {
  it("renders structured facts and consent provenance without rendering free-text fields", () => {
    const html = renderToStaticMarkup(createElement(ServiceCaseDetail, {
      record,
      onClose: vi.fn()
    }));
    expect(html).toContain("ELGON-5/0");
    expect(html).toContain("30");
    expect(html).toContain("20 vol");
    expect(html).toContain("rule-000001");
    expect(html).toContain("policy-v1");
    for (const privateText of [
      "PRIVATE_DIAGNOSIS_NOTE",
      "PRIVATE_HISTORY_NOTE",
      "PRIVATE_PLAN_NOTE",
      "PRIVATE_DEVIATION_NOTE",
      "PRIVATE_ACTUAL_NOTE",
      "PRIVATE_SHADE_NOTE",
      "PRIVATE_OUTCOME_NOTE"
    ]) {
      expect(html).not.toContain(privateText);
    }
  });
});
