import { useEffect, useState } from "react";
import {
  correctionDefaultsFromDiagnosis,
  previewComplexCorrection,
  type CorrectionCondition,
  type CorrectionTarget,
  type PreviousColor,
  type StrandTestStatus
} from "../domain/correction/correction.js";
import {
  porosityDefaultsFromDiagnosis,
  previewPorosity,
  type ElasticityTest,
  type LighteningUse,
  type PorosityHairCondition,
  type PorosityLevel
} from "../domain/porosity.js";
import type { ClientDiagnosis } from "../domain/diagnosis/client-diagnosis-types.js";
import { salonSkillsForDiagnosis } from "../domain/skills.js";
import {
  previewSafety,
  safetyDefaultsFromDiagnosis,
  type HennaType,
  type FashionColor,
  type FashionLiftLevel,
  type SafetyHairCondition
} from "../domain/safety.js";
import {
  previewToner,
  tonerDefaultsFromDiagnosis,
  type LiftedLevel,
  type UnderlyingYellow,
  type TonerTarget,
  type TonerPorosity
} from "../domain/toner.js";

function employeeStatusLabel(status: string): string {
  if (status === "STOP" || status === "BLOCKED") return "موقوف";
  if (status === "HOLD_TEMPORARY") return "موقوف مؤقتاً للمراجعة";
  if (status === "CLEAR_FOR_REVIEW") return "بحاجة إلى مراجعة مهنية";
  if (status === "ASSESSMENT_REQUIRED") return "بحاجة لاستكمال التقييم";
  if (status === "DRAFT_ADOPTED_INTERNAL_RULE") return "معاينة تعليمية فقط";
  if (status === "BLENDING_ADOPTED_INTERNAL_RULE") return "وصف تعليمي لدمج الشيب";
  if (status === "COVERAGE_REFERENCE_ONLY") return "مرجع تغطية فقط";
  return status;
}

function employeeWarnings(warnings: readonly string[]): string[] {
  return warnings.filter((warning) => warning !== "ADOPTED_INTERNAL_RULE");
}

