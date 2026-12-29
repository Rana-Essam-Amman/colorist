import { useMemo, useState } from "react";
import { catalogShadeLevel, currentShadeOptions, targetLevelOptions, targetReflectionOptionsForLevel, tonerTargetOptions, chromaTargetOptions } from "./employee-input-catalog.js";
import type { EmployeeServiceType } from "./employee-input-model.js";
import { deriveEmployeeMultiZoneInput, replaceEmployeeMultiZoneResultZone, EMPLOYEE_MULTI_ZONE_ORDER, type EmployeeMultiZoneId, type EmployeeMultiZoneResult } from "./employee-input-multi-zone.js";
import type { EmployeeRegionFormValues } from "./EmployeeInputFields.js";
import ProcessingTimer from "./ProcessingTimer.js";
import type { ProcessingTimerStatus } from "../domain/timer/processing-timer.js";
import { employeeInputAuditLabel } from "./employee-input-result.js";
import EmployeeShadeFamilyTargetField from "./EmployeeShadeFamilyTargetField.js";
import { employeeConsultationTargetAlternatives } from "./employee-input-catalog.js";

const labels: Record<EmployeeMultiZoneId, string> = {
  roots: "الجذور", "mid-lengths": "منتصف الأطوال", ends: "الأطراف", "face-frame": "إطار الوجه",
};
const emptyValues = (): EmployeeRegionFormValues => ({
  hairHistory: "", currentShade: "", greyPercentage: null, porosity: "UNKNOWN", weight: "",
  stubbornGrey: false, hairCondition: "HEALTHY", longHairDilution: false, zeroZeroUse: "NONE",
});
const initialZones: Record<EmployeeMultiZoneId, { enabled: boolean; serviceType: EmployeeServiceType; correctorReinforcement: "NONE" | "LIGHT" | "STRONG"; values: EmployeeRegionFormValues; targetLevel: string; targetReflection: string; targetShadeFamily: string }> = {
  roots: { enabled: true, serviceType: "DYE", correctorReinforcement: "NONE", values: emptyValues(), targetLevel: "", targetReflection: "", targetShadeFamily: "" },
  "mid-lengths": { enabled: false, serviceType: "DYE", correctorReinforcement: "NONE", values: emptyValues(), targetLevel: "", targetReflection: "", targetShadeFamily: "" },
  ends: { enabled: true, serviceType: "DYE", correctorReinforcement: "NONE", values: emptyValues(), targetLevel: "", targetReflection: "", targetShadeFamily: "" },
  "face-frame": { enabled: false, serviceType: "DYE", correctorReinforcement: "NONE", values: emptyValues(), targetLevel: "", targetReflection: "", targetShadeFamily: "" },
};
type ZoneState = Record<EmployeeMultiZoneId, { enabled: boolean; serviceType: EmployeeServiceType; correctorReinforcement: "NONE" | "LIGHT" | "STRONG"; values: EmployeeRegionFormValues; targetLevel: string; targetReflection: string; targetShadeFamily: string }>;


function parseHairHistory(value: string): EmployeeRegionFormValues["hairHistory"] {
  return value === "NATURAL" || value === "PREVIOUSLY_COLORED" || value === "PREVIOUSLY_LIGHTENED" ? value : "";
}
function parseHairCondition(value: string): EmployeeRegionFormValues["hairCondition"] {
  return value === "DRY_OR_SLIGHTLY_DAMAGED" || value === "CLEARLY_DAMAGED" || value === "ELASTIC_OR_BREAKING" ? value : "HEALTHY";
}
function parseUnwantedReflection(value: string): EmployeeRegionFormValues["unwantedReflection"] {
  return value === "NONE" || value === "RED" || value === "ORANGE" || value === "YELLOW" || value === "GREEN" || value === "UNKNOWN" ? value : undefined;
}
function parseZeroZeroUse(value: string): EmployeeRegionFormValues["zeroZeroUse"] {
  return value === "LIGHT_DILUTION" || value === "STRONG_DILUTION" || value === "RESISTANT_GREY" || value === "LIGHTENING_ENHANCEMENT" ? value : "NONE";
}
function parsePorosity(value: string): EmployeeRegionFormValues["porosity"] {
  return value === "LOW" || value === "NORMAL" || value === "HIGH" ? value : "UNKNOWN";
}

