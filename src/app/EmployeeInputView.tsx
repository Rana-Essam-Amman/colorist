import { useEffect, useState } from "react";
import TargetProfileCandidateSimulation from "./TargetProfileCandidateSimulation.js";
import EmployeeInputFields, { type EmployeeRegionFormValues } from "./EmployeeInputFields.js";
import EmployeeFourZonePanel from "./EmployeeFourZonePanel.js";
import EmployeeFormulaResult from "./EmployeeFormulaResult.js";
import ProcessingTimer from "./ProcessingTimer.js";
import { deriveEmployeeInput, deriveEmployeeInputZones, type EmployeeHairCondition, type EmployeeCorrectorReinforcement, type EmployeeServiceType, type EmployeeZeroZeroUse, type EmployeeInputResult, type EmployeeInputZonesResult } from "./employee-input-model.js";
import { deriveEmployeeMultiZoneInput, type EmployeeMultiZoneResult } from "./employee-input-multi-zone.js";
import { targetLevelOptions, targetReflectionOptionsForLevel } from "./employee-input-catalog.js";
import { employeeInputAuditLabel, employeeInputStatusLabel } from "./employee-input-result.js";
import type { HairPorosity } from "../domain/formula/chemical-brain.js";
import type { UnwantedReflection, UnwantedReflectionSeverity } from "../domain/formula/corrector-policy.js";
import { describeSalonTrialFormula, describeSalonTrialTimer, type SalonTrialAuditEntry } from "./salon-trial-audit.js";
import type { ProcessingTimerStatus } from "../domain/timer/processing-timer.js";

function employeeCheckpointNote(result: EmployeeInputResult, hairCondition: EmployeeHairCondition): string {
  if (hairCondition !== "HEALTHY" && result.processingTimeMin !== null &&
      result.processingTimeMax !== null && result.processingCheckpointMinutes === result.processingTimeMin &&
      result.processingTimeMax > result.processingTimeMin) {
    return " · هذه نقطة الحد الأدنى؛ إذا الشيب ما تغطى والشعر متحمل كمّلي للحد الأعلى";
  }
  return " لأن الشيب عنيد";
}

function employeeLighteningEnhancementOxidantBreakdown(
  result: EmployeeInputResult,
  zeroZeroUse: EmployeeZeroZeroUse,
): string | null {
  if (zeroZeroUse !== "LIGHTENING_ENHANCEMENT" || !result.formula ||
      result.oxidantGrams === null || result.oxidantVolume === null) return null;
  const zeroZeroGrams = result.formula.find((part) => part.code === "0/0")?.grams;
  if (zeroZeroGrams === null || zeroZeroGrams === undefined) return null;
  const originalColourGrams = result.formula
    .filter((part) => part.code !== "0/0")
    .reduce((sum, part) => sum + (part.grams ?? 0), 0);
  const originalOxidantGrams = Number(originalColourGrams.toFixed(1));
  const zeroZeroOxidantGrams = Number((zeroZeroGrams * 2).toFixed(1));
  const calculatedTotal = Number((originalOxidantGrams + zeroZeroOxidantGrams).toFixed(1));
  if (Math.abs(calculatedTotal - result.oxidantGrams) > 0.05) return null;
  return `تفصيل الأكسجين (${result.oxidantVolume} Vol): للخلطة الأصلية ${originalOxidantGrams} غ (1:1) + لـ0/0 ${zeroZeroOxidantGrams} غ (1:2) = ${result.oxidantGrams} غ.`;
}

function employeeFacingExplanation(line: string): string {
  return employeeInputAuditLabel(line);
}

function employeeFacingResult(result: EmployeeInputResult | null): EmployeeInputResult | null {
  if (!result) return null;
  return {
    ...result,
    formula: result.formula?.map((part) => ({ ...part, explanation: employeeFacingExplanation(part.explanation) })) ?? null,
    explanation: result.explanation.map(employeeFacingExplanation).filter((line) => line.length > 0),
  };
}

const emptyRegion: EmployeeRegionFormValues = { hairHistory: "", currentShade: "", greyPercentage: null, greyCoverageStrategy: undefined, unwantedReflection: undefined, unwantedReflectionSeverity: undefined, porosity: "UNKNOWN", weight: "", stubbornGrey: false, hairCondition: "HEALTHY", longHairDilution: false, zeroZeroUse: "NONE" };
function EmployeePlanTimers({ result, region, serviceType, onStatusChange }: {
  result: EmployeeInputResult;
  region: string;
  serviceType: "DYE" | "TONER" | "CHROMA";
  onStatusChange?: (event: { status: ProcessingTimerStatus; remainingSeconds: number; checkAcknowledged: boolean }) => void;
}) {
  const [fillFinished, setFillFinished] = useState(false);
  useEffect(() => setFillFinished(false), [result.repigmentationStep]);
  const fillStep = result.repigmentationStep;
  if (!fillStep) {
    const checkpointMinutes = result.processingCheckpointMinutes ?? result.processingTimeMin ?? 20;
    const maximumMinutes = result.processingTimeMax ?? checkpointMinutes;
    return <>
      <p>نقطة الفحص: {checkpointMinutes} دقيقة · الحد الأقصى: {maximumMinutes} دقيقة.</p>
      <ProcessingTimer durationMinutes={maximumMinutes}
        checkAfterMinutes={checkpointMinutes} checkMessage={region}
        startLabel={serviceType === "TONER" ? `انحط التونر ${region}` : serviceType === "CHROMA" ? `انحطت الكروما ${region}` : `تم وضع الصبغة - ${region}`} autoResumeAfterCheck
        {...(onStatusChange ? { onStatusChange } : {})} />
    </>;
  }
  return <div className="employee-repigmentation-timers">
    <section aria-label={`مؤقت إعادة التصبغ - ${region}`}>
      <h4>مؤقت إعادة التصبغ - {region}</h4>
      <ProcessingTimer durationMinutes={20} checkAfterMinutes={20}
        checkMessage={`إعادة التصبغ - ${region}`}
        startLabel={`انحطت حشوة إعادة التصبغ - ${region}`}
        onStatusChange={(event) => {
          onStatusChange?.(event);
          if (event.status === "finished") setFillFinished(true);
        }} />
    </section>
    {fillFinished && <section aria-label={`مؤقت اللون الهدف - ${region}`}>
      <h4>مؤقت اللون الهدف - {region}</h4>
      <ProcessingTimer durationMinutes={20} checkAfterMinutes={20}
        checkMessage={`اللون الهدف - ${region}`}
        startLabel={`انحط اللون الهدف - ${region}`}
        autoResumeAfterCheck {...(onStatusChange ? { onStatusChange } : {})} />
    </section>}
  </div>;
}

