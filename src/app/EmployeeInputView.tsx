import { useEffect, useState } from "react";
import EmployeeInputFields from "./EmployeeInputFields.js";
import EmployeeFormulaResult from "./EmployeeFormulaResult.js";
import ProcessingTimer from "./ProcessingTimer.js";
import { deriveEmployeeInput, type EmployeeHairHistory, type EmployeeInputResult } from "./employee-input-model.js";
import { targetLevelOptions } from "./employee-input-catalog.js";
import type { HairPorosity } from "../domain/formula/chemical-brain.js";
import { describeSalonTrialFormula, describeSalonTrialTimer, type SalonTrialAuditEntry } from "./salon-trial-audit.js";
import type { ProcessingTimerStatus } from "../domain/timer/processing-timer.js";

export default function EmployeeInputView() {
  const [hairHistory, setHairHistory] = useState<EmployeeHairHistory | "">("");
  const [currentShade, setCurrentShade] = useState("");
  const [targetLevel, setTargetLevel] = useState("");
  const [targetReflection, setTargetReflection] = useState("");
  const [greyPercentage, setGreyPercentage] = useState<number | null>(null);
  const [porosity, setPorosity] = useState<HairPorosity>("UNKNOWN");
  const [weight, setWeight] = useState("");
  const [result, setResult] = useState<EmployeeInputResult | null>(null);
  const [auditEntries, setAuditEntries] = useState<SalonTrialAuditEntry[]>([]);

  useEffect(() => {
    if (targetLevel && !targetLevelOptions.includes(targetLevel)) {
      setTargetLevel("");
      setTargetReflection("");
      setResult(null);
    }
  }, [targetLevel]);

  function recordAudit(event: string, detail: string) {
    setAuditEntries((current) => [...current, { at: new Date().toISOString(), event, detail }]);
  }

  function calculate() {
    if (!hairHistory) {
      const blocked: EmployeeInputResult = {
        status: "BLOCKED - NO VALID DERIVATION", formula: null,
        mixingRatio: null, oxidantGrams: null,
        explanation: ["اختيار تاريخ الشعر مطلوب قبل اشتقاق التركيبة."],
        approvedForFormulaExecution: false,
      };
      setResult(blocked);
      recordAudit("التحقق", "اختيار تاريخ الشعر مطلوب؛ لم يبدأ الاشتقاق.");
      recordAudit("الخلطة المشتقة", describeSalonTrialFormula(blocked));
      recordAudit("الغرامات", "غير متاحة — لم يبدأ الاشتقاق.");
      return;
    }
    if (!currentShade || !targetLevel || !targetReflection || greyPercentage === null || porosity === "UNKNOWN") {
      const blocked: EmployeeInputResult = {
        status: "BLOCKED - NO VALID DERIVATION", formula: null,
        mixingRatio: null,
        oxidantGrams: null,
        explanation: ["أكملي الحقول الأربعة وحددي المسامية ونسبة الشيب قبل طلب النتيجة."],
        approvedForFormulaExecution: false,
      };
      setResult(blocked);
      recordAudit("المدخلات", "مدخلات غير مكتملة؛ لم يبدأ اشتقاق الخلطة.");
      recordAudit("الخلطة المشتقة", describeSalonTrialFormula(blocked));
      recordAudit("الغرامات", "غير متاحة — لا يوجد اشتقاق صالح.");
      return;
    }
    const parsedWeight = weight.trim() === "" ? null : Number(weight);
    const inputSummary = [
      `تاريخ الشعر: ${hairHistory === "NATURAL" ? "طبيعي، بدون صبغة أو سحب لون" : hairHistory === "PREVIOUSLY_COLORED" ? "مصبوغ سابقاً" : "مسحوب أو مفتّح سابقاً"}`,
      `الشعر الحالي: ${currentShade}`,
      `الهدف: ${targetLevel}`,
      `انعكاس الكتالوج المختار: ${targetReflection}`,
      `الشيب: ${greyPercentage}%`,
      `المسامية: ${porosity}`,
      `الوزن المدخل: ${parsedWeight === null ? "غير محدد" : `${parsedWeight} غ`}`,
    ].join(" · ");
    const derived = deriveEmployeeInput({
      hairHistory, currentShadeCode: currentShade, targetLevel, targetReflection, greyPercentage, porosity,
    }, parsedWeight);
    setResult(derived);
    recordAudit("المدخلات", inputSummary);
    recordAudit("الخلطة المشتقة", describeSalonTrialFormula(derived));
    recordAudit("الغرامات", derived.formula
      ? derived.formula.map((component) => `${component.code}: ${component.grams === null ? "لم يُحوّل" : `${component.grams} غ`}`).join(" · ")
      : "غير متاحة — الاشتقاق محجوب؛ لم يتم تحويل 60 غ أو أي وزن آخر إلى مكونات.");
  }

  function clearResult<T>(setter: (value: T) => void, value: T) {
    setter(value);
    setResult(null);
  }

  function recordTimerStatus(event: {
    status: ProcessingTimerStatus;
    remainingSeconds: number;
    checkAcknowledged: boolean;
  }) {
    recordAudit("المؤقت", describeSalonTrialTimer(event.status, event.remainingSeconds, event.checkAcknowledged));
  }

  return <section className="employee-input-view" dir="rtl">
    <header className="employee-input-intro">
      <span className="eyebrow">ELGON · MODA&STYLING</span>
      <h2>إدخال الموظفة</h2>
      <p>اختاري الأكواد من الكتالوج فقط. لا يتم حفظ هذه المدخلات تلقائياً.</p>
    </header>
    <EmployeeInputFields
      hairHistory={hairHistory}
      currentShade={currentShade} targetLevel={targetLevel} targetReflection={targetReflection}
      greyPercentage={greyPercentage} porosity={porosity} weight={weight}
      onHairHistory={(value) => clearResult(setHairHistory, value)}
      onCurrentShade={(value) => clearResult(setCurrentShade, value)}
      onTargetLevel={(value) => clearResult(setTargetLevel, value)}
      onTargetReflection={(value) => clearResult(setTargetReflection, value)}
      onGreyPercentage={(value) => clearResult(setGreyPercentage, value)}
      onPorosity={(value) => clearResult(setPorosity, value)}
      onWeight={(value) => clearResult(setWeight, value)}
    />
    <button type="button" className="primary-button employee-calculate" onClick={calculate}>عرض النتيجة</button>
    <EmployeeFormulaResult result={result} />
    {result?.status !== "NEEDS LIGHTENING ASSESSMENT" && <section className="employee-timer-panel">
      <div><h3>مؤقت الصبغة</h3><p>مؤقت يدوي مدته 35 دقيقة حسب طلب الموظفة، وليس توصية بزمن المعالجة.</p></div>
      <ProcessingTimer
        durationMinutes={35}
        checkAfterMinutes={17.5}
        checkMessage="منتصف الوقت"
        startLabel="داي انحط"
        autoResumeAfterCheck
        onStatusChange={recordTimerStatus}
      />
    </section>}
    <section className="salon-trial-audit" data-testid="salon-trial-audit" aria-label="سجل تجربة الصالون">
      <div className="salon-trial-audit-heading">
        <h3>سجل تجربة الصالون</h3>
        <span>جلسة محلية مؤقتة</span>
      </div>
      <p>يسجل المدخلات والاشتقاق والغرامات وحالات المؤقت داخل هذه الجلسة فقط؛ لا يُرسل إلى الخادم ولا يُحفظ بعد إغلاق الصفحة.</p>
      {auditEntries.length === 0
        ? <p className="employee-result-empty">ستظهر خطوات التجربة هنا بعد عرض النتيجة وتشغيل المؤقت.</p>
        : <ol>{auditEntries.map((entry, index) => <li key={`${entry.at}-${index}`}>
          <time dateTime={entry.at}>{entry.at}</time>
          <strong>{entry.event}</strong>
          <span>{entry.detail}</span>
        </li>)}</ol>}
    </section>
  </section>;
}
