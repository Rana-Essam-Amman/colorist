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
    <h3>تصحيح اللون المعقد — معاينة مسودة</h3>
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
    <p>الجلسات: {result.sessions}</p>
    <p>البودرة: UNKNOWN · النسبة: UNKNOWN · الأوكسجين: UNKNOWN · الغرامات: UNKNOWN · الوقت: UNKNOWN</p>
    <p>الفيلر: {result.fillerRequired === true ? "مطلوب — الكمية UNKNOWN" : "UNKNOWN"} · خلطة Moda: UNKNOWN</p>
    {result.stages.map(stage => <p key={stage}>{stage}</p>)}
    {result.warnings.map(warning => <small key={warning}>{warning}</small>)}
    <small>approved_for_formula_execution = false · canExport = false · canPrint = false</small>
  </section>;
}
