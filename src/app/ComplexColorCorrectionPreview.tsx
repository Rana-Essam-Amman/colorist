import { useState } from "react";
import {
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
import {
  previewToner,
  type LiftedLevel,
  type UnderlyingYellow,
  type TonerTarget,
  type TonerPorosity
} from "../domain/toner.js";

export default function ComplexColorCorrectionPreview({ diagnosis }: { diagnosis?: ClientDiagnosis }) {
  const diagnosisDefaults = diagnosis
    ? porosityDefaultsFromDiagnosis(diagnosis)
    : { porosity: null, hairCondition: null };
  const [porosity, setPorosity] = useState<PorosityLevel | null>(diagnosisDefaults.porosity);
  const [porosityCondition, setPorosityCondition] = useState<PorosityHairCondition | null>(diagnosisDefaults.hairCondition);
  const [elasticityTest, setElasticityTest] = useState<ElasticityTest | null>(null);
  const [lighteningUse, setLighteningUse] = useState<LighteningUse>("FULL_HEAD");
  const porosityResult = previewPorosity({ porosity, hairCondition: porosityCondition, elasticityTest, lighteningUse });
  const [liftedLevel, setLiftedLevel] = useState<LiftedLevel | null>(null);
  const [underlyingYellow, setUnderlyingYellow] = useState<UnderlyingYellow | null>(null);
  const [tonerTarget, setTonerTarget] = useState<TonerTarget | null>(null);
  const [tonerPorosity, setTonerPorosity] = useState<TonerPorosity>(
    diagnosisDefaults.porosity === "HIGH" ? "HIGH" : diagnosisDefaults.porosity ? "OTHER" : "UNKNOWN"
  );
  const tonerResult = previewToner({ liftedLevel, underlyingYellow, target: tonerTarget, porosity: tonerPorosity });

  const [previousColor, setPreviousColor] = useState<PreviousColor>("BOX_BLACK");
  const [applications, setApplications] = useState("3");
  const [condition, setCondition] = useState<CorrectionCondition>("HEALTHY");
  const [target, setTarget] = useState<CorrectionTarget>("BLONDE");
  const [strandTest, setStrandTest] = useState<StrandTestStatus>("NOT_DONE");
  const result = previewComplexCorrection({
    previousColor, previousColorApplications: applications === "" ? null : Number(applications),
    hairCondition: condition, target, strandTest
  });

  return <section data-testid="complex-color-correction-preview">
    <h3>تصحيح اللون المعقد — معاينة قاعدة عمل مؤقتة</h3>
    <section data-testid="porosity-preview">
      <h4>المسامية والتلف — قبل خلطة التصحيح</h4>
      <label>مسامية الشعر <select value={porosity ?? ""} onChange={event => setPorosity((event.target.value || null) as PorosityLevel | null)}>
        <option value="">اختر من التشخيص</option><option value="LOW">منخفضة</option>
        <option value="NORMAL">طبيعية</option><option value="HIGH">عالية</option><option value="ELASTIC">مطاطي</option>
      </select></label>
      <label>حالة الشعر <select value={porosityCondition ?? ""} onChange={event => setPorosityCondition((event.target.value || null) as PorosityHairCondition | null)}>
        <option value="">غير محددة</option><option value="HEALTHY">سليم</option><option value="DRY">جاف</option>
        <option value="DAMAGED">تالف</option><option value="PREVIOUSLY_BURNT">محروق سابقاً</option>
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
      <p>حالة طبقة المسامية: {porosityResult.status}</p>
      {porosityResult.status === "STOP" ? <p>توقيف كامل — اختبار خصلة إجباري — لا توجد خلطة معروضة.</p> : null}
      {porosityResult.developerAdjustment ? <p>تعديل Vol: {porosityResult.developerAdjustment.fromVol} إلى {porosityResult.developerAdjustment.toVol} · تشييك كل {porosityResult.checkEveryMinutes} دقائق</p> : null}
      {porosityResult.developerMaximumVol ? <p>حد الأوكسجين للشعر التالف/المحروق: {porosityResult.developerMaximumVol} Vol؛ ممنوع 30 و40 Vol.</p> : null}
      {porosityResult.mixingPlan === "TWO_SMALL_BOWLS_NO_UNSPECIFIED_GRAMS" ? <p>الخلط: صحنين صغيرين بدل صحن كبير؛ الأوزان غير محددة.</p> : null}
      {porosityResult.filler.required ? <p>فيلر إلزامي: Moda أغمق بدرجتين من الهدف · 1:1 · 10 دقائق.</p> : null}
      {porosityResult.powder ? <p>البودرة: {porosityResult.powder.name} — {porosityResult.powder.use}{porosityResult.powder.scalpAllowed === false ? " — خارج الفروة فقط" : ""}</p> : null}
      {porosityResult.warnings.map((warning, index) => <small key={index}>{warning}</small>)}
      <small>approved_for_formula_execution = false · التصدير والطباعة مغلقان</small>
    </section>
    <h4>خلطة التصحيح</h4>
    <label>اللون القديم <select value={previousColor} onChange={event => setPreviousColor(event.target.value as PreviousColor)}>
      <option value="BOX_BLACK">أسود صندوقي</option><option value="RED">أحمر</option>
      <option value="ORANGE">برتقالي</option><option value="DYED_DARK_BROWN">بني غامق مصبوغ</option>
    </select></label>
    <label>عدد مرات الصبغ <input type="number" min="0" step="1" value={applications} onChange={event => setApplications(event.target.value)} /></label>
    <label>حالة الشعر في التصحيح <select value={condition} onChange={event => setCondition(event.target.value as CorrectionCondition)}>
      <option value="HEALTHY">سليم</option><option value="POROUS">مسامي</option>
      <option value="DAMAGED">تالف</option><option value="ELASTIC">مطاطي</option>
    </select></label>
    <label>الهدف <select value={target} onChange={event => setTarget(event.target.value as CorrectionTarget)}>
      <option value="BLONDE">أشقر</option><option value="GREY">رمادي</option><option value="LIGHT_BROWN">بني فاتح</option>
    </select></label>
    <label>اختبار خصلة التصحيح <select value={strandTest} onChange={event => setStrandTest(event.target.value as StrandTestStatus)}>
      <option value="NOT_DONE">غير منفذ</option><option value="PASSED">ناجح</option><option value="FAILED">فاشل</option>
    </select></label>
    {porosityResult.status === "STOP" ? <p>تم حجب تفاصيل خلطة التصحيح بسبب نتيجة المطاطية. لا تُعطى خلطة.</p> : <>
      <p>حالة المعاينة: {result.status}</p>
      <p>الجلسات: {result.sessions === "TWO_SESSIONS" ? "جلستان" : result.sessions === "STOP" ? "توقيف" : "تحدد بعد اختبار الخصلة"}</p>
      <p>البودرة: Elgon — اختاري SKU من مخزون الصالون · النسبة 1:2</p>
      <p>صحن كامل: {result.powderGrams.fullHead}غ بودرة + {result.developerGrams.fullHead}غ أوكسجين</p>
      <p>جزئي: {result.powderGrams.partial}غ بودرة + {result.developerGrams.partial}غ أوكسجين</p>
      <p>Vol: على الفروة حتى {result.developerVol.onScalpMaximum} Vol · خارج الفروة حتى {result.developerVol.offScalpMaximum} Vol · 40 Vol ممنوع على الفروة</p>
      <p>الوقت: تشييك كل {result.sessionTiming.checkEveryMinutes} دقائق · الحد الأقصى {result.sessionTiming.maximumMinutes} دقيقة</p>
      <p>الفيلر: {result.fillerRequired ? result.fillerFormula : "غير مطلوب لهذا المسار"}</p>
      <p>خلطة Moda النهائية: {result.modaFinalFormula}</p>
      {result.stages.map(stage => <p key={stage}>{stage}</p>)}
      {result.warnings.map((warning, index) => <small key={index}>{warning}</small>)}
    </>}
    <section data-testid="toner-preview">
      <h4>التونر والرينساج — بعد التصحيح والمسامية</h4>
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
      <p>حالة الرينساج: {tonerResult.status}</p>
      {tonerResult.status === "BLOCKED" ? <p>ممنوع الرينساج المباشر؛ يلزم تنظيف الخلفية وإعادة التقييم.</p> : tonerResult.status === "ASSESSMENT_REQUIRED" ? <p>أكملي بيانات المستوى والخلفية والهدف لتقييم مسار الرينساج.</p> : <p>درجة Moda: UNKNOWN — بانتظار خريطة Elgon الرسمية حسب مستوى السحب والخلفية والهدف.</p>}
      <p>الوزن: الصبغة UNKNOWN غ + الأوكسجين UNKNOWN غ · النسبة 1:1.</p>
      <p>الأوكسجين: حد أقصى 10 Vol؛ ممنوع 20 و30 و40 Vol.</p>
      <p>الوقت: UNKNOWN دقيقة؛ تشييك كل {tonerResult.checkEveryMinutes} دقائق{tonerPorosity === "HIGH" ? " بسبب المسامية العالية" : ""}.</p>
      <p>الفيلر قبل الرينساج: UNKNOWN — يلزم بروتوكول Elgon لتحديد متى يلزم ومتى يمنع الرينساج المباشر.</p>
      <p>جلسة سحب ثانية: UNKNOWN — لا تُقرر دون تقييم الخلفية وبروتوكول التفتيح.</p>
      {tonerResult.warnings.map((warning, index) => <small key={index}>{warning}</small>)}
      <small>approved_for_formula_execution = false · التصدير والطباعة مغلقان</small>
    </section>
    <small>ADOPTED_WORKING_RULE - pending Elgon confirmation - salon standard</small>
    <small>approved_for_formula_execution = false · canExport = false · canPrint = false</small>
  </section>;
}
