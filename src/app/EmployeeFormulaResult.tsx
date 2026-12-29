import type { EmployeeInputResult } from "./employee-input-model.js";
import { employeeInputExplanationLabel, employeeInputStatusLabel } from "./employee-input-result.js";

export default function EmployeeFormulaResult({ result }: { result: EmployeeInputResult | null }) {
  if (!result) return <p className="employee-result-empty">أدخلي البيانات ثم اضغطي «عرض النتيجة».</p>;

  const isFormula = result.formula !== null;
  return <section className={isFormula ? "employee-result" : "employee-result employee-result-blocked"} aria-live="polite">
    <div className="employee-result-heading">
      <span>{isFormula ? "نتيجة اشتقاق محدودة" : "حالة الطلب"}</span>
      <strong>{employeeInputStatusLabel(result.status)}</strong>
    </div>
    {isFormula && result.formula?.every((component) => component.grams === null) &&
      <p className="employee-result-empty">لم يتم إدخال وزن كلي؛ تظهر الكسور فقط دون تحويل إلى غرامات.</p>}
    {isFormula && <ul className="employee-formula-list">
      {result.formula?.map((component) => <li key={component.code}>
        <div><b dir="ltr">{component.fraction.numerator}/{component.fraction.denominator} · {component.code}</b>
          <span>{component.explanation}</span></div>
        {component.grams !== null && <strong>{component.grams.toLocaleString("en-US", { maximumFractionDigits: 6 })} غ</strong>}
      </li>)}
    </ul>}
    {isFormula && result.mixingRatio === "1:1" && result.oxidantGrams !== null &&
      <p className="employee-oxidant-weight">الأكسجين: {result.oxidantGrams.toLocaleString("en-US", { maximumFractionDigits: 6 })} غرام (1:1)</p>}
    <ul className="employee-result-explanations">
      {result.explanation.map((line) => <li key={line}>{employeeInputExplanationLabel(line)}</li>)}
    </ul>
    <p className="employee-execution-lock">غير معتمدة للتنفيذ الكيميائي · القرار المهني يبقى بيد المختصة.</p>
  </section>;
}