function timerLabel(status: ProcessingTimerStatus): string {
  return status;
}

export default function EmployeeFourZonePanel() {
  const [zones, setZones] = useState<ZoneState>(initialZones);
  const [result, setResult] = useState<EmployeeMultiZoneResult | null>(null);
  const [timerStates, setTimerStates] = useState<Record<string, string>>({});
  const activeInputs = useMemo(() => EMPLOYEE_MULTI_ZONE_ORDER.filter((id) => zones[id].enabled).map((zoneId) => {
    const zone = zones[zoneId];
    const value = zone.values;
    return {
      zoneId, serviceType: zone.serviceType, serviceIntent: zone.serviceType === "DYE" ? value.serviceIntent : undefined,
      hairHistory: value.hairHistory, currentShadeCode: value.currentShade,
      targetLevel: zone.targetLevel || null, targetReflection: zone.targetReflection || null,
      greyPercentage: value.greyPercentage, greyCoverageStrategy: value.greyCoverageStrategy, correctorReinforcement: zone.correctorReinforcement,
      unwantedReflection: value.unwantedReflection, unwantedReflectionSeverity: value.unwantedReflectionSeverity,
      porosity: value.porosity, stubbornGrey: value.stubbornGrey, hairCondition: value.hairCondition,
      longHairDilution: value.longHairDilution, zeroZeroUse: value.zeroZeroUse,
      weight: value.weight.trim() === "" ? null : Number(value.weight),
    };
  }), [zones]);

  function updateZone(id: EmployeeMultiZoneId, patch: Partial<ZoneState[EmployeeMultiZoneId]>) {
    setZones((current) => ({ ...current, [id]: { ...current[id], ...patch } }));
    setResult(null);
  }
  function updateValues(id: EmployeeMultiZoneId, patch: Partial<EmployeeRegionFormValues>) {
    setZones((current) => ({ ...current, [id]: { ...current[id], values: { ...current[id].values, ...patch } } }));
    setResult(null);
  }
  function inputsFor(source: ZoneState) {
    return EMPLOYEE_MULTI_ZONE_ORDER.filter((id) => source[id].enabled).map((zoneId) => {
      const zone = source[zoneId];
      const value = zone.values;
      return {
        zoneId, serviceType: zone.serviceType, serviceIntent: zone.serviceType === "DYE" ? value.serviceIntent : undefined,
        hairHistory: value.hairHistory, currentShadeCode: value.currentShade,
        targetLevel: zone.targetLevel || null, targetReflection: zone.targetReflection || null,
        greyPercentage: value.greyPercentage, greyCoverageStrategy: value.greyCoverageStrategy, correctorReinforcement: zone.correctorReinforcement,
        unwantedReflection: value.unwantedReflection, unwantedReflectionSeverity: value.unwantedReflectionSeverity,
        porosity: value.porosity, stubbornGrey: value.stubbornGrey, hairCondition: value.hairCondition,
        longHairDilution: value.longHairDilution, zeroZeroUse: value.zeroZeroUse,
        weight: value.weight.trim() === "" ? null : Number(value.weight),
      };
    });
  }
  function calculate() {
    setResult(deriveEmployeeMultiZoneInput(activeInputs));
    setTimerStates({});
  }
  function applyConsultationAlternative(id: EmployeeMultiZoneId, targetLevel: string) {
    const nextZones: ZoneState = { ...zones, [id]: { ...zones[id], targetLevel } };
    const nextInputs = inputsFor(nextZones);
    const selectedInput = nextInputs.find((input) => input.zoneId === id);
    if (!selectedInput || result === null) return;
    setZones(nextZones);
    const replacement = deriveEmployeeMultiZoneInput([selectedInput]);
    setResult(replaceEmployeeMultiZoneResultZone(result, replacement, nextInputs, id));
    setTimerStates({});
  }
  function consultationAlternativesFor(zoneId: string) {
    const knownZoneId = EMPLOYEE_MULTI_ZONE_ORDER.find((candidate) => candidate === zoneId);
    if (!knownZoneId) return [];
    const zone = zones[knownZoneId];
    const zoneResult = result?.zones.find((candidate) => candidate.zoneId === knownZoneId);
    const currentLevel = catalogShadeLevel(zone.values.currentShade);
    const targetLevel = Number(zone.targetLevel);
    if (zone.serviceType !== "DYE" || zone.values.serviceIntent !== "DYE_LIFT_LOWLIGHT" ||
        zone.values.hairHistory !== "PREVIOUSLY_COLORED" ||
        zoneResult?.reason !== "الصبغة لا ترفع صبغة سابقة." ||
        currentLevel === null || !Number.isFinite(targetLevel) || targetLevel <= currentLevel) return [];
    return employeeConsultationTargetAlternatives(zone.values.currentShade, zone.targetReflection);
  }
  function applyConsultationAlternativeFromResult(zoneId: string, targetLevel: string) {
    const knownZoneId = EMPLOYEE_MULTI_ZONE_ORDER.find((candidate) => candidate === zoneId);
    if (knownZoneId) applyConsultationAlternative(knownZoneId, targetLevel);
  }
  function recordTimer(id: string, event: { status: ProcessingTimerStatus; remainingSeconds: number; checkAcknowledged: boolean }) {
    setTimerStates((current) => ({ ...current, [id]: timerLabel(event.status) }));
  }

  return <section className="employee-four-zone" aria-label="إدخال المناطق الأربع">
    <header><h3>تشخيص المناطق الأربع</h3><p>كل منطقة لها تشخيصها وهدفها ونية خدمتها ووزنها بصورة مستقلة.</p></header>
    <div className="employee-input-regions">
      {EMPLOYEE_MULTI_ZONE_ORDER.map((id) => {
        const zone = zones[id];
        const value = zone.values;
        const reflections = zone.serviceType === "TONER" ? tonerTargetOptions : zone.serviceType === "CHROMA" ? chromaTargetOptions : targetReflectionOptionsForLevel(zone.targetLevel);
        const weightLabel = zone.serviceType === "TONER" ? `وزن التونر ${labels[id]} (غ)` : zone.serviceType === "CHROMA" ? `وزن الكروما ${labels[id]} (غ)` : `وزن صبغة ${labels[id]} (غ)`;
        return <fieldset className="employee-input-region-card" key={id} aria-label={`مدخلات ${labels[id]}`}>
          <legend>{labels[id]}</legend>
          <label className="employee-input-field">
            <input type="checkbox" aria-label={`تفعيل ${labels[id]}`} checked={zone.enabled}
              onChange={(event) => updateZone(id, { enabled: event.target.checked })} />
            تفعيل هذه المنطقة
          </label>
          {zone.enabled && <>
            <label className="employee-input-field">نوع الخدمة - {labels[id]}
              <select aria-label={`نوع الخدمة - ${labels[id]}`} value={zone.serviceType}
                onChange={(event) => {
                  const next = event.target.value === "TONER" ? "TONER" : event.target.value === "CHROMA" ? "CHROMA" : "DYE";
                  updateZone(id, { serviceType: next, targetLevel: next === "TONER" ? "10" : next === "CHROMA" ? "CHROMA" : "", targetReflection: "", targetShadeFamily: "",
                    values: { ...zone.values, serviceIntent: next === "DYE" ? zone.values.serviceIntent : undefined } });
                }}>
                <option value="DYE">صبغة</option><option value="TONER">تونر</option><option value="CHROMA">كروما</option>
              </select>
            </label>
            <label className="employee-input-field">تاريخ الشعر - {labels[id]}
              <select aria-label={`تاريخ الشعر - ${labels[id]}`} value={value.hairHistory}
                onChange={(event) => updateValues(id, { hairHistory: parseHairHistory(event.target.value) })}>
                <option value="">اختاري تاريخ الشعر</option><option value="NATURAL">طبيعي، بدون صبغة أو سحب لون</option>
                <option value="PREVIOUSLY_COLORED">مصبوغ سابقاً</option><option value="PREVIOUSLY_LIGHTENED">مسحوب أو مفتّح سابقاً</option>
              </select>
            </label>
            <label className="employee-input-field">حالة الشعر - {labels[id]}
              <select aria-label={`حالة الشعر - ${labels[id]}`} value={value.hairCondition}
                onChange={(event) => updateValues(id, { hairCondition: parseHairCondition(event.target.value) })}>
                <option value="HEALTHY">سليم</option><option value="DRY_OR_SLIGHTLY_DAMAGED">جاف أو تالف شوي</option>
                <option value="CLEARLY_DAMAGED">تالف واضح</option><option value="ELASTIC_OR_BREAKING">مطاطي أو بيقطع</option>
              </select>
            </label>
            <label className="employee-input-field">لون الشعر الحالي - {labels[id]}
              <select aria-label={`لون الشعر الحالي - ${labels[id]}`} value={value.currentShade}
                onChange={(event) => updateValues(id, { currentShade: event.target.value })}>
                <option value="">اختاري كوداً من الكتالوج</option>
                {currentShadeOptions.map((option) => <option key={option.code} value={option.code}>{option.label}</option>)}
              </select>
            </label>
            {zone.serviceType === "DYE" ? <label className="employee-input-field">المستوى الهدف - {labels[id]}
              <select aria-label={`المستوى الهدف - ${labels[id]}`} value={zone.targetLevel}
                onChange={(event) => {
                  const nextReflection = targetReflectionOptionsForLevel(event.target.value).some((item) => item.value === zone.targetReflection) ? zone.targetReflection : "";
                  updateZone(id, { targetLevel: event.target.value, targetReflection: nextReflection,
                    targetShadeFamily: nextReflection === zone.targetReflection ? zone.targetShadeFamily : "" });
                }}>
                <option value="">اختاري المستوى</option>{targetLevelOptions.map((level) => <option key={level} value={level}>{level}</option>)}
              </select>
            </label> : <p className="employee-input-field">مستوى الخدمة: {zone.targetLevel}</p>}
            {zone.serviceType === "DYE" ? <EmployeeShadeFamilyTargetField
              targetLevel={zone.targetLevel} targetReflection={zone.targetReflection}
              reflectionOptions={reflections}
              familyLabel={`عائلة اللون - ${labels[id]}`}
              reflectionLabel={`انعكاس الهدف - ${labels[id]}`}
              onTargetReflection={(value) => updateZone(id, { targetReflection: value })}
              selectedFamily={zone.targetShadeFamily}
              onSelectedFamilyChange={(value) => updateZone(id, { targetShadeFamily: value })}
            /> : <label className="employee-input-field">انعكاس الهدف - {labels[id]}
              <select aria-label={`انعكاس الهدف - ${labels[id]}`} value={zone.targetReflection}
                onChange={(event) => updateZone(id, { targetReflection: event.target.value })}>
                <option value="">اختاري الانعكاس</option>{reflections.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
              </select>
            </label>}
            {zone.serviceType === "DYE" && <label className="employee-input-field">نية خدمة الصبغة - {labels[id]}
              <select aria-label={`نية خدمة الصبغة - ${labels[id]}`} value={value.serviceIntent ?? ""}
                onChange={(event) => updateValues(id, { serviceIntent: event.target.value === "DYE_LIFT_LOWLIGHT" ? "DYE_LIFT_LOWLIGHT" : undefined })}>
                <option value="">صبغة عادية</option><option value="DYE_LIFT_LOWLIGHT">رفع / لولايت</option>
              </select>
            </label>}
            <div className="employee-input-field employee-grey-field">
              <label>نسبة الشيب - {labels[id]}</label><output>{value.greyPercentage === null ? "غير محددة" : `${value.greyPercentage}%`}</output>
              <input type="range" min="0" max="100" step="1" aria-label={`نسبة الشيب - ${labels[id]}`}
                value={value.greyPercentage ?? 0} onChange={(event) => updateValues(id, { greyPercentage: Number(event.target.value) })} />
            </div>
            {zone.serviceType === "DYE" && (value.greyPercentage ?? 0) > 0 && <label className="employee-input-field">هدف الشيب - {labels[id]}
              <select aria-label={"هدف الشيب - " + labels[id]} value={value.greyCoverageStrategy ?? ""}
                onChange={(event) => updateValues(id, { greyCoverageStrategy: event.target.value === "FULL_COVERAGE" || event.target.value === "GREY_BLENDING" ? event.target.value : undefined })}>
                <option value="">اختاري هدف الشيب</option><option value="FULL_COVERAGE">تغطية الشيب</option><option value="GREY_BLENDING">دمج الشيب</option>
              </select>
            </label>}
            <label className="employee-input-field">الانعكاس المزعج - {labels[id]}
              <select aria-label={`الانعكاس المزعج - ${labels[id]}`} value={value.unwantedReflection ?? ""}
                onChange={(event) => updateValues(id, { unwantedReflection: parseUnwantedReflection(event.target.value), unwantedReflectionSeverity: undefined })}>
                <option value="">غير محدد</option><option value="NONE">ما في</option><option value="RED">أحمر</option><option value="ORANGE">نحاسي</option><option value="YELLOW">أصفر</option><option value="GREEN">أخضر</option><option value="UNKNOWN">مش متأكدة</option>
              </select>
            </label>
            {(value.unwantedReflection === "RED" || value.unwantedReflection === "ORANGE" || value.unwantedReflection === "YELLOW" || value.unwantedReflection === "GREEN") && <label className="employee-input-field">شدة الانعكاس - {labels[id]}
              <select aria-label={"شدة الانعكاس - " + labels[id]} value={value.unwantedReflectionSeverity ?? ""}
                onChange={(event) => updateValues(id, { unwantedReflectionSeverity: event.target.value === "LIGHT" || event.target.value === "MEDIUM" || event.target.value === "STRONG" ? event.target.value : undefined })}>
                <option value="">اختاري الشدة</option><option value="LIGHT">خفيف</option><option value="MEDIUM">واضح</option><option value="STRONG">قوي</option>
              </select>
            </label>}
            {zone.serviceType === "DYE" && <label className="employee-input-field">تقوية الانعكاس - {labels[id]}
              <select aria-label={"تقوية الانعكاس - " + labels[id]} value={zone.correctorReinforcement}
                onChange={(event) => updateZone(id, { correctorReinforcement: event.target.value === "LIGHT" || event.target.value === "STRONG" ? event.target.value : "NONE" })}>
                <option value="NONE">لا</option><option value="LIGHT">خفيفة</option><option value="STRONG">قوية</option>
              </select>
            </label>}
            {zone.serviceType === "DYE" && <label className="employee-input-field">استعمال 0/0 - {labels[id]}
              <select aria-label={"استعمال 0/0 - " + labels[id]} value={value.zeroZeroUse}
                onChange={(event) => updateValues(id, { zeroZeroUse: parseZeroZeroUse(event.target.value) })}>
                <option value="NONE">بدون</option><option value="LIGHT_DILUTION">تخفيف خفيف</option><option value="STRONG_DILUTION">تخفيف قوي</option><option value="RESISTANT_GREY">شيب عنيد</option><option value="LIGHTENING_ENHANCEMENT">تقوية تفتيح</option>
              </select>
            </label>}
            {zone.serviceType === "TONER" && <label className="employee-input-field">تخفيف تونر 1:2 - {labels[id]}
              <input type="checkbox" aria-label={"تخفيف تونر 1:2 - " + labels[id]} checked={value.longHairDilution}
                onChange={(event) => updateValues(id, { longHairDilution: event.target.checked })} />
            </label>}
            <label className="employee-input-field">المسامية - {labels[id]}
              <select aria-label={`المسامية - ${labels[id]}`} value={value.porosity}
                onChange={(event) => updateValues(id, { porosity: parsePorosity(event.target.value) })}>
                <option value="UNKNOWN">غير محددة</option><option value="LOW">منخفضة</option><option value="NORMAL">عادية</option><option value="HIGH">عالية</option>
              </select>
            </label>
            <label className="employee-input-field">الشيب عنيد - {labels[id]}
              <input type="checkbox" checked={value.stubbornGrey} aria-label={`الشيب عنيد - ${labels[id]}`}
                onChange={(event) => updateValues(id, { stubbornGrey: event.target.checked })} />
            </label>
            <label className="employee-input-field">{weightLabel}
              <input type="number" min="0.01" step="any" value={value.weight} aria-label={weightLabel}
                onChange={(event) => updateValues(id, { weight: event.target.value })} placeholder="مثال: 30" />
            </label>
          </>}
        </fieldset>;
      })}
    </div>
    <button type="button" className="primary-button employee-calculate" onClick={calculate}>عرض نتيجة المناطق المفعّلة</button>
    {result && <section className="employee-zones-outcome" aria-label="نتائج المناطق الأربع" aria-live="polite">
      <div className="employee-zone-results">
        {result.zones.map((zone) => <section className="employee-zone-result-card" key={zone.zoneId} aria-label={`نتيجة ${zone.label}`}>
          <h3>{zone.label}</h3>
          {zone.status === "solver_routed" ? <>
            {zone.components && <ul className="employee-formula-list">{zone.components.map((part) => <li key={part.code}>
              <div><b dir="ltr">{part.code}</b><span>{employeeInputAuditLabel(part.explanation)}</span></div>
              <strong>{part.grams === null ? "الوزن غير متاح" : `${part.grams.toLocaleString("en-US", { maximumFractionDigits: 6 })} غ`} · {part.fraction.numerator}/{part.fraction.denominator}</strong>
            </li>)}</ul>}
            {zone.repigmentation && <ul className="employee-formula-list">{zone.repigmentation.formula.map((part) => <li key={part.code}>
              <div><b dir="ltr">{part.code}</b><span>{employeeInputAuditLabel(part.explanation)}</span></div><strong>{part.grams === null ? "الوزن غير متاح" : `${part.grams} غ`}</strong>
            </li>)}</ul>}
            <p className="employee-oxidant-weight">Developer / الأكسجين: {zone.developerVolume ?? "غير محدد"} Vol · {zone.developerGramsProvisional === null ? "الغرامات غير متاحة" : `${zone.developerGramsProvisional} غ`} · نسبة الخلط {zone.developerRatio ?? "غير محددة"}</p>
            {zone.timer && <section className="employee-timer-panel" aria-label={`مؤقت ${zone.label}`}>
              <h4>مؤقت {zone.label}</h4><p>وقت المعالجة: {zone.timer.processingTimeMin === zone.timer.processingTimeMax ? `${zone.timer.processingTimeMax} دقيقة` : `${zone.timer.processingTimeMin}-${zone.timer.processingTimeMax} دقيقة`} · نقطة الفحص: {zone.timer.processingCheckpointMinutes} دقيقة · الحد الأقصى: {zone.timer.processingTimeMax} دقيقة.</p>
              <ProcessingTimer durationMinutes={zone.timer.processingTimeMax} checkAfterMinutes={zone.timer.processingCheckpointMinutes}
                checkMessage={zone.label} startLabel={`تم وضع الصبغة - ${zone.label}`} autoResumeAfterCheck
                onStatusChange={(event) => recordTimer(zone.zoneId, event)} />
              <output aria-label={`حالة مؤقت ${zone.label}`}>{timerStates[zone.zoneId] ?? "لم يبدأ"}</output>
            </section>}
          </> : <section className="employee-zones-blocked">
            <p>{zone.status === "consultation_required" ? "تحتاج هذه المنطقة إلى استشارة قبل اشتقاق التركيبة." : zone.status === "blocked" ? "اشتقاق هذه المنطقة محجوب." : "تحتاج هذه المنطقة إلى استكمال التقييم."}</p>
            {zone.reason && <p>{employeeInputAuditLabel(zone.reason)}</p>}{zone.nextStep && <p>{employeeInputAuditLabel(zone.nextStep)}</p>}
            {zone.status === "consultation_required" && consultationAlternativesFor(zone.zoneId).map((alternative) =>
              <button type="button" className="secondary-button"
                key={alternative.targetLevel} aria-label={`${alternative.label} - ${zone.label} - ${alternative.code}`}
                onClick={() => applyConsultationAlternativeFromResult(zone.zoneId, alternative.targetLevel)}>
                {alternative.label} · {alternative.code}
              </button>)}
          </section>}
        </section>)}
      </div>
      <section className="employee-zone-totals" aria-label="مجاميع المناطق">
        <p>حالة المجموع: {result.totals.status === "complete" ? "مكتمل" : result.totals.status === "partial" ? "جزئي" : "غير متاح"}.</p>
        <p>مجموع وزن الصبغة: {result.totals.dyeGrams === null ? "غير متاح" : `${result.totals.dyeGrams} غ`}</p>
        <p>مجموع Developer: {result.totals.developerGramsProvisional === null ? "غير محسوب" : `${result.totals.developerGramsProvisional} غ`}</p>
        {result.totals.status !== "complete" && <p>المجموع جزئي أو غير متاح؛ المناطق المحجوبة أو الاستشارية أو دون وزن لا تدخل في الجمع.</p>}
        <p>تنفيذ التركيبة والتصدير والطباعة ما زال مغلقاً.</p>
      </section>
    </section>}
  </section>;
}
