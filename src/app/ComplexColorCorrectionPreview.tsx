import { useState } from "react";
import {
  previewComplexCorrection,
  type CorrectionCondition,
  type CorrectionTarget,
  type PreviousColor,
  type StrandTestStatus
} from "../domain/correction/correction.js";

export default function ComplexColorCorrectionPreview() {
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
    <label>اللون القديم <select value={previousColor} onChange={event => setPreviousColor(event.target.value as PreviousColor)}>
      <option value="BOX_BLACK">أسود صندوقي</option><option value="RED">أحمر</option>
      <option value="ORANGE">برتقالي</option><option value="DYED_DARK_BROWN">بني غامق مصبوغ</option>
    </select></label>
    <label>عدد مرات الصبغ <input type="number" min="0" step="1" value={applications} onChange={event => setApplications(event.target.value)} /></label>
    <label>حالة الشعر <select value={condition} onChange={event => setCondition(event.target.value as CorrectionCondition)}>
      <option value="HEALTHY">سليم</option><option value="POROUS">مسامي</option>
      <option value="DAMAGED">تالف</option><option value="ELASTIC">مطاطي</option>
    </select></label>
    <label>الهدف <select value={target} onChange={event => setTarget(event.target.value as CorrectionTarget)}>
      <option value="BLONDE">أشقر</option><option value="GREY">رمادي</option><option value="LIGHT_BROWN">بني فاتح</option>
    </select></label>
    <label>اختبار خصلة التصحيح <select value={strandTest} onChange={event => setStrandTest(event.target.value as StrandTestStatus)}>
      <option value="NOT_DONE">غير منفذ</option><option value="PASSED">ناجح</option><option value="FAILED">فاشل</option>
    </select></label>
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
    {result.warnings.map(warning => <small key={warning}>{warning}</small>)}
    <small>ADOPTED_WORKING_RULE - pending Elgon confirmation - salon standard</small>
    <small>approved_for_formula_execution = false · canExport = false · canPrint = false</small>
  </section>;
}