export default function ComplexColorCorrectionPreview({ diagnosis }: { diagnosis?: ClientDiagnosis }) {
  const diagnosisDefaults = diagnosis
    ? porosityDefaultsFromDiagnosis(diagnosis)
    : { porosity: null, hairCondition: null };
  const [porosity, setPorosity] = useState<PorosityLevel | null>(diagnosisDefaults.porosity);
  const [porosityCondition, setPorosityCondition] = useState<PorosityHairCondition | null>(diagnosisDefaults.hairCondition);
  const [elasticityTest, setElasticityTest] = useState<ElasticityTest | null>(null);
  const [lighteningUse, setLighteningUse] = useState<LighteningUse>(
    diagnosis?.service === "tonerAfterLightening" ? "POST_LIGHTENING_YELLOW_CLEANUP"
      : diagnosis?.service === "balayage" ? "FREEHAND_BALAYAGE" : "FULL_HEAD"
  );
  const porosityResult = previewPorosity({ porosity, hairCondition: porosityCondition, elasticityTest, lighteningUse });
  const tonerDefaults = diagnosis ? tonerDefaultsFromDiagnosis(diagnosis) : {
    liftedLevel: null, underlyingYellow: null, target: null, porosity: "UNKNOWN" as TonerPorosity
  };
  const [liftedLevel, setLiftedLevel] = useState<LiftedLevel | null>(tonerDefaults.liftedLevel);
  const [underlyingYellow, setUnderlyingYellow] = useState<UnderlyingYellow | null>(tonerDefaults.underlyingYellow);
  const [tonerTarget, setTonerTarget] = useState<TonerTarget | null>(tonerDefaults.target);
  const [tonerPorosity, setTonerPorosity] = useState<TonerPorosity>(tonerDefaults.porosity);
  const tonerResult = previewToner({ liftedLevel, underlyingYellow, target: tonerTarget, porosity: tonerPorosity, hairLength: diagnosis?.length ?? null, hairDensity: diagnosis?.density ?? null });
  const safetyDefaults = diagnosis
    ? safetyDefaultsFromDiagnosis(diagnosis)
    : { hasHenna: false, hennaType: "NONE" as HennaType, hennaLastAppliedAt: null, hennaApplications: null, hasMetallicOrCheapBoxDye: false, hairCondition: "UNKNOWN" as SafetyHairCondition };
  const [hasHenna, setHasHenna] = useState(safetyDefaults.hasHenna);
  const [hennaType, setHennaType] = useState<HennaType>(safetyDefaults.hennaType);
  const [hennaLastAppliedAt, setHennaLastAppliedAt] = useState<string>(safetyDefaults.hennaLastAppliedAt ?? "");
  const [hennaApplications, setHennaApplications] = useState(safetyDefaults.hennaApplications === null ? "" : String(safetyDefaults.hennaApplications));
  const [hasMetallicOrCheapBoxDye, setHasMetallicOrCheapBoxDye] = useState(safetyDefaults.hasMetallicOrCheapBoxDye);
  const [wantsFashionColor, setWantsFashionColor] = useState(false);
  const [fashionColor, setFashionColor] = useState<FashionColor>("PINK");
  const [fashionLiftLevel, setFashionLiftLevel] = useState<FashionLiftLevel | null>(null);
  const [underlyingIsOrange, setUnderlyingIsOrange] = useState(false);
  const [tonerCompleted, setTonerCompleted] = useState(false);
  const [safetyHairCondition, setSafetyHairCondition] = useState<SafetyHairCondition>(safetyDefaults.hairCondition);
  const [safetyStrandTest, setSafetyStrandTest] = useState<"NOT_DONE" | "PASSED" | "FAILED">(
    diagnosis?.strandTest === "passed" ? "PASSED" : diagnosis?.strandTest === "failed" ? "FAILED" : "NOT_DONE"
  );
  const [serviceIncludesLightening, setServiceIncludesLightening] = useState(
    diagnosis ? ["lightening", "bleachAndColor", "highlightsOnly", "fullHighlights", "partialHighlights", "balayage", "foilyage", "colorCorrection"].includes(diagnosis.service ?? "") : true
  );
  const safetyResult = previewSafety({
    hasHenna, hennaType, hennaLastAppliedAt: hennaLastAppliedAt || null,
    hennaApplications: hennaApplications === "" ? null : Number(hennaApplications),
    hasMetallicOrCheapBoxDye, fashionColor: wantsFashionColor ? fashionColor : null,
    wantsFashionColor, liftedLevel: fashionLiftLevel, underlyingIsOrange, tonerCompleted,
    hairCondition: safetyHairCondition, strandTest: safetyStrandTest, serviceIncludesLightening
  });

  const correctionDefaults = diagnosis ? correctionDefaultsFromDiagnosis(diagnosis) : {
    previousColor: "UNKNOWN" as PreviousColor, previousColorApplications: null,
    hairCondition: "UNKNOWN" as CorrectionCondition, target: "BLONDE" as CorrectionTarget,
    strandTest: "NOT_DONE" as StrandTestStatus
  };
  const [previousColor, setPreviousColor] = useState<PreviousColor>(correctionDefaults.previousColor);
  const [applications, setApplications] = useState(correctionDefaults.previousColorApplications === null ? "" : String(correctionDefaults.previousColorApplications));
  const [condition, setCondition] = useState<CorrectionCondition>(correctionDefaults.hairCondition);
  const [target, setTarget] = useState<CorrectionTarget>(correctionDefaults.target);
  const [strandTest, setStrandTest] = useState<StrandTestStatus>(correctionDefaults.strandTest);
  const skills = diagnosis ? salonSkillsForDiagnosis(diagnosis) : [];
  const safetyBlocked = safetyResult.status !== "CLEAR_FOR_REVIEW" || porosityResult.status === "STOP";
  const previewBlocked = safetyBlocked || skills.length === 0;

  useEffect(() => {
    if (!diagnosis) return;
    const nextSafety = safetyDefaultsFromDiagnosis(diagnosis);
    const nextCorrection = correctionDefaultsFromDiagnosis(diagnosis);
    const nextToner = tonerDefaultsFromDiagnosis(diagnosis);
    const nextPorosity = porosityDefaultsFromDiagnosis(diagnosis);
    setPorosity(nextPorosity.porosity);
    setPorosityCondition(nextPorosity.hairCondition);
    setHasHenna(nextSafety.hasHenna);
    setHennaType(nextSafety.hennaType);
    setHennaLastAppliedAt(nextSafety.hennaLastAppliedAt ?? "");
    setHennaApplications(nextSafety.hennaApplications === null ? "" : String(nextSafety.hennaApplications));
    setHasMetallicOrCheapBoxDye(nextSafety.hasMetallicOrCheapBoxDye);
    setSafetyHairCondition(nextSafety.hairCondition);
    setSafetyStrandTest(diagnosis.strandTest === "passed" ? "PASSED" : diagnosis.strandTest === "failed" ? "FAILED" : "NOT_DONE");
    setServiceIncludesLightening(["lightening", "bleachAndColor", "highlightsOnly", "fullHighlights", "partialHighlights", "balayage", "foilyage", "colorCorrection"].includes(diagnosis.service ?? ""));
    setPreviousColor(nextCorrection.previousColor);
    setApplications(nextCorrection.previousColorApplications === null ? "" : String(nextCorrection.previousColorApplications));
    setCondition(nextCorrection.hairCondition);
    setTarget(nextCorrection.target);
    setStrandTest(nextCorrection.strandTest);
    setLiftedLevel(nextToner.liftedLevel);
    setUnderlyingYellow(nextToner.underlyingYellow);
    setTonerTarget(nextToner.target);
    setTonerPorosity(nextToner.porosity);
  }, [diagnosis]);
  const result = previewComplexCorrection({
    previousColor, previousColorApplications: applications === "" ? null : Number(applications),
    hairCondition: condition, target, strandTest
  });

  return <section data-testid="complex-color-correction-preview">
    <h3>تصحيح اللون المعقد — معاينة خطة التصحيح</h3>
    <section data-testid="salon-skills-preview" aria-label="المهارات المقترحة قبل المعاينة">
      <h4>المهارات المناسبة للتشخيص</h4>
      {skills.length === 0 ? <p>لا توجد مهارة مطابقة مثبتة لهذا التشخيص؛ لا تعرض المعاينة دون مهارة.</p> : skills.map(skill => (
        <article key={skill.id} data-skill-id={skill.id}>
          <strong>{skill.id} — {skill.title}</strong>
          <p>{skill.whenToUse}</p>
          <p>{skill.withModa}</p>
          <small>{skill.boundary}</small>
        </article>
      ))}
    </section>
    <section data-testid="safety-preview" aria-label="أمان الحنة والصبغات المعدنية والفاشن">
      <h4>الأمان — الحنة والصبغات المعدنية وألوان الفاشن</h4>
      <label><input type="checkbox" checked={hasHenna} onChange={event => setHasHenna(event.target.checked)} /> هل استُخدمت الحنة سابقاً؟</label>
      <label>نوع الحنة <select value={hennaType} onChange={event => setHennaType(event.target.value as HennaType)}>
        <option value="NONE">لا توجد</option><option value="NATURAL">طبيعية</option>
        <option value="BLACK">سوداء</option><option value="UNKNOWN">غير معروف</option>
      </select></label>
      <label>تاريخ آخر حنة <input type="date" value={hennaLastAppliedAt} onChange={event => setHennaLastAppliedAt(event.target.value)} /></label>
      <label>عدد مرات الحنة <input type="number" min="0" step="1" value={hennaApplications} onChange={event => setHennaApplications(event.target.value)} /></label>
      <label><input type="checkbox" checked={hasMetallicOrCheapBoxDye} onChange={event => setHasMetallicOrCheapBoxDye(event.target.checked)} /> صبغة معدنية أو صندوقية رخيصة سابقة</label>
      <label>حالة الشعر <select value={safetyHairCondition} onChange={event => setSafetyHairCondition(event.target.value as SafetyHairCondition)}>
        <option value="UNKNOWN">غير محدد</option><option value="HEALTHY">سليم</option><option value="POROUS">مسامي</option>
        <option value="DAMAGED">تالف</option><option value="ELASTIC">مطاطي</option><option value="UNKNOWN">غير معروف</option>
      </select></label>
      <label><input type="checkbox" checked={serviceIncludesLightening} onChange={event => setServiceIncludesLightening(event.target.checked)} /> الخدمة تتضمن سحب لون</label>
      <label>حالة اختبار الأمان <select value={safetyStrandTest} onChange={event => setSafetyStrandTest(event.target.value as "NOT_DONE" | "PASSED" | "FAILED")}>
        <option value="NOT_DONE">لم يُجرَ</option><option value="PASSED">ناجح</option><option value="FAILED">فاشل</option>
      </select></label>
      <label><input type="checkbox" checked={wantsFashionColor} onChange={event => setWantsFashionColor(event.target.checked)} /> ترغب بلون فاشن</label>
      {wantsFashionColor ? <>
        <label>لون الفاشن <select value={fashionColor} onChange={event => setFashionColor(event.target.value as FashionColor)}>
          <option value="PINK">وردي</option><option value="BLUE">أزرق</option>
          <option value="VIOLET">بنفسجي</option><option value="GREEN">أخضر</option>
        </select></label>
        <label>المستوى بعد السحب <select value={fashionLiftLevel ?? ""} onChange={event => setFashionLiftLevel(event.target.value ? Number(event.target.value) as FashionLiftLevel : null)}>
          <option value="">غير محدد</option><option value="7">7</option><option value="8">8</option>
          <option value="9">9</option><option value="10">10</option>
        </select></label>
        <label><input type="checkbox" checked={underlyingIsOrange} onChange={event => setUnderlyingIsOrange(event.target.checked)} /> الخلفية برتقالية</label>
        <label><input type="checkbox" checked={tonerCompleted} onChange={event => setTonerCompleted(event.target.checked)} /> تم إتمام الرينساج قبل الفاشن</label>
      </> : null}
      <p>حالة الأمان: {employeeStatusLabel(safetyResult.status)}</p>
      {safetyResult.redWarning ? <p role="alert" style={{ color: "red", fontWeight: "bold" }}>{safetyResult.redWarning}</p> : null}
      {safetyResult.strandTestRequired ? <p>اختبار خصلة إجباري قبل أي خلطة.</p> : null}
      <p>حالة الفاشن: {safetyResult.fashionStatus}</p>
      {safetyResult.fashionMethod ? <p>التطبيق: Moda فقط؛ لا تتم إضافة منتج فاشن جديد. يجب الرينساج أولاً قبل الفاشن.</p> : null}
      {safetyResult.fashionMaintenanceWarning ? <p>{safetyResult.fashionMaintenanceWarning}</p> : null}
      {employeeWarnings(safetyResult.warnings).map((warning, index) => <small key={index}>{warning}</small>)}
    </section>
    <section data-testid="porosity-preview">
      <h4>المسامية والتلف — قبل خلطة التصحيح</h4>
      <label>مسامية الشعر <select value={porosity ?? ""} onChange={event => setPorosity((event.target.value || null) as PorosityLevel | null)}>
        <option value="">اختر من التشخيص</option><option value="LOW">منخفضة</option>
        <option value="NORMAL">طبيعية</option><option value="HIGH">عالية</option><option value="ELASTIC">مطاطي</option>
      </select></label>
      <label>حالة الشعر <select value={porosityCondition ?? ""} onChange={event => setPorosityCondition((event.target.value || null) as PorosityHairCondition | null)}>
        <option value="">غير محددة</option><option value="HEALTHY">سليم</option><option value="DRY">جاف</option>
        <option value="POROUS">مسامي</option><option value="DAMAGED">تالف</option><option value="PREVIOUSLY_BURNT">محروق سابقاً</option>
      </select></label>
      <label>اختبار المطاطية <select value={elasticityTest ?? ""} onChange={event => setElasticityTest((event.target.value || null) as ElasticityTest | null)}>
        <option value="">غير منفذ</option><option value="STRETCHES_AND_RETURNS">بيتمدد وبيرجع</option>
        <option value="STRETCHES_AND_DOES_NOT_RETURN">بيتمدد وما بيرجع</option>
      </select></label>
      <label>استخدام بودرة Elgon <select value={lighteningUse} onChange={event => setLighteningUse(event.target.value as LighteningUse)}>
        <option value="FULL_HEAD">تفتيح قوي — راس كامل</option>
        <option value="POST_LIGHTENING_YELLOW_CLEANUP">تنظيف الاصفرار بعد التفتيح</option>
        <option value="FREEHAND_BALAYAGE">فري هاند / بالياج</option>
      </select></label>
      <p>حالة طبقة المسامية: {employeeStatusLabel(porosityResult.status)}</p>
      {porosityResult.status === "STOP" ? <p>توقيف كامل — اختبار خصلة إجباري — لا توجد خلطة معروضة.</p> : null}
      {porosityResult.developerAdjustment ? <p>تعديل Vol: {porosityResult.developerAdjustment.fromVol} إلى {porosityResult.developerAdjustment.toVol} · تشييك كل {porosityResult.checkEveryMinutes} دقائق</p> : null}
      {porosityResult.developerMaximumVol ? <p>حد الأوكسجين للشعر التالف/المحروق: {porosityResult.developerMaximumVol} Vol؛ ممنوع 30 و40 Vol.</p> : null}
      {porosityResult.mixingPlan === "TWO_SMALL_BOWLS_NO_UNSPECIFIED_GRAMS" ? <p>الخلط: صحنين صغيرين بدل صحن كبير؛ الأوزان غير محددة.</p> : null}
      {porosityResult.filler.required && !previewBlocked ? <p>فيلر إلزامي: Moda أغمق بدرجتين من الهدف · 1:1 · 10 دقائق.</p> : null}
      {porosityResult.powder && !previewBlocked ? <p>البودرة: {porosityResult.powder.name} — {porosityResult.powder.use}{porosityResult.powder.scalpAllowed === false ? " — خارج الفروة فقط" : ""}</p> : null}
      {employeeWarnings(porosityResult.warnings).map((warning, index) => <small key={index}>{warning}</small>)}
    </section>
    <h4>خلطة التصحيح</h4>
    <label>اللون القديم <select value={previousColor} onChange={event => setPreviousColor(event.target.value as PreviousColor)}>
      <option value="UNKNOWN">غير محدد</option><option value="BOX_BLACK">أسود صندوقي</option><option value="RED">أحمر</option>
      <option value="ORANGE">برتقالي</option><option value="DYED_DARK_BROWN">بني غامق مصبوغ</option>
    </select></label>
    <label>عدد مرات الصبغ <input type="number" min="0" step="1" value={applications} onChange={event => setApplications(event.target.value)} /></label>
    <label>حالة الشعر في التصحيح <select value={condition} onChange={event => setCondition(event.target.value as CorrectionCondition)}>
      <option value="UNKNOWN">غير محدد</option><option value="UNKNOWN">غير محدد</option><option value="HEALTHY">سليم</option><option value="POROUS">مسامي</option>
      <option value="DAMAGED">تالف</option><option value="ELASTIC">مطاطي</option>
    </select></label>
    <label>الهدف <select value={target} onChange={event => setTarget(event.target.value as CorrectionTarget)}>
      <option value="BLONDE">أشقر</option><option value="GREY">رمادي</option><option value="LIGHT_BROWN">بني فاتح</option>
    </select></label>
    <label>اختبار خصلة التصحيح <select value={strandTest} onChange={event => setStrandTest(event.target.value as StrandTestStatus)}>
      <option value="NOT_DONE">غير منفذ</option><option value="PASSED">ناجح</option><option value="FAILED">فاشل</option>
    </select></label>
    {previewBlocked || !safetyResult.mixtureAllowedInPreview ? <p role="alert" style={{ color: "red", fontWeight: "bold" }}>{safetyBlocked ? "وقفي — اختبار خصلة إجباري — تم إخفاء كل البودرات والخلطات بسبب حاجز الأمان." : "المعاينة محجوبة: لا توجد مهارة مرتبطة بالتشخيص."}</p> : <>
      <p>حالة المعاينة: {employeeStatusLabel(result.status)}</p>
      <p>الجلسات: {result.sessions === "TWO_SESSIONS" ? "جلستان" : result.sessions === "STOP" ? "توقيف" : "تحدد بعد اختبار الخصلة"}</p>
      <p>البودرة: Elgon — اختاري SKU من مخزون الصالون · النسبة 1:2</p>
      <p>صحن كامل: {result.powderGrams.fullHead}غ بودرة + {result.developerGrams.fullHead}غ أوكسجين</p>
      <p>جزئي: {result.powderGrams.partial}غ بودرة + {result.developerGrams.partial}غ أوكسجين</p>
      <p>Vol: على الفروة حتى {result.developerVol.onScalpMaximum} Vol · خارج الفروة حتى {result.developerVol.offScalpMaximum} Vol · 40 Vol ممنوع على الفروة</p>
      <p>الوقت: تشييك كل {result.sessionTiming.checkEveryMinutes} دقائق · الحد الأقصى {result.sessionTiming.maximumMinutes} دقيقة</p>
      <p>الفيلر: {result.fillerRequired ? result.fillerFormula : "غير مطلوب لهذا المسار"}</p>
      <p>خلطة Moda النهائية: {result.modaFinalFormula}</p>
      {result.stages.map(stage => <p key={stage}>{stage}</p>)}
      {employeeWarnings(result.warnings).map((warning, index) => <small key={index}>{warning}</small>)}
    </>}
    <section data-testid="toner-preview">
      <h4>التونر والرينساج — بعد التصحيح والمسامية</h4>
      {skills.some(skill => skill.id === "SKILL-006") ? <p>مهارة الرينساج: SKILL-006 — تقييم الرينساج قبل المعاينة.</p> : null}
      {safetyBlocked ? <p role="alert" style={{ color: "red", fontWeight: "bold" }}>وقفي — اختبار خصلة إجباري — لا تُعرض خلطة تونر أو بودرة مع حاجز الأمان.</p> : null}
      <label>المستوى بعد السحب <select value={liftedLevel ?? ""} onChange={event => setLiftedLevel(event.target.value ? Number(event.target.value) as LiftedLevel : null)}>
        <option value="">اختر المستوى</option><option value="7">7</option><option value="8">8</option>
        <option value="9">9</option><option value="10">10</option>
      </select></label>
      <label>الصبغة الظاهرة تحت <select value={underlyingYellow ?? ""} onChange={event => setUnderlyingYellow((event.target.value || null) as UnderlyingYellow | null)}>
        <option value="">اختر الخلفية</option><option value="DARK_YELLOW">أصفر غامق</option>
        <option value="YELLOW_ORANGE">أصفر برتقالي</option><option value="LIGHT_YELLOW">أصفر فاتح</option>
        <option value="PALE_YELLOW">أصفر شاحب</option>
      </select></label>
      <label>الهدف <select value={tonerTarget ?? ""} onChange={event => setTonerTarget((event.target.value || null) as TonerTarget | null)}>
        <option value="">اختر الهدف</option><option value="GREY">رمادي</option>
        <option value="BEIGE">بيج</option><option value="PLATINUM">بلاتيني</option><option value="PEARL">لؤلؤي</option>
      </select></label>
      <label>مسامية الشعر للرينساج <select value={tonerPorosity} onChange={event => setTonerPorosity(event.target.value as TonerPorosity)}>
        <option value="UNKNOWN">غير محددة</option><option value="OTHER">منخفضة / طبيعية</option><option value="HIGH">عالية</option>
      </select></label>
      {!previewBlocked ? <>
        <p>حالة الرينساج: {employeeStatusLabel(tonerResult.status)}</p>
        {tonerResult.status === "BLOCKED" ? <p>ممنوع الرينساج المباشر؛ يلزم تنظيف الخلفية وإعادة التقييم.</p> : tonerResult.status === "ASSESSMENT_REQUIRED" ? <p>أكملي بيانات المستوى والخلفية والهدف لتقييم مسار الرينساج.</p> : <p>درجة Moda: UNKNOWN — كود الدرجة غير متاح؛ ارجعي إلى خريطة Elgon الرسمية حسب مستوى السحب والخلفية والهدف.</p>}
        <p>صحن الرينساج الستاندرد: {tonerResult.modaGrams}g Moda + {tonerResult.oxidantGrams}g أوكسجين 10 Vol · النسبة 1:1.</p>
        <p>وقت الرينساج: {tonerResult.processingTimeMinutes[0]}–{tonerResult.processingTimeMinutes[1]} دقيقة؛ تشييك كل {tonerResult.checkEveryMinutes} دقائق{tonerPorosity === "HIGH" ? " بسبب المسامية العالية" : ""}.</p>
        <p>أوقفي فور الوصول للدرجة المطلوبة؛ لا تنتظري نهاية المدى إذا وصل اللون قبلها.</p>
        <p>ممنوع 20 و30 و40 Vol للرينساج.</p>
        <p>درجة Moda: UNKNOWN — لا يتم تخمين كود الدرجة دون خريطة Elgon الرسمية.</p>
        <p>الفيلر قبل الرينساج: UNKNOWN — يلزم بروتوكول Elgon لتحديد متى يلزم.</p>
        <p>جلسة سحب ثانية: UNKNOWN — تُحدد بعد تقييم الخلفية وبروتوكول التفتيح.</p>
        {employeeWarnings(tonerResult.warnings).map((warning, index) => <small key={index}>{warning}</small>)}
      </> : null}
    </section>
  </section>;
}
