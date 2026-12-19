import type { EmployeeInputResult } from "./employee-input-model.js";

function employeeFacingExplanation(line: string): string | null {
  const hasInternalGovernance = /ADOPTED_INTERNAL_RULE|CROSS_BRAND_CONSENSUS/.test(line);
  if (hasInternalGovernance) return null;

  const visible = line
    .replace(/\s+من\s+(?:OFFICIAL_ELGON_CATALOG|INTERNAL_ENGINEERING_DECISION):/g, ":")
    .replace(/:\s*OFFICIAL_ELGON_CATALOG؛\s*/g, ": ")
    .replace(/بروتوكول الخلط والأكسجين والوقت:\s*OFFICIAL_ELGON_CATALOG\.?/g, "")
    .replace(/مصحح تلقائي ضمن قاعدة المصحح الداخلية المعتمدة\./g, "مصحح تلقائي.")
    .replace(/\s{2,}/g, " ")
    .trim();

  return visible.length > 0 ? visible : null;
}

export default function EmployeeFormulaResult({ result }: { result: EmployeeInputResult | null }) {
  if (!result) return <p className="employee-result-empty">أدخلي البيانات ثم اضغطي «عرض النتيجة».</p>;

  const isFormula = result.formula !== null;
  return <section className={isFormula ? "employee-result" : "employee-result employee-result-blocked"} aria-live="polite">
    <div className="employee-result-heading">
      <span>{isFormula ? "نتيجة اشتقاق محدودة" : "حالة الطلب"}</span>
      <strong>{result.status}</strong>
    </div>
    {isFormula && result.formula?.every((component) => component.grams === null) &&
      <p className="employee-result-empty">لم يتم إدخال وزن كلي؛ تظهر الكسور فقط دون تحويل إلى غرامات.</p>}
    {isFormula && <ul className="employee-formula-list">
      {result.formula?.map((component) => <li key={component.code}>
        <div><b dir="ltr">{component.fraction.numerator}/{component.fraction.denominator} · {component.code}</b>
          <span>{employeeFacingExplanation(component.explanation)}</span></div>
        {component.grams !== null && <strong>{component.grams.toLocaleString("en-US", { maximumFractionDigits: 6 })} غ</strong>}
      </li>)}
    </ul>}
    {isFormula && result.mixingRatio === "1:1" && result.oxidantGrams !== null &&
      <p className="employee-oxidant-weight">الأكسجين: {result.oxidantGrams.toLocaleString("en-US", { maximumFractionDigits: 6 })} غرام (1:1)</p>}
    <ul className="employee-result-explanations">
      {result.explanation.map(employeeFacingExplanation).filter((line): line is string => line !== null).map((line) => <li key={line}>{line}</li>)}
    </ul>
    <p className="employee-execution-lock">غير معتمدة للتنفيذ الكيميائي · القرار المهني يبقى بيد المختصة.</p>
  </section>;
}
