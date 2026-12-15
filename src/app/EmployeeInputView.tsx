import { useState } from "react";
import EmployeeInputFields from "./EmployeeInputFields.js";
import EmployeeFormulaResult from "./EmployeeFormulaResult.js";
import ProcessingTimer from "./ProcessingTimer.js";
import { deriveEmployeeInput, type EmployeeInputResult } from "./employee-input-model.js";
import type { HairPorosity } from "../domain/formula/chemical-brain.js";

export default function EmployeeInputView() {
  const [currentShade, setCurrentShade] = useState("");
  const [targetLevel, setTargetLevel] = useState("");
  const [targetReflection, setTargetReflection] = useState("");
  const [greyPercentage, setGreyPercentage] = useState<number | null>(null);
  const [porosity, setPorosity] = useState<HairPorosity>("UNKNOWN");
  const [weight, setWeight] = useState("");
  const [result, setResult] = useState<EmployeeInputResult | null>(null);

  function calculate() {
    if (!currentShade || !targetLevel || !targetReflection || greyPercentage === null || porosity === "UNKNOWN") {
      setResult({ status: "BLOCKED - NO VALID DERIVATION", formula: null,
        explanation: ["أكملي الحقول الأربعة وحددي المسامية ونسبة الشيب قبل طلب النتيجة."],
        approvedForFormulaExecution: false });
      return;
    }
    const parsedWeight = weight.trim() === "" ? null : Number(weight);
    setResult(deriveEmployeeInput({
      currentShadeCode: currentShade, targetLevel, targetReflection, greyPercentage, porosity,
    }, parsedWeight));
  }

  function clearResult<T>(setter: (value: T) => void, value: T) {
    setter(value);
    setResult(null);
  }

  return <section className="employee-input-view" dir="rtl">
    <header className="employee-input-intro">
      <span className="eyebrow">ELGON · MODA&STYLING</span>
      <h2>إدخال الموظفة</h2>
      <p>اختاري الأكواد من الكتالوج فقط. لا يتم حفظ هذه المدخلات تلقائياً.</p>
    </header>
    <EmployeeInputFields
      currentShade={currentShade} targetLevel={targetLevel} targetReflection={targetReflection}
      greyPercentage={greyPercentage} porosity={porosity} weight={weight}
      onCurrentShade={(value) => clearResult(setCurrentShade, value)}
      onTargetLevel={(value) => clearResult(setTargetLevel, value)}
      onTargetReflection={(value) => clearResult(setTargetReflection, value)}
      onGreyPercentage={(value) => clearResult(setGreyPercentage, value)}
      onPorosity={(value) => clearResult(setPorosity, value)}
      onWeight={(value) => clearResult(setWeight, value)}
    />
    <button type="button" className="primary-button employee-calculate" onClick={calculate}>عرض النتيجة</button>
    <EmployeeFormulaResult result={result} />
    <section className="employee-timer-panel">
      <div><h3>مؤقت الصبغة</h3><p>مؤقت يدوي مدته 35 دقيقة حسب طلب الموظفة، وليس توصية بزمن المعالجة.</p></div>
      <ProcessingTimer durationMinutes={35} checkAfterMinutes={17.5} checkMessage="منتصف الوقت" startLabel="داي انحط" autoResumeAfterCheck />
    </section>
  </section>;
}
