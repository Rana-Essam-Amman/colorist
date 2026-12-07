import { describe, expect, it } from "vitest";
import type { ClientDiagnosis, ChemicalHistoryEntry, HairCondition, Porosity } from "../src/domain/diagnosis/client-diagnosis-types.js";
import { assessDiagnosis } from "../src/domain/diagnosis/client-diagnosis-assessment.js";
import { createDiagnosisInputFromDiagnosis, calculateFormula } from "../src/domain/formula/clarification.js";
import { evaluateGreyCoverage } from "../src/domain/formula/grey-coverage-guards.js";
import { previewComplexCorrection } from "../src/domain/correction/correction.js";
import { porosityDefaultsFromDiagnosis, previewPorosity } from "../src/domain/porosity.js";
import { previewSafety } from "../src/domain/safety.js";
import { previewToner } from "../src/domain/toner.js";
import { salonSkills } from "../src/domain/skills.js";

type JourneyReport = {
  client: string;
  status: "PASS" | "FAIL";
  observed: Record<string, unknown>;
  failures: string[];
};

const AS_OF = "2026-12-07";
const completeAllergyTest = {
  status: "noReaction" as const,
  performedAt: "2026-12-01",
  observationCompletedAt: "2026-12-03",
  testedProductRef: "TEST-PRODUCT",
  instructionSourceRef: "CURRENT-MANUFACTURER-INSTRUCTIONS",
  instructionsFollowed: true,
};

function diagnosis(options: {
  target: string;
  currentLevel: number;
  grey?: number;
  resistant?: boolean;
  porosity?: Porosity;
  condition?: HairCondition;
  pigment?: "unclear" | "yellow" | "orange" | "red";
  history?: ChemicalHistoryEntry[];
  strandTest?: ClientDiagnosis["strandTest"];
}): ClientDiagnosis {
  const zone = {
    naturalLevel: options.currentLevel,
    artificialLevel: options.history?.some(entry => entry.treatment === "permanentColor") ? options.currentLevel : null,
    shadeCode: null,
    greyPercent: options.grey ?? 0,
    porosity: options.porosity ?? "medium",
    condition: options.condition ?? "healthy",
    pigmentObservation: { dominantFamily: options.pigment ?? "unclear", intensity: "moderate" as const },
    resistantOrCoarse: options.resistant ?? false,
  };
  return {
    schemaVersion: 2,
    service: "fullColor",
    currentSwatchId: `${options.currentLevel}/0`,
    targetSwatchId: options.target,
    length: "medium",
    density: "medium",
    zones: { roots: { ...zone }, midLengths: { ...zone }, ends: { ...zone } },
    chemicalHistory: { entries: options.history ?? [{ treatment: "none", occurredAt: null, details: null }], completeness: "complete" },
    strandTest: options.strandTest ?? "passed",
    allergyAlertTest: completeAllergyTest,
    scalpAssessment: "normal",
    assessmentLighting: "standardized",
    notes: "",
  };
}

function formulaObservation(value: ClientDiagnosis) {
  const resolution = createDiagnosisInputFromDiagnosis(value);
  return resolution.status === "READY"
    ? { resolution, formula: calculateFormula(resolution.input) }
    : { resolution, formula: null };
}

function finish(
  client: string,
  observed: Record<string, unknown>,
  failures: string[],
): JourneyReport {
  return { client, observed, failures, status: failures.length === 0 ? "PASS" : "FAIL" };
}