function EmployeeRepigmentationDetails({ result }: { result: EmployeeInputResult | null }) {
  const step = result?.repigmentationStep;
  if (!step) return null;
  return <section className="employee-repigmentation-plan" aria-label="خطة إعادة التصبغ">
    <h3>خطوة 1: إعادة تصبغ</h3>
    <ul className="employee-formula-list">
      {step.formula.map((part) => <li key={part.code}>
        <div><b dir="ltr">{part.code}</b><span>{employeeFacingExplanation(part.explanation)}</span></div>
        <strong>{part.grams?.toLocaleString("en-US", { maximumFractionDigits: 6 })} غ</strong>
      </li>)}
    </ul>
    <p>الأكسجين للحشوة: {step.oxidantVolume} Vol، {step.oxidantGrams} غرام.</p>
    <p>وقت إعادة التصبغ: 20 دقيقة.</p>
    <p>المدة الإجمالية للخطة: {result.totalProcessingMinutes ?? 40} دقيقة · نقطة الشطف بعد 20 دقيقة.</p>
    <p>بعدها اشطفي وجففي بالمنشفة.</p>
    <h3>خطوة 2: اللون الهدف</h3>
  </section>;
}


export default function EmployeeInputView() {
  const [mode, setMode] = useState<"SINGLE" | "ROOTS_LENGTHS">("SINGLE");
  const [fourZones, setFourZones] = useState(true);
  const [serviceType, setServiceType] = useState<EmployeeServiceType>("DYE");
  const [serviceIntent, setServiceIntent] = useState<"DYE_LIFT_LOWLIGHT" | undefined>(undefined);
  const [lengthsServiceType, setLengthsServiceType] = useState<"DYE" | "TONER" | "CHROMA">("DYE");
  const [lengthsTargetLevel, setLengthsTargetLevel] = useState("");
  const [lengthsTargetReflection, setLengthsTargetReflection] = useState("");
  const [hairHistory, setHairHistory] = useState<"" | "NATURAL" | "PREVIOUSLY_COLORED" | "PREVIOUSLY_LIGHTENED">("");
  const [currentShade, setCurrentShade] = useState("");
  const [targetLevel, setTargetLevel] = useState("");
  const [targetReflection, setTargetReflection] = useState("");
  const [greyPercentage, setGreyPercentage] = useState<number | null>(null);
  const [greyCoverageStrategy, setGreyCoverageStrategy] = useState<"FULL_COVERAGE" | "GREY_BLENDING" | undefined>(undefined);
  const [unwantedReflection, setUnwantedReflection] = useState<UnwantedReflection | undefined>(undefined);
  const [unwantedReflectionSeverity, setUnwantedReflectionSeverity] = useState<UnwantedReflectionSeverity | undefined>(undefined);
  const [porosity, setPorosity] = useState<HairPorosity>("UNKNOWN");
  const [weight, setWeight] = useState("");
  const [stubbornGrey, setStubbornGrey] = useState(false);
  const [hairCondition, setHairCondition] = useState<EmployeeHairCondition>("HEALTHY");
  const [longHairDilution, setLongHairDilution] = useState(false);
  const [correctorReinforcement, setCorrectorReinforcement] = useState<EmployeeCorrectorReinforcement>("NONE");
  const [zeroZeroUse, setZeroZeroUse] = useState<EmployeeZeroZeroUse>("NONE");
  const [zeroZeroRemovalStrength, setZeroZeroRemovalStrength] = useState<"LIGHT" | "STRONG">("LIGHT");
  const [strandTestAccepted, setStrandTestAccepted] = useState(false);
  const [colourRemovalAssessmentPending, setColourRemovalAssessmentPending] = useState(false);
  const [result, setResult] = useState<EmployeeInputResult | null>(null);
  const [roots, setRoots] = useState<EmployeeRegionFormValues>(emptyRegion);
  const [lengths, setLengths] = useState<EmployeeRegionFormValues>(emptyRegion);
  const [zonesResult, setZonesResult] = useState<EmployeeInputZonesResult | null>(null);
  const [multiZoneResult, setMultiZoneResult] = useState<EmployeeMultiZoneResult | null>(null);
  const [auditEntries, setAuditEntries] = useState<SalonTrialAuditEntry[]>([]);

  useEffect(() => {
    if (serviceType !== "CHROMA" && serviceType !== "FANTASY_PASTEL" && serviceType !== "TONE_ON_TONE_STRANDS" && serviceType !== "ZERO_ZERO_COLOUR_REMOVAL" && targetLevel && !targetLevelOptions.includes(targetLevel)) {
      setTargetLevel(""); setTargetReflection(""); setResult(null); setZonesResult(null); setMultiZoneResult(null);
    }
  }, [targetLevel, serviceType]);

  function recordAudit(event: string, detail: string) {
    setAuditEntries((current) => [...current, { at: new Date().toISOString(), event, detail }]);
  }
  function changeMode(next: "SINGLE" | "ROOTS_LENGTHS") {
    if (serviceType === "CLEAR_GLOSS" || serviceType === "FANTASY_PASTEL" || serviceType === "TONE_ON_TONE_STRANDS" || serviceType === "ZERO_ZERO_COLOUR_REMOVAL") next = "SINGLE";
    if (next === "ROOTS_LENGTHS") setServiceIntent(undefined);
    if (next === "ROOTS_LENGTHS" && mode !== "ROOTS_LENGTHS") {
      const initial: EmployeeRegionFormValues = { hairHistory, currentShade, greyPercentage, greyCoverageStrategy, porosity, weight, stubbornGrey: stubbornGrey === true, hairCondition, longHairDilution, zeroZeroUse };
      setUnwantedReflection(undefined); setUnwantedReflectionSeverity(undefined);
      setRoots(initial); setLengths(emptyRegion);
    }
    setMode(next); setResult(null); setZonesResult(null); setMultiZoneResult(null);
  }
  function changeServiceType(next: EmployeeServiceType) {
    const completedRemoval = serviceType === "ZERO_ZERO_COLOUR_REMOVAL" &&
      next !== "ZERO_ZERO_COLOUR_REMOVAL" && result?.formula !== null && result?.formula !== undefined;
    if (completedRemoval) {
      setColourRemovalAssessmentPending(true);
      setHairHistory("");
      setCurrentShade("");
      setGreyPercentage(null);
      setPorosity("UNKNOWN");
      setHairCondition("HEALTHY");
    }
    setServiceType(next);
    if (next !== "DYE") {
      setServiceIntent(undefined);
      setRoots((current) => ({ ...current, serviceIntent: undefined }));
      setLengths((current) => ({ ...current, serviceIntent: undefined }));
    }
    setUnwantedReflection(undefined); setUnwantedReflectionSeverity(undefined);
    setRoots((current) => ({ ...current, unwantedReflection: undefined, unwantedReflectionSeverity: undefined }));
    setLengths((current) => ({ ...current, unwantedReflection: undefined, unwantedReflectionSeverity: undefined }));
    if (next === "CLEAR_GLOSS" || next === "FANTASY_PASTEL" || next === "TONE_ON_TONE_STRANDS" || next === "ZERO_ZERO_COLOUR_REMOVAL") setMode("SINGLE");
    if (next === "TONER") setTargetLevel("10");
    else if (next === "CHROMA") setTargetLevel("CHROMA");
    else setTargetLevel("");
    setTargetReflection("");
    setResult(null); setZonesResult(null); setMultiZoneResult(null);
  }
  function changeLengthsServiceType(next: "DYE" | "TONER" | "CHROMA") {
    setLengthsServiceType(next);
    if (next !== "DYE") setLengths((current) => ({ ...current, serviceIntent: undefined, unwantedReflection: undefined, unwantedReflectionSeverity: undefined }));
    if (next === "TONER") { setLengthsTargetLevel("10"); setLengthsTargetReflection("/105"); }
    else if (next === "CHROMA") { setLengthsTargetLevel("CHROMA"); setLengthsTargetReflection("901"); }
    else {
      const options = targetReflectionOptionsForLevel(targetLevel);
      setLengthsTargetLevel(targetLevel);
      setLengthsTargetReflection(options.some((option) => option.value === targetReflection) ? targetReflection : options[0]?.value ?? "");
    }
    setZonesResult(null); setMultiZoneResult(null);
  }
  function calculateSingle() {
    setZonesResult(null); setMultiZoneResult(null);
    const clearGloss = serviceType === "CLEAR_GLOSS";
    const fantasyPastel = serviceType === "FANTASY_PASTEL";
    const toneOnTone = serviceType === "TONE_ON_TONE_STRANDS";
    const zeroZeroRemoval = serviceType === "ZERO_ZERO_COLOUR_REMOVAL";
    const standaloneService = clearGloss || fantasyPastel || toneOnTone || zeroZeroRemoval;
    const postRemovalDiagnosisComplete = strandTestAccepted && Boolean(hairHistory) &&
      Boolean(currentShade) && greyPercentage !== null && porosity !== "UNKNOWN";
    if (colourRemovalAssessmentPending && !postRemovalDiagnosisComplete && !zeroZeroRemoval) {
      const pending = deriveEmployeeInput({
        serviceType, hairHistory, currentShadeCode: currentShade, targetLevel, targetReflection,
        greyPercentage, porosity, hairCondition, colourRemovalAssessmentPending: true,
      }, null);
      setResult(pending);
      recordAudit("حجب بعد إزالة اللون", pending.explanation.join(" "));
      recordAudit("الخلطة المشتقة", describeSalonTrialFormula(pending));
      recordAudit("الغرامات", "غير متاحة — يلزم فحص الخصلة وإعادة التشخيص.");
      return;
    }
    if (colourRemovalAssessmentPending && postRemovalDiagnosisComplete) setColourRemovalAssessmentPending(false);
    const routedLiftLowlight = serviceType === "DYE" && serviceIntent === "DYE_LIFT_LOWLIGHT";
    if (!routedLiftLowlight && (!hairHistory || !currentShade || (!standaloneService && (!targetLevel || !targetReflection)) ||
        ((fantasyPastel || toneOnTone) && (!targetLevel || !targetReflection)) || greyPercentage === null ||
        (!standaloneService && porosity === "UNKNOWN"))) {
      const blocked: EmployeeInputResult = {
        status: "BLOCKED - NO VALID DERIVATION", formula: null, mixingRatio: null, oxidantGrams: null,
        oxidantVolume: null, processingTimeMin: null, processingTimeMax: null, processingCheckpointMinutes: null,
        explanation: [!hairHistory ? "اختيار تاريخ الشعر مطلوب قبل اشتقاق التركيبة." : "أكملي الحقول الأربعة وحددي المسامية ونسبة الشيب قبل طلب النتيجة."],
        approvedForFormulaExecution: false,
        developerGramsConfirmed: null,
      };
      setResult(blocked); recordAudit("المدخلات", "مدخلات غير مكتملة؛ لم يبدأ اشتقاق الخلطة.");
      recordAudit("الخلطة المشتقة", describeSalonTrialFormula(blocked)); recordAudit("الغرامات", "غير متاحة — لا يوجد اشتقاق صالح.");
      return;
    }
    const parsedWeight = weight.trim() === "" ? null : Number(weight);
    const inputSummary = zeroZeroRemoval
      ? [`الخدمة: إزالة لون 0/0`, `تاريخ الشعر: ${hairHistory}`, `المستوى الحالي: ${currentShade}`, `حالة الشعر: ${hairCondition}`, `الشيب: ${greyPercentage}%`, `المسامية: ${porosity}`, `القوة: ${zeroZeroRemovalStrength}`, `خصلة الاختبار مقبولة: ${strandTestAccepted}`, `وزن 0/0 قبل الأكسجين: ${weight}`].join(" · ")
      : toneOnTone
      ? [`الخدمة: خصل tone-on-tone 0/0`, `تاريخ الشعر: ${hairHistory}`, `المستوى الحالي: ${currentShade}`, `درجة الخصل: ${targetReflection}`, `قوة الخصل: ${targetLevel}`, `حالة الشعر: ${hairCondition}`, `الشيب: ${greyPercentage}%`, `المسامية: ${porosity}`, `وزن اللون الكلي قبل الأكسجين: ${weight}`].join(" · ")
      : fantasyPastel
      ? [`الخدمة: فانتازيا باستيل 0/0`, `تاريخ الشعر: ${hairHistory}`, `المستوى الحالي: ${currentShade}`, `درجة الفانتازيا: ${targetReflection}`, `قوة الباستيل: ${targetLevel}`, `حالة الشعر: ${hairCondition}`, `الشيب: ${greyPercentage}%`, `المسامية: ${porosity}`, `وزن اللون الكلي قبل الأكسجين: ${weight}`].join(" · ")
      : clearGloss
      ? [`الخدمة: غلوس شفاف 0/0`, `تاريخ الشعر: ${hairHistory}`, `المستوى الحالي: ${currentShade}`, `حالة الشعر: ${hairCondition}`, `الشيب: ${greyPercentage}%`, `المسامية: ${porosity}`, `وزن 0/0: ${parsedWeight === null ? "غير محدد" : `${parsedWeight} غ`}`].join(" · ")
      : [
        `تاريخ الشعر: ${hairHistory}`, `الشعر الحالي: ${currentShade}`, `الهدف: ${targetLevel}`,
        `انعكاس/كود الهدف من الكتالوج: ${targetReflection}`, `تقوية الانعكاس: ${correctorReinforcement}`, `حالة الشعر: ${hairCondition}`, `الشيب: ${greyPercentage}%`, `الشيب العنيد: ${stubbornGrey ? "نعم" : "لا"}`, `المسامية: ${porosity}`,
        `الوزن المدخل: ${parsedWeight === null ? "غير محدد" : `${parsedWeight} غ`}`,
      ].join(" · ");
    const derived = deriveEmployeeInput({ serviceType, serviceIntent, longHairDilution, hairHistory, currentShadeCode: currentShade, targetLevel, targetReflection, greyPercentage, greyCoverageStrategy, unwantedReflection, unwantedReflectionSeverity, porosity, stubbornGrey, hairCondition, correctorReinforcement, zeroZeroUse, zeroZeroRemovalStrength, strandTestAccepted, colourRemovalAssessmentPending: colourRemovalAssessmentPending && !postRemovalDiagnosisComplete }, parsedWeight);
    setResult(derived); recordAudit("المدخلات", inputSummary); recordAudit("الخلطة المشتقة", describeSalonTrialFormula(derived));
    recordAudit("الغرامات", derived.formula ? derived.formula.map((part) => `${part.code}: ${part.grams === null ? "لم يُحوّل" : `${part.grams} غ`}`).join(" · ") : "غير متاحة — الاشتقاق محجوب؛ لم يتم تحويل الوزن إلى مكونات.");
  }
  function toZoneValues(region: EmployeeRegionFormValues) {
    return { hairHistory: region.hairHistory, currentShadeCode: region.currentShade, greyPercentage: region.greyPercentage,
      greyCoverageStrategy: region.greyCoverageStrategy, unwantedReflection: region.unwantedReflection, unwantedReflectionSeverity: region.unwantedReflectionSeverity,
      porosity: region.porosity, stubbornGrey: region.stubbornGrey === true, hairCondition: region.hairCondition, longHairDilution: region.longHairDilution,
      zeroZeroUse: region.zeroZeroUse, serviceIntent: region.serviceIntent, weight: region.weight.trim() === "" ? null : Number(region.weight) };
  }
  function calculateZones() {
    if (serviceType === "DYE" && lengthsServiceType === "DYE" &&
        (roots.serviceIntent != null || lengths.serviceIntent != null)) {
      const derived = deriveEmployeeMultiZoneInput([
        { ...toZoneValues(roots), zoneId: "roots", serviceType: "DYE", targetLevel, targetReflection, serviceIntent: roots.serviceIntent, correctorReinforcement },
        { ...toZoneValues(lengths), zoneId: "mid-lengths", serviceType: "DYE", targetLevel, targetReflection, serviceIntent: lengths.serviceIntent, correctorReinforcement },
      ]);
      setMultiZoneResult(derived); setZonesResult(null); setResult(null);
      for (const zone of derived.zones) {
        recordAudit(`قرار ${zone.label}`, `${zone.status} · ${zone.reason ?? ""} · ${zone.nextStep ?? ""}`);
        if (zone.status === "solver_routed") {
          recordAudit(`خلطة ${zone.label}`, zone.components?.map((part) => `${part.code}: ${part.grams === null ? "كسور فقط" : `${part.grams} غ`}`).join(" · ") ?? "غير متاحة");
        }
      }
      recordAudit("مجاميع المناطق", `${derived.totals.status} · الصبغة: ${derived.totals.dyeGrams ?? "غير متاحة"} غ · Developer: ${derived.totals.developerGramsProvisional ?? "غير محسوب"} غ`);
    } else {
      const derived = deriveEmployeeInputZones({
        serviceType, targetLevel, targetReflection, lengthsServiceType,
        lengthsTargetLevel: lengthsServiceType === "DYE" ? targetLevel : lengthsTargetLevel || targetLevel,
        lengthsTargetReflection: lengthsServiceType === "DYE" ? targetReflection : lengthsTargetReflection || targetReflection,
        correctorReinforcement,
      }, toZoneValues(roots), toZoneValues(lengths));
      setZonesResult(derived); setMultiZoneResult(null); setResult(null);
      if (derived.executionReady) {
        recordAudit("خلطة الجذور", describeSalonTrialFormula(derived.roots));
        recordAudit("خلطة الأطوال", describeSalonTrialFormula(derived.lengths));
        recordAudit("خطة التطبيق", derived.applicationInstruction ?? "");
      } else {
        recordAudit("حجب التنفيذ", derived.blockedZones.map((block) => `${block.zone}: ${block.status} — ${block.explanation.join(" ")}`).join(" · "));
      }
    }
    recordAudit("مدخلات الجذور", `الحالي: ${roots.currentShade} · التاريخ: ${roots.hairHistory} · الحالة: ${roots.hairCondition} · الشيب: ${roots.greyPercentage ?? "غير محدد"} · المسامية: ${roots.porosity} · الوزن: ${roots.weight || "غير محدد"} غ`);
    recordAudit("مدخلات الأطوال", `الحالي: ${lengths.currentShade} · التاريخ: ${lengths.hairHistory} · الحالة: ${lengths.hairCondition} · الشيب: ${lengths.greyPercentage ?? "غير محدد"} · المسامية: ${lengths.porosity} · الوزن: ${lengths.weight || "غير محدد"} غ`);
  }
  function clearSingleResult<T>(setter: (value: T) => void, value: T) {
    setter(value); setResult(null); setZonesResult(null); setMultiZoneResult(null);
  }
  function recordTimerStatus(event: { status: ProcessingTimerStatus; remainingSeconds: number; checkAcknowledged: boolean }) {
    recordAudit("المؤقت", describeSalonTrialTimer(event.status, event.remainingSeconds, event.checkAcknowledged));
  }
  function recordZoneTimerStatus(zone: "الجذور" | "الأطوال", event: { status: ProcessingTimerStatus; remainingSeconds: number; checkAcknowledged: boolean }) {
    recordAudit(`مؤقت ${zone}`, describeSalonTrialTimer(event.status, event.remainingSeconds, event.checkAcknowledged));
  }

  return <section className="employee-input-view" dir="rtl">
    <header className="employee-input-intro"><span className="eyebrow">{serviceType === "CLEAR_GLOSS" || serviceType === "FANTASY_PASTEL" || serviceType === "TONE_ON_TONE_STRANDS" || serviceType === "ZERO_ZERO_COLOUR_REMOVAL" ? "خدمة صالون" : "ELGON · MODA&STYLING"}</span><h2>إدخال الموظفة</h2>
      <p>اختاري الأكواد من الكتالوج فقط. لا يتم حفظ هذه المدخلات تلقائياً.</p></header>
    {serviceType === "DYE" && <TargetProfileCandidateSimulation />}
    <div className="employee-mode-switch" role="group" aria-label="نمط إدخال المناطق">
      <button type="button" aria-pressed={!fourZones} onClick={() => setFourZones(false)}>النموذج الحالي</button>
      <button type="button" aria-pressed={fourZones} onClick={() => setFourZones(true)}>المناطق الأربع</button>
    </div>
    {fourZones ? <EmployeeFourZonePanel /> : <>
    <EmployeeInputFields mode={mode} onMode={changeMode} serviceType={serviceType} onServiceType={changeServiceType} serviceIntent={serviceIntent} onServiceIntent={(value) => { setServiceIntent(value); setResult(null); setZonesResult(null); setMultiZoneResult(null); }}
      hairHistory={hairHistory} onHairHistory={(v) => clearSingleResult(setHairHistory, v)}
      currentShade={currentShade} targetLevel={targetLevel} targetReflection={targetReflection}
      greyPercentage={greyPercentage} greyCoverageStrategy={greyCoverageStrategy} onGreyCoverageStrategy={(v) => clearSingleResult(setGreyCoverageStrategy, v)} unwantedReflection={unwantedReflection} unwantedReflectionSeverity={unwantedReflectionSeverity} onUnwantedReflection={(v) => clearSingleResult(setUnwantedReflection, v)} onUnwantedReflectionSeverity={(v) => clearSingleResult(setUnwantedReflectionSeverity, v)} porosity={porosity} weight={weight} stubbornGrey={stubbornGrey} onStubbornGrey={(v) => clearSingleResult(setStubbornGrey, v)}
      hairCondition={hairCondition} onHairCondition={(v) => clearSingleResult(setHairCondition, v)}
      longHairDilution={longHairDilution} onLongHairDilution={(v) => clearSingleResult(setLongHairDilution, v)}
      zeroZeroUse={zeroZeroUse} onZeroZeroUse={(v) => clearSingleResult(setZeroZeroUse, v)}
      zeroZeroRemovalStrength={zeroZeroRemovalStrength} onZeroZeroRemovalStrength={(v) => clearSingleResult(setZeroZeroRemovalStrength, v)}
      strandTestAccepted={strandTestAccepted} onStrandTestAccepted={(v) => clearSingleResult(setStrandTestAccepted, v)}
      correctorReinforcement={correctorReinforcement} onCorrectorReinforcement={(v) => clearSingleResult(setCorrectorReinforcement, v)}
      lengthsServiceType={lengthsServiceType} onLengthsServiceType={changeLengthsServiceType}
      lengthsTargetLevel={lengthsTargetLevel} lengthsTargetReflection={lengthsTargetReflection}
      onLengthsTargetLevel={setLengthsTargetLevel} onLengthsTargetReflection={setLengthsTargetReflection}
      onCurrentShade={(v) => clearSingleResult(setCurrentShade, v)} onTargetLevel={(v) => clearSingleResult(setTargetLevel, v)}
      onTargetReflection={(v) => clearSingleResult(setTargetReflection, v)} onGreyPercentage={(v) => { clearSingleResult(setGreyPercentage, v); if (v === 0) setGreyCoverageStrategy(undefined); }}
      onPorosity={(v) => clearSingleResult(setPorosity, v)} onWeight={(v) => clearSingleResult(setWeight, v)}
      roots={roots} lengths={lengths} onRoots={(v) => { setRoots(v); setZonesResult(null); setMultiZoneResult(null); }}
      onLengths={(v) => { setLengths(v); setZonesResult(null); setMultiZoneResult(null); }} />
    <button type="button" className="primary-button employee-calculate" onClick={mode === "SINGLE" ? calculateSingle : calculateZones}>عرض النتيجة</button>

    {mode === "SINGLE" && serviceType === "FANTASY_PASTEL" && result && <section className="employee-result employee-fantasy-pastel-blocked" aria-label="نتيجة فانتازيا باستيل 0/0" aria-live="polite"><p>{result.explanation.join(" ")}</p></section>}
    {mode === "SINGLE" && serviceType === "TONE_ON_TONE_STRANDS" && result && <>
      {result.formula ? <section className="employee-result employee-tone-on-tone-result" aria-label="نتيجة خصل tone-on-tone 0/0">
        <h3>خصل tone-on-tone 0/0</h3>
        <ul className="employee-formula-list">
          <li><div><b dir="ltr">{result.formula[0]?.code}</b><span>درجة الخصل</span></div><strong>{result.formula[0]?.grams?.toLocaleString("en-US", { maximumFractionDigits: 1 })} غ</strong></li>
          <li><div><b dir="ltr">0/0</b><span>تخفيف درجة الخصل</span></div><strong>{result.formula[1]?.grams?.toLocaleString("en-US", { maximumFractionDigits: 1 })} غ</strong></li>
        </ul>
        <p>مجموع اللون: {result.formula.reduce((sum, part) => sum + (part.grams ?? 0), 0).toLocaleString("en-US", { maximumFractionDigits: 1 })} غرام.</p>
        <p className="employee-oxidant-weight">الأكسجين: 10 Vol، {result.oxidantGrams?.toLocaleString("en-US", { maximumFractionDigits: 1 })} غرام.</p>
        <p>نسبة الخلط: 1:1.</p>
        <p className="employee-processing-time">نقطة الفحص: 20 دقيقة · الحد الأقصى: 30 دقيقة.</p>
        <p>{result.salonNote}</p>
        <section className="employee-timer-panel" aria-label="مؤقت خصل tone-on-tone"><ProcessingTimer durationMinutes={30} checkAfterMinutes={20} checkMessage="خصل tone-on-tone 0/0" startLabel="انحطت خصل tone-on-tone 0/0" autoResumeAfterCheck /></section>
      </section> : <section className="employee-result employee-tone-on-tone-blocked" aria-label="نتيجة خصل tone-on-tone 0/0" aria-live="polite"><p>{result.explanation.join(" ")}</p></section>}
    </>}
    {mode === "SINGLE" && serviceType === "ZERO_ZERO_COLOUR_REMOVAL" && result && <>
      {result.formula ? <section className="employee-result employee-zero-zero-removal-result" aria-label="نتيجة إزالة لون 0/0">
        <h3>إزالة لون 0/0</h3>
        <ul className="employee-formula-list"><li><div><b dir="ltr">0/0</b><span>إزالة اللون الصناعي تدريجياً</span></div><strong>{result.formula[0]?.grams?.toLocaleString("en-US", { maximumFractionDigits: 1 })} غ</strong></li></ul>
        <p>مجموع 0/0: {result.formula[0]?.grams?.toLocaleString("en-US", { maximumFractionDigits: 1 })} غرام.</p>
        <p className="employee-oxidant-weight">الأكسجين: {result.oxidantVolume} Vol، {result.oxidantGrams?.toLocaleString("en-US", { maximumFractionDigits: 1 })} غرام.</p>
        <p>نسبة الخلط: 1:2 (0/0 إلى الأكسجين).</p>
        <p className="employee-processing-time">نقطة الفحص: {result.processingCheckpointMinutes} دقيقة · الحد الأقصى: {result.processingTimeMax} دقيقة.</p>
        <p>{result.salonNote}</p>
        <section className="employee-timer-panel" aria-label="مؤقت إزالة لون 0/0"><ProcessingTimer durationMinutes={result.processingTimeMax ?? 20}
          checkAfterMinutes={result.processingCheckpointMinutes ?? 10} checkMessage="إزالة لون 0/0"
          startLabel="انحطت إزالة لون 0/0" autoResumeAfterCheck /></section>
      </section> : <section className="employee-result employee-zero-zero-removal-blocked" aria-label="نتيجة إزالة لون 0/0" aria-live="polite"><p>{result.explanation.join(" ")}</p></section>}
    </>}
    {mode === "SINGLE" && serviceType === "CLEAR_GLOSS" && result && <section className="employee-result employee-clear-gloss-blocked" aria-label="نتيجة الغلوس الشفاف 0/0" aria-live="polite"><p>{result.explanation.join(" ")}</p></section>}
    {mode === "SINGLE" && serviceType !== "CLEAR_GLOSS" && serviceType !== "FANTASY_PASTEL" && serviceType !== "TONE_ON_TONE_STRANDS" && serviceType !== "ZERO_ZERO_COLOUR_REMOVAL" && <>
      <EmployeeRepigmentationDetails result={result} />
      <EmployeeFormulaResult result={employeeFacingResult(result && result.mixingRatio === "1:1" && result.oxidantVolume !== null ? { ...result, mixingRatio: null } : result)} />
      {result?.salonNote && <p className="employee-processing-time">{result.salonNote}</p>}
      {result?.conditionWarning && <p className="employee-condition-warning">{result.conditionWarning}</p>}
      {result?.formula && result.oxidantVolume !== null && <p className="employee-oxidant-weight">الأكسجين: {result.oxidantVolume} Vol{result.oxidantGrams === null ? "" : `، ${result.oxidantGrams.toLocaleString("en-US", { maximumFractionDigits: 6 })} غرام`}{result.mixingRatio === "1:2" ? " (نسبة 1:2)" : ""}</p>}
      {serviceType === "DYE" && result && employeeLighteningEnhancementOxidantBreakdown(result, zeroZeroUse) && <p className="employee-oxidant-weight">{employeeLighteningEnhancementOxidantBreakdown(result, zeroZeroUse)}</p>}
      {result?.formula && result.processingTimeMin !== null && result.processingTimeMax !== null && <p className="employee-processing-time">وقت المعالجة: {result.processingTimeMin === result.processingTimeMax ? `${result.processingTimeMin} دقيقة` : `${result.processingTimeMin}-${result.processingTimeMax} دقيقة`} · افحصي عند {result.processingCheckpointMinutes ?? result.processingTimeMin} دقيقة{result.mixingRatio === "1:2" && serviceType === "DYE" ? "، وإذا التفتيح ما وصل والشعر وفروة الراس متحملين كمّلي ل60" : ""}{result.stubbornGrey && (greyPercentage ?? 0) > 0 ? employeeCheckpointNote(result, hairCondition) : ""}{result.repigmentationStep ? " · المدة الإجمالية للخطة 40 دقيقة، ونقطة شطف الحشوة عند 20 دقيقة" : ""}</p>}
      {result?.mixingRatio === "1:2" && result.formula && <p className="employee-condition-warning">إذا صار حرقان شديد اشطفي فوراً.</p>}
      {result?.formula && result.processingTimeMin !== null && result.processingTimeMax !== null && result.processingCheckpointMinutes !== null && <section className="employee-timer-panel">
        {result.repigmentationStep
          ? <EmployeePlanTimers result={result} region="المنطقة" serviceType={serviceType} onStatusChange={recordTimerStatus} />
          : <><div><h3>{serviceType === "TONER" ? "مؤقت التونر" : serviceType === "CHROMA" ? "مؤقت الكروما" : "مؤقت الصبغة"}</h3><p>نقطة الفحص: {result.processingCheckpointMinutes} دقيقة · الحد الأقصى: {result.processingTimeMax} دقيقة.</p>{result.mixingRatio === "1:2" && <p>{serviceType === "TONER" ? "المؤقت يبدأ من الحد الأقصى، وبيظهر تنبيه الفحص عند النقطة المحددة حسب المسامية وحالة الشعر." : "المؤقت يبدأ من 60:00؛ افحصي عند 45 دقيقة، والحد الأقصى 60 دقيقة وفق تحمّل الشعر وفروة الرأس."}</p>}</div>
            <ProcessingTimer durationMinutes={result.processingTimeMax ?? result.processingCheckpointMinutes} checkAfterMinutes={result.processingCheckpointMinutes}
              checkMessage={serviceType === "CHROMA" ? "الكروما - المنطقة" : result.mixingRatio === "1:2" ? "المنطقة" : "عند الحد الأدنى لوقت المعالجة"} startLabel={serviceType === "TONER" ? "انحط التونر" : serviceType === "CHROMA" ? "انحطت الكروما" : "تم وضع الصبغة"} autoResumeAfterCheck onStatusChange={recordTimerStatus} /></>}
      </section>}
    </>}

    {mode === "ROOTS_LENGTHS" && multiZoneResult && <section className="employee-zones-outcome" aria-label="نتيجة الجذور والأطوال">
      <h3>نتيجة الجذور والأطوال</h3>
      <div className="employee-zone-results">
        {multiZoneResult.zones.map((zone) => <section className="employee-zone-result-card" key={zone.zoneId} aria-label={`نتيجة ${zone.label}`}>
          <h3>{zone.label}</h3>
          {zone.status === "solver_routed" ? <>
            {zone.components && <ul className="employee-formula-list">
              {zone.components.map((part) => <li key={part.code}>
                <div><b dir="ltr">{part.code}</b><span>{employeeFacingExplanation(part.explanation)}</span></div>
                <strong>{part.grams === null ? "كسور فقط — الوزن غير متاح" : `${part.grams.toLocaleString("en-US", { maximumFractionDigits: 6 })} غ`}</strong>
              </li>)}
            </ul>}
            {zone.repigmentation && <section aria-label={`إعادة التصبغ - ${zone.label}`}>
              <h4>إعادة التصبغ</h4>
              <ul className="employee-formula-list">
                {zone.repigmentation.formula.map((part) => <li key={part.code}>
                  <div><b dir="ltr">{part.code}</b><span>{employeeFacingExplanation(part.explanation)}</span></div>
                  <strong>{part.grams === null ? "الوزن غير متاح" : `${part.grams.toLocaleString("en-US", { maximumFractionDigits: 6 })} غ`}</strong>
                </li>)}
              </ul>
            </section>}
            <p className="employee-oxidant-weight">Developer / الأكسجين: {zone.developerVolume === null ? "غير محدد" : `${zone.developerVolume} Vol`}
              {zone.developerGramsProvisional === null ? " · الغرامات غير متاحة" : ` · ${zone.developerGramsProvisional.toLocaleString("en-US", { maximumFractionDigits: 6 })} غ`}
            </p>
            {zone.timer && <section className="employee-timer-panel" aria-label={`مؤقت ${zone.label}`}>
              <h4>مؤقت {zone.label}</h4>
              <p>نقطة الفحص: {zone.timer.processingCheckpointMinutes} دقيقة · الحد الأقصى: {zone.timer.processingTimeMax} دقيقة.</p>
              <ProcessingTimer durationMinutes={zone.timer.processingTimeMax}
                checkAfterMinutes={zone.timer.processingCheckpointMinutes}
                checkMessage={zone.label}
                startLabel={`تم وضع الصبغة - ${zone.label}`}
                autoResumeAfterCheck
                onStatusChange={(event) => recordZoneTimerStatus(zone.zoneId === "roots" ? "الجذور" : "الأطوال", event)} />
            </section>}
          </> : <section className="employee-zones-blocked" aria-live="polite">
            <p>{zone.status === "consultation_required" ? "تحتاج هذه المنطقة إلى استشارة قبل اشتقاق التركيبة." : zone.status === "blocked" ? "اشتقاق هذه المنطقة محجوب." : "تحتاج هذه المنطقة إلى استكمال التقييم."}</p>
            {zone.reason && <p>{employeeInputAuditLabel(zone.reason)}</p>}
            {zone.nextStep && <p>{employeeInputAuditLabel(zone.nextStep)}</p>}
          </section>}
        </section>)}
      </div>
      <section className="employee-zone-totals" aria-label="مجاميع المناطق">
        <p>حالة المجموع: {multiZoneResult.totals.status === "complete" ? "مكتمل" : multiZoneResult.totals.status === "partial" ? "جزئي" : "غير متاح"}.</p>
        <p>مجموع وزن الصبغة للمناطق الموجهة والموزونة: {multiZoneResult.totals.dyeGrams === null ? "غير متاح" : `${multiZoneResult.totals.dyeGrams.toLocaleString("en-US", { maximumFractionDigits: 6 })} غ`}.</p>
        <p>مجموع Developer المؤقت للمناطق الموجهة والموزونة: {multiZoneResult.totals.developerGramsProvisional === null ? "غير محسوب" : `${multiZoneResult.totals.developerGramsProvisional.toLocaleString("en-US", { maximumFractionDigits: 6 })} غ`}.</p>
        {multiZoneResult.totals.status !== "complete" && <p>المجموع جزئي أو غير متاح؛ المناطق الاستشارية أو المحجوبة أو التي لا تملك وزناً لا تدخل في الجمع.</p>}
        <p>تنفيذ التركيبة والتصدير والطباعة ما زال مغلقاً.</p>
      </section>
    </section>}

    {mode === "ROOTS_LENGTHS" && zonesResult && <section className="employee-zones-outcome" aria-label="نتيجة المنطقتين">
      {!zonesResult.executionReady && <section className="employee-zones-blocked" aria-live="polite">
        <h3>الشغل كله واقف</h3>
        {zonesResult.blockedZones.map((block) => <p key={block.zone}>{block.zone === "الجذور" ? "المشكلة بالجذور" : "المشكلة بالأطوال"}: {employeeInputStatusLabel(block.status)} — {block.explanation.map(employeeInputAuditLabel).join(" ")}</p>)}
      </section>}

      {zonesResult.executionReady && <>
      <div className="employee-zone-results">
        <section className="employee-zone-result-card" aria-label="خلطة الجذور"><h3>خلطة الجذور</h3>
          <EmployeeRepigmentationDetails result={zonesResult.roots} />
          <EmployeeFormulaResult result={employeeFacingResult(zonesResult.roots)} />
          {zonesResult.roots.salonNote && <p className="employee-processing-time">{zonesResult.roots.salonNote}</p>}
          {zonesResult.roots.conditionWarning && <p className="employee-condition-warning">{zonesResult.roots.conditionWarning}</p>}{zonesResult.roots.mixingRatio === "1:2" && <p className="employee-condition-warning">إذا صار حرقان شديد اشطفي فوراً.</p>}
          <p className="employee-oxidant-weight">الأكسجين للجذور: {zonesResult.roots.oxidantVolume} Vol، {zonesResult.roots.oxidantGrams} غرام{zonesResult.roots.mixingRatio === "1:2" ? " (نسبة 1:2)" : ""}</p>
          {employeeLighteningEnhancementOxidantBreakdown(zonesResult.roots, roots.zeroZeroUse) && <p className="employee-oxidant-weight">{employeeLighteningEnhancementOxidantBreakdown(zonesResult.roots, roots.zeroZeroUse)}</p>}
          <p className="employee-processing-time">وقت معالجة الجذور: {zonesResult.roots.processingTimeMin === zonesResult.roots.processingTimeMax ? `${zonesResult.roots.processingTimeMin} دقيقة` : `${zonesResult.roots.processingTimeMin}-${zonesResult.roots.processingTimeMax} دقيقة`} · افحصي عند {zonesResult.roots.processingCheckpointMinutes} دقيقة{zonesResult.roots.mixingRatio === "1:2" && serviceType === "DYE" ? "، وإذا التفتيح ما وصل والشعر وفروة الراس متحملين كمّلي ل60" : ""}{zonesResult.roots.stubbornGrey && (roots.greyPercentage ?? 0) > 0 ? employeeCheckpointNote(zonesResult.roots, roots.hairCondition) : ""}{zonesResult.roots.repigmentationStep ? " · المدة الإجمالية للخطة 40 دقيقة، وشطف الحشوة عند 20 دقيقة" : ""}</p>
        </section>
        <section className="employee-zone-result-card" aria-label="خلطة الأطوال"><h3>خلطة الأطوال</h3>
          <EmployeeRepigmentationDetails result={zonesResult.lengths} />
          <EmployeeFormulaResult result={employeeFacingResult(zonesResult.lengths)} />
          {zonesResult.lengths.salonNote && <p className="employee-processing-time">{zonesResult.lengths.salonNote}</p>}
          {zonesResult.lengths.conditionWarning && <p className="employee-condition-warning">{zonesResult.lengths.conditionWarning}</p>}{zonesResult.lengths.mixingRatio === "1:2" && <p className="employee-condition-warning">إذا صار حرقان شديد اشطفي فوراً.</p>}
          <p className="employee-oxidant-weight">الأكسجين للأطوال: {zonesResult.lengths.oxidantVolume} Vol، {zonesResult.lengths.oxidantGrams} غرام{zonesResult.lengths.mixingRatio === "1:2" ? " (نسبة 1:2)" : ""}</p>
          {employeeLighteningEnhancementOxidantBreakdown(zonesResult.lengths, lengths.zeroZeroUse) && <p className="employee-oxidant-weight">{employeeLighteningEnhancementOxidantBreakdown(zonesResult.lengths, lengths.zeroZeroUse)}</p>}
          <p className="employee-processing-time">وقت معالجة الأطوال: {(serviceType === "TONER" || serviceType === "CHROMA" || lengthsServiceType === "TONER" || lengthsServiceType === "CHROMA") && zonesResult.lengths.processingTimeMin === zonesResult.lengths.processingTimeMax ? `${zonesResult.lengths.processingTimeMin} دقيقة` : `${zonesResult.lengths.processingTimeMin}-${zonesResult.lengths.processingTimeMax} دقيقة`} · افحصي عند {zonesResult.lengths.processingCheckpointMinutes} دقيقة{zonesResult.lengths.mixingRatio === "1:2" && serviceType === "DYE" ? "، وإذا التفتيح ما وصل والشعر وفروة الراس متحملين كمّلي ل60" : ""}{zonesResult.lengths.stubbornGrey && (lengths.greyPercentage ?? 0) > 0 ? employeeCheckpointNote(zonesResult.lengths, lengths.hairCondition) : ""}{zonesResult.lengths.repigmentationStep ? " · المدة الإجمالية للخطة 40 دقيقة، وشطف الحشوة عند 20 دقيقة" : ""}</p>
        </section>
      </div>
      <section className="employee-zone-totals"><p>مجموع وزن الصبغة: {zonesResult.totalDyeGrams} غرام</p>
        <p>مجموع مكونات اللون: {zonesResult.productTotals.map((part) => `${part.code}: ${Number(part.grams.toFixed(1))} غ`).join(" · ")}</p>
        {serviceType === "DYE" && lengthsServiceType !== "DYE"
          ? <p>مجموع الأكسجين حسب القوة: {zonesResult.oxidantTotals.map((part) => `${part.volume} Vol: ${Number(part.grams.toFixed(1))} غ`).join(" · ")}</p>
          : <p>مجموع وزن الأكسجين: {zonesResult.totalOxidantGrams} غرام</p>}<strong>تنبيه: كل خلطة تنخلط بوعاء لحالها.</strong>
      </section>
      <section className="employee-zone-application-plan" aria-label="خطة التطبيق"><h3>خطة التطبيق</h3><p>{zonesResult.applicationInstruction}</p>
        <p>فرق البدء: {zonesResult.staggerMinutes} دقيقة.</p></section>
      <div className="employee-zone-timers">
        <section className="employee-timer-panel" aria-label="مؤقت الجذور"><h3>مؤقت الجذور</h3>
          <EmployeePlanTimers result={zonesResult.roots} region="الجذور" serviceType={serviceType === "CLEAR_GLOSS" || serviceType === "FANTASY_PASTEL" || serviceType === "TONE_ON_TONE_STRANDS" || serviceType === "ZERO_ZERO_COLOUR_REMOVAL" ? "DYE" : serviceType}
            onStatusChange={(event) => recordZoneTimerStatus("الجذور", event)} />
        </section>
        <section className="employee-timer-panel" aria-label="مؤقت الأطوال"><h3>مؤقت الأطوال</h3>
          <EmployeePlanTimers result={zonesResult.lengths} region="الأطوال" serviceType={serviceType === "CLEAR_GLOSS" || serviceType === "FANTASY_PASTEL" || serviceType === "TONE_ON_TONE_STRANDS" || serviceType === "ZERO_ZERO_COLOUR_REMOVAL" ? "DYE" : serviceType === "DYE" ? lengthsServiceType : serviceType}
            onStatusChange={(event) => recordZoneTimerStatus("الأطوال", event)} />
        </section>
      </div>
      </>}
    </section>}

    </>}
    
    <section className="salon-trial-audit" data-testid="salon-trial-audit" aria-label="سجل تجربة الصالون">
      <div className="salon-trial-audit-heading"><h3>سجل تجربة الصالون</h3><span>جلسة محلية مؤقتة</span></div>
      <p>يسجل المدخلات والاشتقاق والغرامات وحالات المؤقت داخل هذه الجلسة فقط؛ لا يُرسل إلى الخادم ولا يُحفظ بعد إغلاق الصفحة.</p>
      {auditEntries.length === 0 ? <p className="employee-result-empty">ستظهر خطوات التجربة هنا بعد عرض النتيجة وتشغيل المؤقت.</p>
        : <ol>{auditEntries.map((entry, index) => <li key={`${entry.at}-${index}`}><time dateTime={entry.at}>{entry.at}</time><strong>{entry.event}</strong><span>{employeeFacingExplanation(entry.detail)}</span></li>)}</ol>}
    </section>
  </section>;
}
