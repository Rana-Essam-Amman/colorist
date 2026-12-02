import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import ConsultationView, { createEmptyDiagnosis } from "../../src/app/ConsultationView.js";
import ServiceOutcomeView from "../../src/app/ServiceOutcomeView.js";
import type { ClientDiagnosis } from "../../src/domain/diagnosis/client-diagnosis.js";

const serviceViewProps = {
  api: { createServiceCase: async () => { throw new Error("unexpected submission in SSR test"); } },
  tenant: { tenantId: "11111111-1111-4111-8111-111111111111", tenantName: "Test Salon", role: "owner" as const },
  clientRef: "client-ref-000001",
  submissionEnabled: false,
  onSubmissionLockChange: () => undefined
};

const readyDiagnosis: ClientDiagnosis = {
  schemaVersion: 2,
  service: "fullColor",
  currentSwatchId: "5/0",
  targetSwatchId: "6/0",
  length: "medium",
  density: "medium",
  zones: {
    roots: { naturalLevel: 5, artificialLevel: null, shadeCode: null, greyPercent: 0, porosity: "medium", condition: "healthy", pigmentObservation: { dominantFamily: "orange", intensity: "moderate" }, resistantOrCoarse: false },
    midLengths: { naturalLevel: 5, artificialLevel: null, shadeCode: null, greyPercent: 0, porosity: "medium", condition: "healthy", pigmentObservation: { dominantFamily: "orange", intensity: "moderate" }, resistantOrCoarse: false },
    ends: { naturalLevel: 5, artificialLevel: null, shadeCode: null, greyPercent: 0, porosity: "medium", condition: "healthy", pigmentObservation: { dominantFamily: "orange", intensity: "moderate" }, resistantOrCoarse: false }
  },
  chemicalHistory: { entries: [], completeness: "complete" },
  strandTest: "passed",
  allergyAlertTest: { status: "noReaction", performedAt: "2026-06-02", observationCompletedAt: "2026-06-04", testedProductRef: "fixture product reference", instructionSourceRef: "fixture product-market instruction reference", instructionsFollowed: true },
  scalpAssessment: "normal",
  assessmentLighting: "standardized",
  notes: ""
};

describe("shared consultation-to-service workflow", () => {
  it("creates independent empty diagnosis drafts", () => {
    const first = createEmptyDiagnosis();
    const second = createEmptyDiagnosis();

    expect(first.service).toBeNull();
    expect(first.zones.roots).not.toBe(second.zones.roots);
    expect(first.chemicalHistory.entries).not.toBe(second.chemicalHistory.entries);
  });

  it("renders the same diagnosis reference and service in outcome capture", () => {
    const html = renderToStaticMarkup(createElement(ServiceOutcomeView, {
      diagnosis: readyDiagnosis,
      diagnosisId: "diagnosis-session-0001",
      ...serviceViewProps
    }));

    expect(html).toContain("diagnosis-session-0001");
    expect(html).toContain("صبغة كاملة");
    expect(html).toContain("مكتمل للمراجعة المهنية");
  });

  it("does not present an incomplete diagnosis as ready for outcome capture", () => {
    const html = renderToStaticMarkup(createElement(ServiceOutcomeView, {
      diagnosis: createEmptyDiagnosis(),
      diagnosisId: "diagnosis-session-0002",
      ...serviceViewProps
    }));

    expect(html).toContain("غير مكتمل");
    expect(html).toContain("لم تُحدد في التشخيص");
  });

  it("keeps the consultation form controlled by the workspace diagnosis", () => {
    const html = renderToStaticMarkup(createElement(ConsultationView, {
      diagnosis: readyDiagnosis,
      onDiagnosisChange: () => undefined,
      onReset: () => undefined,
      tenantId: "11111111-1111-4111-8111-111111111111",
      preview: async () => { throw new Error("unexpected preview in SSR test"); }
    }));

    expect(html).toContain("كم لون موجود بشعر الزبونة؟");
    expect(html).toContain("الصبغة الأساسية الظاهرة");
    expect(html).toContain("المقابل النظري");
    expect(html).toContain("اللون المستهدف");
    expect(html).toContain("اختبار تنبيه الحساسية");
    expect(html).toContain("اختبار الخصلة");
    expect(html).toContain("لا يضمن عدم حدوث تفاعل لاحق");
    expect(html).toContain("مكتمل للمراجعة المهنية");
    expect(html).toContain("إرسال التشخيص للتقييم");
    expect(html).toContain("تقييم الخادم");
  });
});