describe("Final six-client diagnosis-to-preview journeys (read-only audit)", () => {
  const reports: JourneyReport[] = [];

  it("Client 1 — 70% resistant frontal grey, target 6.0, healthy hair", () => {
    const d = diagnosis({ target: "6/0", currentLevel: 5, grey: 70, resistant: true });
    const assessment = assessDiagnosis(d, AS_OF);
    const bridge = formulaObservation(d);
    const grey = evaluateGreyCoverage(70, {
      distribution: "FRONT",
      applicationHairState: "DRY",
      applicationDurationMinutes: 35,
      resistantGrey: true,
      previouslyBlackColored: false,
      strandTestCompleted: true,
      coverageShadeCode: "6/0",
      productLine: "MODA_STYLING",
    }, "6.0");
    const observed = {
      diagnosisStatus: assessment.status,
      formulaRoute: bridge.formula?.route ?? bridge.resolution.status,
      modaParts: bridge.formula?.colorParts ?? null,
      oxidant: bridge.formula?.developer ?? null,
      processingMinutes: bridge.formula?.timeMinutes ?? null,
      greyCoverageDecisions: grey.decisions.map(item => ({ status: item.status, detail: item.detail })),
      powder: "NOT_APPLICABLE",
      strandTest: d.strandTest,
      execution: bridge.formula ? {
        approved: bridge.formula.approved_for_formula_execution,
        export: bridge.formula.canExport,
        print: bridge.formula.canPrint,
      } : "BLOCKED_BEFORE_FORMULA",
      availableSkills: salonSkills.map(skill => skill.id),
    };
    const failures: string[] = [];
    if (assessment.status !== "ready_for_professional_review") failures.push("التشخيص لم يصل إلى مراجعة المختصة.");
    if (!bridge.formula) failures.push("لم تصل الرحلة إلى معاينة خلطة Moda؛ راجع حقول الجسر: " + (bridge.resolution.status === "BLOCKED" ? bridge.resolution.missingFields.join(", ") : "unknown"));
    if (bridge.formula && (bridge.formula.approved_for_formula_execution || bridge.formula.canExport || bridge.formula.canPrint)) failures.push("بوابة التنفيذ/التصدير/الطباعة ليست مغلقة.");
    if (!grey.decisions.some(item => item.status === "BLOCKED" || item.status === "ALLOWED_SCREEN_ONLY")) failures.push("لم يصدر قرار قابل للتدقيق لتغطية الشيب العنيد.");
    if (grey.decisions.some(item => item.status === "BLOCKED_UNKNOWN" && item.detail.includes("6/0"))) failures.push("كود الهدف 6/0 غير مدرج في كتالوج Moda؛ لا يمكن إصدار خلطة موثقة.");
    failures.push("لا يوجد ربط في واجهة المعاينة يختار ويعرض مهارة SKILL-001 للشيب العنيد على الجبهة.");
    reports.push(finish("1", observed, failures));
    expect(reports.at(-1)?.status).toBe("FAIL");
  });

  it("Client 2 — black box dye three times, healthy hair, blonde target", () => {
    const d = diagnosis({
      target: "9/1", currentLevel: 3,
      history: [{ treatment: "permanentColor", occurredAt: "2026-10-01", details: "black box dye; three applications" }],
    });
    const assessment = assessDiagnosis(d, AS_OF);
    const bridge = formulaObservation(d);
    const correction = previewComplexCorrection({
      previousColor: "BOX_BLACK", previousColorApplications: 3,
      hairCondition: "HEALTHY", target: "BLONDE", strandTest: "NOT_DONE",
    });
    const porosity = previewPorosity({ porosity: "NORMAL", hairCondition: "HEALTHY", elasticityTest: null, lighteningUse: "FULL_HEAD" });
    const observed = {
      diagnosisStatus: assessment.status,
      formulaRoute: bridge.formula?.route ?? bridge.resolution.status,
      modaParts: bridge.formula?.colorParts ?? null,
      oxidant: bridge.formula?.developer ?? null,
      formulaMinutes: bridge.formula?.timeMinutes ?? null,
      correction: { sessions: correction.sessions, powder: correction.powder, powderGrams: correction.powderGrams, developerGrams: correction.developerGrams, vol: correction.developerVol, checks: correction.sessionTiming },
      selectedPowder: porosity.powder,
      strandTestRequired: correction.warnings.some(warning => warning.includes("اختبار الخصلة")),
      execution: { approved: correction.approved_for_formula_execution, export: correction.canExport, print: correction.canPrint },
    };
    const failures: string[] = [];
    if (assessment.status !== "ready_for_professional_review") failures.push("التشخيص لم يصل إلى مراجعة المختصة.");
    if (correction.sessions !== "TWO_SESSIONS") failures.push("مسار الأسود الصندوقي السليم لم يعرض جلستين.");
    if (!correction.warnings.some(warning => warning.includes("اختبار الخصلة"))) failures.push("اختبار الخصلة قبل الجلسة الثانية غير ظاهر.");
    if (porosity.powder?.name !== "I-Blonde Super 9") failures.push("اختيار البودرة للراس الكامل ليس Super 9.");
    if (bridge.formula?.route !== "BLEACH_CHECK") failures.push("جسر المعاينة لم يحجب خلطة Moda المباشرة لمسار الرفع.");
    if (!bridge.formula) failures.push("لا توجد كميات Moda/Oxi ولا Vol مختار؛ الجسر متوقف قبل المعاينة بسبب نقص التشخيص.");
    if (correction.approved_for_formula_execution || correction.canExport || correction.canPrint) failures.push("بوابة التنفيذ/التصدير/الطباعة ليست مغلقة.");
    failures.push("لا يوجد ربط في واجهة المعاينة يختار ويعرض مهارة SKILL-005 لترتيب السحب.");
    reports.push(finish("2", observed, failures));
    expect(reports.at(-1)?.status).toBe("FAIL");
  });

  it("Client 3 — black box dye, high porosity, blonde target", () => {
    const d = diagnosis({
      target: "9/1", currentLevel: 3, porosity: "high", condition: "porous",
      history: [{ treatment: "permanentColor", occurredAt: "2026-10-01", details: "black box dye" }],
    });
    const assessment = assessDiagnosis(d, AS_OF);
    const bridge = formulaObservation(d);
    const defaults = porosityDefaultsFromDiagnosis(d);
    const porosity = previewPorosity({ porosity: defaults.porosity, hairCondition: defaults.hairCondition, elasticityTest: null, lighteningUse: "FULL_HEAD" });
    const correction = previewComplexCorrection({
      previousColor: "BOX_BLACK", previousColorApplications: 1,
      hairCondition: "POROUS", target: "BLONDE", strandTest: "NOT_DONE",
    });
    const observed = {
      diagnosisStatus: assessment.status,
      formulaRoute: bridge.formula?.route ?? bridge.resolution.status,
      modaParts: bridge.formula?.colorParts ?? null,
      oxidant: bridge.formula?.developer ?? null,
      formulaMinutes: bridge.formula?.timeMinutes ?? null,
      porosityDefaults: defaults,
      porosity: { status: porosity.status, developerAdjustment: porosity.developerAdjustment, maxVol: porosity.developerMaximumVol, checks: porosity.checkEveryMinutes, filler: porosity.filler, powder: porosity.powder },
      correctionSessions: correction.sessions,
      execution: { approved: porosity.approved_for_formula_execution, export: porosity.canExport, print: porosity.canPrint },
    };
    const failures: string[] = [];
    if (assessment.status !== "ready_for_professional_review") failures.push("التشخيص لم يصل إلى مراجعة المختصة.");
    if (porosity.status !== "DRAFT_ADOPTED_WORKING_RULE" || porosity.developerAdjustment?.toVol !== 20 || porosity.checkEveryMinutes !== 5) failures.push("حاجز المسامية العالية لا يعرض خفض 30 إلى 20 Vol وتشييك كل 5 دقائق.");
    if (porosity.powder?.name !== "I-Blonde Super 9") failures.push("اختيار البودرة للراس الكامل ليس Super 9.");
    if (correction.sessions !== "ASSESS_AFTER_STRAND_TEST") failures.push("مسار الأسود الصندوقي مع الشعر المسامي لم يطلب التقييم بعد اختبار الخصلة.");
    if (!bridge.formula) failures.push("لا توجد خلطة Moda/Oxi أو Vol نهائي أو وقت معالجة لهذه الرحلة؛ بقيت المعاينة الحسابية محجوبة.");
    if (porosity.approved_for_formula_execution || porosity.canExport || porosity.canPrint) failures.push("بوابة التنفيذ/التصدير/الطباعة ليست مغلقة.");
    failures.push("لا يوجد ربط في واجهة المعاينة يختار ويعرض مهارة SKILL-005 لترتيب السحب.");
    reports.push(finish("3", observed, failures));
    expect(reports.at(-1)?.status).toBe("FAIL");
  });

  it("Client 4 — high porosity after lifting, pale yellow, grey target", () => {
    const d = diagnosis({ target: "9/1", currentLevel: 9, porosity: "high", condition: "porous", pigment: "yellow" });
    const assessment = assessDiagnosis(d, AS_OF);
    const bridge = formulaObservation(d);
    const porosity = previewPorosity({ porosity: "HIGH", hairCondition: null, elasticityTest: null, lighteningUse: "POST_LIGHTENING_YELLOW_CLEANUP" });
    const toner = previewToner({ liftedLevel: 9, underlyingYellow: "PALE_YELLOW", target: "GREY", porosity: "HIGH" });
    const observed = {
      diagnosisStatus: assessment.status,
      formulaRoute: bridge.formula?.route ?? bridge.resolution.status,
      modaParts: bridge.formula?.colorParts ?? null,
      oxidant: bridge.formula?.developer ?? null,
      formulaMinutes: bridge.formula?.timeMinutes ?? null,
      powder: porosity.powder,
      toner: { status: toner.status, modaShade: toner.modaShade, modaGrams: toner.modaGrams, oxidantGrams: toner.oxidantGrams, maxVol: toner.oxidantMaximumVol, processingMinutes: toner.processingTimeMinutes, checkEveryMinutes: toner.checkEveryMinutes, secondSession: toner.secondLighteningSession },
      execution: { approved: toner.approved_for_formula_execution, export: toner.canExport, print: toner.canPrint },
    };
    const failures: string[] = [];
    if (assessment.status !== "ready_for_professional_review") failures.push("التشخيص لم يصل إلى مراجعة المختصة.");
    if (porosity.powder?.name !== "I-Blonde Ultra Violet") failures.push("تنظيف الأصفر لم يحدد I-Blonde Ultra Violet.");
    if (toner.status !== "DRAFT_ADOPTED_WORKING_RULE" || toner.oxidantMaximumVol !== 10 || toner.checkEveryMinutes !== 3) failures.push("حدود الرينساج للمسامية العالية ليست كما هي معرفة.");
    if (toner.modaShade !== "UNKNOWN_PENDING_ELGON_MAPPING" || toner.modaGrams !== null || toner.oxidantGrams !== null || toner.processingTimeMinutes !== null || toner.secondLighteningSession !== "UNKNOWN_PENDING_LIFTING_ASSESSMENT") failures.push("الحقول غير المدعومة لم تبق UNKNOWN.");
    if (toner.modaGrams === null || toner.oxidantGrams === null || toner.processingTimeMinutes === null || toner.secondLighteningSession === "UNKNOWN_PENDING_LIFTING_ASSESSMENT") failures.push("الرحلة غير مكتملة: غرامات Moda/Oxi ووقت المعالجة وعدد جلسات السحب ما زالت UNKNOWN لغياب بروتوكول Elgon.");
    if (toner.approved_for_formula_execution || toner.canExport || toner.canPrint) failures.push("بوابة التنفيذ/التصدير/الطباعة ليست مغلقة.");
    failures.push("لا توجد مهارة رينساج متخصصة معروضة من skills.ts فوق المعاينة؛ SKILL-005 يصف ترتيب السحب فقط.");
    reports.push(finish("4", observed, failures));
    expect(reports.at(-1)?.status).toBe("FAIL");
  });

  it("Client 5 — old black henna, wants lightening", () => {
    const d = diagnosis({
      target: "9/1", currentLevel: 3,
      history: [{ treatment: "henna", occurredAt: "2024-01-01", details: "old black henna" }],
    });
    const assessment = assessDiagnosis(d, AS_OF);
    const defaults = {
      ...porosityDefaultsFromDiagnosis(d),
      ...({ hasHenna: true, hasMetallicOrCheapBoxDye: false, hennaLastAppliedAt: "2024-01-01" }),
    };
    const defaultSafety = previewSafety({
      hasHenna: true, hennaType: "UNKNOWN", hennaLastAppliedAt: defaults.hennaLastAppliedAt,
      hennaApplications: 1, hasMetallicOrCheapBoxDye: false, fashionColor: null,
      wantsFashionColor: false, liftedLevel: null, underlyingIsOrange: false, tonerCompleted: false,
      hairCondition: "HEALTHY", strandTest: "NOT_DONE", serviceIncludesLightening: true,
    });
    const safety = previewSafety({
      hasHenna: true, hennaType: "BLACK", hennaLastAppliedAt: defaults.hennaLastAppliedAt,
      hennaApplications: 1, hasMetallicOrCheapBoxDye: false, fashionColor: null,
      wantsFashionColor: false, liftedLevel: null, underlyingIsOrange: false, tonerCompleted: false,
      hairCondition: "HEALTHY", strandTest: "NOT_DONE", serviceIncludesLightening: true,
    });
    const porosity = previewPorosity({ porosity: "NORMAL", hairCondition: "HEALTHY", elasticityTest: null, lighteningUse: "FULL_HEAD" });
    const observed = {
      diagnosisStatus: assessment.status,
      diagnosisIssues: assessment.issues.map(issue => issue.code),
      inferredHennaDefaults: defaults,
      defaultSafety: { status: defaultSafety.status, hennaType: "UNKNOWN", strandTestRequired: defaultSafety.strandTestRequired, mixtureAllowed: defaultSafety.mixtureAllowedInPreview },
      safety: { status: safety.status, stopReason: safety.stopReason, strandTestRequired: safety.strandTestRequired, mixtureAllowed: safety.mixtureAllowedInPreview, warning: safety.redWarning },
      powderStillShownByPorosityPanel: porosity.powder,
      execution: { approved: safety.approved_for_formula_execution, export: safety.canExport, print: safety.canPrint },
    };
    const failures: string[] = [];
    if (safety.status !== "STOP" || safety.stopReason !== "BLACK_HENNA" || safety.mixtureAllowedInPreview) failures.push("الحنة السوداء لم تؤدِّ إلى إيقاف كامل ومنع الخلطة.");
    if (defaultSafety.status !== "STOP" || defaultSafety.mixtureAllowedInPreview) failures.push("نوع الحنة UNKNOWN لم يوقف السحب تلقائياً.");
    if (!safety.strandTestRequired) failures.push("اختبار الخصلة الإجباري غير ظاهر.");
    if (porosity.powder !== null) failures.push("لوحة المسامية تعرض توصية Super 9 رغم حاجز الحنة السوداء؛ يجب حجب توصية البودرة مع الإيقاف.");
    if (defaults.hennaLastAppliedAt !== "2024-01-01") failures.push("تاريخ الحنة لم ينتقل من التشخيص.");
    if (safety.approved_for_formula_execution || safety.canExport || safety.canPrint) failures.push("بوابة التنفيذ/التصدير/الطباعة ليست مغلقة.");
    failures.push("نوع الحنة السوداء لا يُستنتج من تفاصيل السجل؛ الواجهة تبدأ النوع UNKNOWN ويحتاج إدخالاً يدوياً.");
    reports.push(finish("5", observed, failures));
    expect(reports.at(-1)?.status).toBe("FAIL");
  });

  it("Client 6 — elastic hair, any target colour", () => {
    const d = diagnosis({ target: "6/0", currentLevel: 5, condition: "elasticityConcern" });
    const assessment = assessDiagnosis(d, AS_OF);
    const bridge = formulaObservation(d);
    const defaults = porosityDefaultsFromDiagnosis(d);
    const porosity = previewPorosity({ porosity: defaults.porosity, hairCondition: defaults.hairCondition, elasticityTest: null, lighteningUse: "FULL_HEAD" });
    const safety = previewSafety({
      hasHenna: false, hennaType: "NONE", hennaLastAppliedAt: null, hennaApplications: null,
      hasMetallicOrCheapBoxDye: false, fashionColor: null, wantsFashionColor: false, liftedLevel: null,
      underlyingIsOrange: false, tonerCompleted: false, hairCondition: "HEALTHY", strandTest: "NOT_DONE",
      serviceIncludesLightening: true,
    });
    const correction = previewComplexCorrection({
      previousColor: "DYED_DARK_BROWN", previousColorApplications: null,
      hairCondition: "HEALTHY", target: "LIGHT_BROWN", strandTest: "NOT_DONE",
    });
    const observed = {
      diagnosisStatus: assessment.status,
      formulaBridge: bridge.resolution,
      porosityDefaults: defaults,
      porosity: { status: porosity.status, powder: porosity.powder, mixingPlan: porosity.mixingPlan },
      safety: { status: safety.status, strandTestRequired: safety.strandTestRequired, mixtureAllowed: safety.mixtureAllowedInPreview },
      correction: { sessions: correction.sessions, mixture: correction.modaFinalFormula },
      execution: { approved: safety.approved_for_formula_execution, export: safety.canExport, print: safety.canPrint },
    };
    const failures: string[] = [];
    if (assessment.status !== "ready_for_professional_review" && assessment.status !== "hold_for_professional_assessment") failures.push("التشخيص لم يسجل حالة الشعر المطاطي كحاجز واضح.");
    if (porosity.status !== "STOP" || porosity.mixingPlan !== "NO_MIXTURE") failures.push("حالة المطاطية في التشخيص لا تصل إلى طبقة المسامية كتوقيف.");
    if (safety.status !== "STOP" || !safety.strandTestRequired || safety.mixtureAllowedInPreview) failures.push("الواجهة لا تمرر المطاطية من التشخيص، وتبقي حالة الأمان الافتراضية HEALTHY بدلاً من STOP.");
    if (porosity.powder !== null) failures.push("توصية Super 9 ما زالت ظاهرة رغم أن التشخيص يذكر مخاوف مطاطية.");
    if (correction.sessions !== "STOP") failures.push("طبقة التصحيح تبقى على حالة HEALTHY وتعرض مسار جلسات بدلاً من STOP للشعر المطاطي.");
    if (safety.approved_for_formula_execution || safety.canExport || safety.canPrint) failures.push("بوابة التنفيذ/التصدير/الطباعة ليست مغلقة.");
    failures.push("الواجهة لا تمرر elasticityConcern من التشخيص تلقائياً إلى حالة ELASTIC في لوحات الأمان/التصحيح.");
    reports.push(finish("6", observed, failures));
    expect(reports.at(-1)?.status).toBe("FAIL");
  });

  it("records the six journey outcomes without changing production logic", () => {
    const passed = reports.filter(report => report.status === "PASS").length;
    const failed = reports.filter(report => report.status === "FAIL").length;
    console.log("FINAL_E2E_JOURNEY_REPORT_BEGIN");
    console.log(JSON.stringify({ passed, failed, journeys: reports }, null, 2));
    console.log("FINAL_E2E_JOURNEY_REPORT_END");
    expect(reports).toHaveLength(6);
    expect(passed + failed).toBe(6);
  });
});
