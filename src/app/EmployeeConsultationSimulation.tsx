import { useState } from "react";
import {
  simulateEmployeeConsultationShadow, CONSULTATION_ZONE_LABELS,
  type ConsultationSimulationDraft, type ConsultationZoneDraft, type ConsultationZoneId,
} from "./employee-consultation-simulation-adapter.js";
import type { ServicePattern } from "./service-planner-shadow.js";
import type { UnderlyingWarmth } from "./directional-outcome-estimator-shadow.js";
import type { EmployeeHairCondition, EmployeeHairHistory } from "./employee-input-values.js";
import type { GreyCoverageStrategy } from "./service-planner-shadow.js";
import type { FourZoneInferenceResult, FourZoneInferenceZoneResult } from "./four-zone-inference-orchestrator-shadow.js";

const order: readonly ConsultationZoneId[] = ["roots", "mid-lengths", "ends", "face-frame"];
const blankZone = (zoneId: ConsultationZoneId, enabled = false): ConsultationZoneDraft => ({
  zoneId, enabled, targetLevel: "", primaryReflection: "", secondaryReflection: "", mutingReflection: "",
  saturation: "medium-low", currentLevel: "", greyPercentage: "", dyeHistory: "",
  previousLightening: "", porosity: "", damage: "",
});
const initialDraft: ConsultationSimulationDraft = {
  confirmed: false, pattern: "GLOBAL",
  zones: order.map((zoneId) => blankZone(zoneId, zoneId === "roots")),
};
const copperPreset = (): ConsultationSimulationDraft => ({
  confirmed: false, pattern: "GLOBAL", zones: order.map((id) => id === "roots" ? {
    ...blankZone(id, true), targetLevel: "6.8", primaryReflection: "4", secondaryReflection: "3",
    mutingReflection: "8", saturation: "medium-low", currentLevel: "5", greyPercentage: "0",
    dyeHistory: "NATURAL", previousLightening: "NO", porosity: "UNKNOWN", damage: "HEALTHY",
  } : blankZone(id)),
});
const greyPreset = (): ConsultationSimulationDraft => ({
  confirmed: false, pattern: "GLOBAL", zones: order.map((id) => id === "roots" ? {
    ...blankZone(id, true), targetLevel: "6.8", primaryReflection: "4", secondaryReflection: "3",
    mutingReflection: "8", saturation: "medium-low", currentLevel: "5", greyPercentage: "80",
    dyeHistory: "NATURAL", previousLightening: "NO", porosity: "UNKNOWN", damage: "HEALTHY",
    greyStrategy: "FULL_COVERAGE",
  } : blankZone(id)),
});
const balayagePreset = (): ConsultationSimulationDraft => ({
  confirmed: false, pattern: "BALAYAGE", zones: order.map((id) => {
    const data: Record<ConsultationZoneId, { target: string; current: string }> = {
      roots: { target: "5", current: "7" }, "mid-lengths": { target: "7", current: "6" },
      ends: { target: "8", current: "5" }, "face-frame": { target: "7", current: "6" },
    };
    return {
      ...blankZone(id, true), targetLevel: data[id].target, primaryReflection: "4",
      secondaryReflection: "3", mutingReflection: "8", saturation: "medium-low",
      currentLevel: data[id].current, greyPercentage: "0", dyeHistory: "NATURAL",
      previousLightening: "NO", porosity: "NORMAL", damage: "HEALTHY",
    };
  }),
});
const correctivePreset = (): ConsultationSimulationDraft => ({
  confirmed: false, pattern: "GLOBAL", zones: order.map((id) => id === "roots" ? {
    ...blankZone(id, true), targetLevel: "9", primaryReflection: "1", secondaryReflection: "2",
    saturation: "medium-low", currentLevel: "5", greyPercentage: "0",
    dyeHistory: "PREVIOUSLY_COLORED", previousLightening: "NO", porosity: "NORMAL", damage: "HEALTHY",
  } : blankZone(id)),
});
const statusLabels: Record<FourZoneInferenceResult["summary"]["overallStatus"], string> = {
  CORRECTIVE_CONSULTATION: "استشارة تصحيحية مطلوبة",
  STRAND_TEST_REQUIRED: "اختبار خصلة مطلوب",
  LIGHTENING_RESULT_REQUIRED: "بانتظار نتيجة التفتيح",
  INPUT_INCOMPLETE: "مدخلات التشخيص غير مكتملة",
  INCOMPLETE_FAMILY: "عائلة مرشحين غير مكتملة",
  READY_FOR_CONSULTATION_REVIEW: "جاهز لمراجعة الاستشارة",
};
const actionLabels: Record<string, string> = {
  DEPOSIT_ONLY: "إيداع لون", LIFT_AND_DEPOSIT: "رفع وإيداع", LIGHTEN_AND_TONE: "تفتيح وتون",
  DEEPEN_ROOT: "تعميق الجذر", LOWLIGHT: "Lowlight", TONE_ONLY: "تون فقط",
  STRAND_TEST_FIRST: "اختبار خصلة أولاً", CORRECTIVE_CONSULTATION: "استشارة تصحيحية",
};
const riskLabels: Record<string, string> = {
  LOW: "منخفض", MEDIUM: "متوسط", HIGH: "مرتفع", INDETERMINATE: "غير محدد", UNCONFIRMED: "غير مؤكد",
};
const directionLabels: Record<string, string> = {
  DARKER_THAN_TARGET: "أغمق من الهدف", NEAR_TARGET: "قريب من الهدف", LIGHTER_THAN_TARGET: "أفتح من الهدف",
  WARMER_THAN_TARGET: "أدفأ من الهدف", COOLER_THAN_TARGET: "أبرد من الهدف",
  STRONGER_THAN_TARGET: "أقوى تشبعاً", SOFTER_THAN_TARGET: "أخف تشبعاً", INDETERMINATE: "غير محدد",
};
function updateZoneDraft(
  zones: readonly ConsultationZoneDraft[], zoneId: ConsultationZoneId, patch: Partial<ConsultationZoneDraft>,
): ConsultationZoneDraft[] {
  return zones.map((zone) => zone.zoneId === zoneId ? { ...zone, ...patch } : zone);
}
function ZoneResult({ zone }: { zone: FourZoneInferenceZoneResult }) {
  return <article className="consultation-shadow-zone-result">
    <header><div><span className="eyebrow">{zone.diagnosis.zoneId}</span><h4>{CONSULTATION_ZONE_LABELS[zone.diagnosis.zoneId as ConsultationZoneId]}</h4></div>
      <span className="consultation-state">{zone.formulaCandidates.status}</span></header>
    <div className="consultation-shadow-facts">
      <p><b>الهدف:</b> مستوى {zone.targetProfile.targetLevel} · انعكاس {zone.targetProfile.primaryReflection}
        {zone.targetProfile.secondaryReflection === undefined ? "" : ` + ${zone.targetProfile.secondaryReflection}`}
        {zone.targetProfile.mutingReflection === undefined ? "" : ` · تهدئة ${zone.targetProfile.mutingReflection}`}
      </p>
      <p><b>التشخيص المستخدم:</b> الحالي {zone.diagnosis.currentLevel ?? "غير مقدم"} · الشيب {zone.diagnosis.greyPercentage === null ? "غير مقدم" : `${zone.diagnosis.greyPercentage}%`} · {zone.diagnosis.dyeHistory || "تاريخ الشعر غير مقدم"} · المسامية {zone.diagnosis.porosity ?? "غير مقدمة"} · التلف {zone.diagnosis.damage ?? "غير مقدم"}</p>
      <p><b>قرار الخدمة:</b> {actionLabels[zone.serviceDecision.action] ?? zone.serviceDecision.action} · <b>الدور:</b> {zone.serviceDecision.role}</p>
      <p><b>الثقة:</b> {Math.round(zone.serviceDecision.confidence * 100)}%</p>
    </div>
    <div className="consultation-shadow-columns">
      <section><h5>أسباب القرار</h5>{zone.serviceDecision.reasons.length ? <ul>{zone.serviceDecision.reasons.map((reason) => <li key={reason}>{reason}</li>)}</ul> : <p>لا توجد أسباب إضافية.</p>}</section>
      <section><h5>العوائق</h5>{zone.serviceDecision.blockers.length ? <ul>{zone.serviceDecision.blockers.map((reason) => <li key={reason}>{reason}</li>)}</ul> : <p>لا توجد عوائق مسجلة.</p>}</section>
    </div>
    {zone.formulaCandidates.status === "LIGHTENING_RESULT_REQUIRED" ? <p className="consultation-shadow-wait">لا تُعرض عائلة أو خلطة نهائية لهذه المنطقة قبل تسجيل نتيجة التفتيح وإعادة التشخيص.</p> : null}
    <section className="consultation-shadow-candidates"><h5>عائلات المرشحين والتقدير الاتجاهي</h5>
      {zone.formulaCandidates.candidates.length === 0 ? <p>لا يوجد مرشحون لهذه المنطقة.</p> :
        <ol>{zone.formulaCandidates.candidates.map((candidate, index) => {
          const estimate = zone.directionalEstimates[index];
          return <li key={`${candidate.rank}:${candidate.mainCode}`}>
            <div className="consultation-shadow-candidate-head"><strong dir="ltr">{candidate.mainCode}</strong><span>Rank {candidate.rank} · Score {candidate.score}</span></div>
            <p>حصة العائلة في المحاكاة: {candidate.components.map((part) => `${part.code} · ${part.shadowRole} · ${part.ratio}%`).join(" / ")}</p>
            {candidate.unresolvedComponents.length > 0 && <p className="consultation-shadow-unresolved">عنصر NATURAL غير محسوم؛ النسبة غير محددة، ولا تُعد تغطية الشيب مؤكدة.</p>}
            {estimate && <div className="consultation-shadow-estimate">
              <p><b>الاتجاه:</b> مستوى {directionLabels[estimate.levelDirection] ?? estimate.levelDirection} · انعكاس {directionLabels[estimate.reflectionDirection] ?? estimate.reflectionDirection} · تشبع {directionLabels[estimate.saturationDirection] ?? estimate.saturationDirection}</p>
              <p><b>المخاطر:</b> شيب {riskLabels[estimate.greyCoverageRisk] ?? estimate.greyCoverageRisk} · دفء {riskLabels[estimate.warmthBreakthroughRisk] ?? estimate.warmthBreakthroughRisk} · غمق {riskLabels[estimate.darknessRisk] ?? estimate.darknessRisk} · فتح {riskLabels[estimate.lightnessRisk] ?? estimate.lightnessRisk} · تخطط {riskLabels[estimate.bandingRisk] ?? estimate.bandingRisk}</p>
              <p><b>الثقة:</b> {Math.round(estimate.confidence * 100)}% · UNCALIBRATED_SHADOW</p>
              <details><summary>أسباب التقدير والأدلة</summary><ul>{[...estimate.confidenceReasons, ...estimate.reasons, ...estimate.assumptions].map((item) => <li key={item}>{item}</li>)}</ul>
                {estimate.evidence.map((item) => <p key={`${item.sourceRef ?? item.version}:${item.status}`}>{item.sourceRef ?? item.version} · {item.status}</p>)}</details>
            </div>}
          </li>;
        })}</ol>}
    </section>
  </article>;
}
export default function EmployeeConsultationSimulation() {
  const [draft, setDraft] = useState<ConsultationSimulationDraft>(initialDraft);
  const [result, setResult] = useState<FourZoneInferenceResult | null>(null);
  const [errors, setErrors] = useState<readonly string[]>([]);
  const [activeZone, setActiveZone] = useState<ConsultationZoneId>("roots");
  function replaceDraft(next: ConsultationSimulationDraft) { setDraft(next); setResult(null); setErrors([]); }
  function updateZone(zoneId: ConsultationZoneId, patch: Partial<ConsultationZoneDraft>) {
    replaceDraft({ ...draft, zones: updateZoneDraft(draft.zones, zoneId, patch) });
  }
  function applyPreset(preset: () => ConsultationSimulationDraft) {
    replaceDraft(preset());
    setActiveZone("roots");
  }
  function calculate() {
    const outcome = simulateEmployeeConsultationShadow(draft);
    setErrors(outcome.errors);
    setResult(outcome.result);
  }
  const active = draft.zones.find((zone) => zone.zoneId === activeZone);
  return <section className="employee-consultation-simulation" dir="rtl" aria-label="محاكاة استشارة الموظفة">
    <header className="consultation-shadow-heading">
      <div><span className="eyebrow">V0.5.1 · EMPLOYEE CONSULTATION</span><h2>محاكاة الاستشارة المهنية</h2>
        <p>تجربة محلية مؤقتة لتقييم الهدف والتشخيص ومخاطر النتيجة. لا تُحفظ بيانات الحالة.</p></div>
      <div className="consultation-shadow-badges"><span>SHADOW</span><span>UNCALIBRATED</span><span>التنفيذ مغلق</span></div>
    </header>
    <div className="consultation-shadow-presets" aria-label="سيناريوهات جاهزة">
      <button type="button" onClick={() => applyPreset(copperPreset)}>نحاسي عام</button>
      <button type="button" onClick={() => applyPreset(greyPreset)}>بني مع شيب مرتفع</button>
      <button type="button" onClick={() => applyPreset(balayagePreset)}>Balayage</button>
      <button type="button" onClick={() => applyPreset(correctivePreset)}>تصحيح لون</button>
    </div>
    <div className="consultation-shadow-controls">
      <label>نمط الخدمة
        <select value={draft.pattern} onChange={(event) => {
          const value = event.target.value;
          if (value === "GLOBAL" || value === "BALAYAGE" || value === "ROOT_MELT" || value === "LOWLIGHT" || value === "HIGHLIGHTS") replaceDraft({ ...draft, pattern: value });
        }}>
          <option value="GLOBAL">لون عام</option><option value="BALAYAGE">Balayage</option><option value="ROOT_MELT">Root Melt</option>
          <option value="LOWLIGHT">Lowlight</option><option value="HIGHLIGHTS">Highlights</option>
        </select>
      </label>
      <label className="consultation-shadow-confirm"><input type="checkbox" checked={draft.confirmed} onChange={(event) => replaceDraft({ ...draft, confirmed: event.target.checked })} /> أؤكد أن ملف الهدف هو اللون المطلوب</label>
    </div>
    <div className="consultation-shadow-zone-tabs" role="tablist" aria-label="مناطق التشخيص">
      {order.map((zoneId) => <button type="button" role="tab" aria-selected={activeZone === zoneId} key={zoneId}
        onClick={() => setActiveZone(zoneId)}>{CONSULTATION_ZONE_LABELS[zoneId]} · {draft.zones.find((zone) => zone.zoneId === zoneId)?.enabled ? "مفعّلة" : "غير مقدمة"}</button>)}
    </div>
    {active && <fieldset className="consultation-shadow-inputs" aria-label={`مدخلات ${CONSULTATION_ZONE_LABELS[activeZone]}`}>
      <legend>{CONSULTATION_ZONE_LABELS[activeZone]}</legend>
      <label className="consultation-shadow-enable"><input type="checkbox" checked={active.enabled} onChange={(event) => updateZone(activeZone, { enabled: event.target.checked })} /> تفعيل المنطقة</label>
      {active.enabled && <div className="consultation-shadow-fields">
        <label>مستوى الهدف<input inputMode="decimal" value={active.targetLevel} onChange={(event) => updateZone(activeZone, { targetLevel: event.target.value })} placeholder="مثال 6.8" /></label>
        <label>الانعكاس الأساسي (0–9)<input inputMode="numeric" value={active.primaryReflection} onChange={(event) => updateZone(activeZone, { primaryReflection: event.target.value })} /></label>
        <label>الانعكاس الثانوي<input inputMode="numeric" value={active.secondaryReflection} onChange={(event) => updateZone(activeZone, { secondaryReflection: event.target.value })} /></label>
        <label>الانعكاس المهدئ<input inputMode="numeric" value={active.mutingReflection} onChange={(event) => updateZone(activeZone, { mutingReflection: event.target.value })} /></label>
        <label>تشبع الهدف<select value={active.saturation} onChange={(event) => {
          const value = event.target.value;
          if (value === "low" || value === "medium-low" || value === "medium" || value === "high") updateZone(activeZone, { saturation: value });
        }}><option value="low">منخفض</option><option value="medium-low">متوسط منخفض</option><option value="medium">متوسط</option><option value="high">مرتفع</option></select></label>
        <label>المستوى الحالي<input inputMode="decimal" value={active.currentLevel} onChange={(event) => updateZone(activeZone, { currentLevel: event.target.value })} placeholder="1–10" /></label>
        <label>نسبة الشيب %<input inputMode="decimal" value={active.greyPercentage} onChange={(event) => updateZone(activeZone, { greyPercentage: event.target.value })} placeholder="0–100" /></label>
        <label>تاريخ الصبغة<select value={active.dyeHistory} onChange={(event) => {
          const value = event.target.value;
          if (value === "" || value === "NATURAL" || value === "PREVIOUSLY_COLORED" || value === "PREVIOUSLY_LIGHTENED") updateZone(activeZone, { dyeHistory: value as EmployeeHairHistory });
        }}><option value="">غير مقدم</option><option value="NATURAL">طبيعي</option><option value="PREVIOUSLY_COLORED">مصبوغ سابقاً</option><option value="PREVIOUSLY_LIGHTENED">مفتّح سابقاً</option></select></label>
        <label>تفتيح سابق<select value={active.previousLightening} onChange={(event) => {
          const value = event.target.value;
          if (value === "" || value === "YES" || value === "NO") updateZone(activeZone, { previousLightening: value });
        }}><option value="">غير مقدم</option><option value="YES">نعم</option><option value="NO">لا</option></select></label>
        <label>المسامية<select value={active.porosity} onChange={(event) => {
          const value = event.target.value;
          if (value === "" || value === "LOW" || value === "NORMAL" || value === "HIGH" || value === "UNKNOWN") updateZone(activeZone, { porosity: value });
        }}><option value="">غير مقدمة</option><option value="LOW">منخفضة</option><option value="NORMAL">طبيعية</option><option value="HIGH">عالية</option><option value="UNKNOWN">غير معروفة</option></select></label>
        <label>التلف<select value={active.damage} onChange={(event) => {
          const value = event.target.value;
          if (value === "" || value === "HEALTHY" || value === "DRY_OR_SLIGHTLY_DAMAGED" || value === "CLEARLY_DAMAGED" || value === "ELASTIC_OR_BREAKING") updateZone(activeZone, { damage: value as EmployeeHairCondition });
        }}><option value="">غير مقدم</option><option value="HEALTHY">سليم</option><option value="DRY_OR_SLIGHTLY_DAMAGED">جاف أو تالف قليلاً</option><option value="CLEARLY_DAMAGED">تالف بوضوح</option><option value="ELASTIC_OR_BREAKING">مطاطي أو يتكسر</option></select></label>
        <label>استراتيجية الشيب<select value={active.greyStrategy ?? ""} onChange={(event) => {
          const value = event.target.value;
          if (value === "") updateZone(activeZone, { greyStrategy: undefined });
          else if (value === "FULL_COVERAGE" || value === "GREY_BLENDING") updateZone(activeZone, { greyStrategy: value as GreyCoverageStrategy });
        }}><option value="">غير مختارة</option><option value="FULL_COVERAGE">FULL_COVERAGE</option><option value="GREY_BLENDING">GREY_BLENDING</option></select></label>
        <label>Underlying warmth<select value={active.underlyingWarmth ?? ""} onChange={(event) => {
          const value = event.target.value;
          if (value === "") updateZone(activeZone, { underlyingWarmth: undefined });
          else if (value === "LOW" || value === "MEDIUM" || value === "HIGH") updateZone(activeZone, { underlyingWarmth: value as UnderlyingWarmth });
        }}><option value="">غير مقدم</option><option value="LOW">LOW</option><option value="MEDIUM">MEDIUM</option><option value="HIGH">HIGH</option></select></label>
      </div>}
    </fieldset>}
    <button className="consultation-shadow-run" type="button" onClick={calculate}>احسب المحاكاة عبر المنسّق</button>
    {errors.length > 0 && <section className="consultation-shadow-errors" role="alert"><h3>راجعي المدخلات</h3><ul>{errors.map((error) => <li key={error}>{error}</li>)}</ul></section>}
    {result && <ConsultationResult result={result} />}
  </section>;
}
function ConsultationResult({ result }: { result: FourZoneInferenceResult }) {
  return <section className="consultation-shadow-result" aria-label="نتيجة محاكاة الاستشارة">
    <header><div><span className="eyebrow">ORCHESTRATOR RESULT</span><h3>{statusLabels[result.summary.overallStatus]}</h3></div><strong>{result.summary.overallStatus}</strong></header>
    <p>ملخص الاستشارة: {result.summary.requiredConsultation ? "تتطلب مراجعة مختصة قبل أي قرار." : "مراجعة استشارية Shadow؛ لا تمثل اعتماد خدمة."} · الثقة العامة {Math.round(result.summary.confidence * 100)}%</p>
    <p>المناطق غير المقدمة: {result.summary.unprovidedZones.length ? result.summary.unprovidedZones.map((id) => CONSULTATION_ZONE_LABELS[id]).join("، ") : "لا توجد"}</p>
    <p>تسلسل الأدوار: {result.summary.roleSequence.join(" ← ") || "غير محدد"}</p>
    <div className="consultation-shadow-risk-summary"><h4>ملخص المخاطر العام</h4>
      <p>الشيب {riskLabels[result.summary.directionalRiskSummary.highestGreyCoverageRisk]} · الدفء {riskLabels[result.summary.directionalRiskSummary.highestWarmthBreakthroughRisk]} · الغمق {riskLabels[result.summary.directionalRiskSummary.highestDarknessRisk]} · الفتح {riskLabels[result.summary.directionalRiskSummary.highestLightnessRisk]} · التخطط {riskLabels[result.summary.directionalRiskSummary.highestBandingRisk]}</p>
      <p>{result.summary.directionalRiskSummary.estimateCount} تقديراً · {result.summary.directionalRiskSummary.hasIncompleteEstimate ? "توجد تقديرات غير مكتملة أو مناطق بانتظار نتيجة." : "لا تظهر حالة انتظار في التقديرات الحالية."}</p>
    </div>
    {result.summary.blockers.length > 0 && <section><h4>العوائق العامة</h4><ul>{result.summary.blockers.map((item) => <li key={item}>{item}</li>)}</ul></section>}
    {result.zones.map((zone) => <ZoneResult key={zone.diagnosis.zoneId} zone={zone} />)}
    {result.summary.assumptions.length > 0 && <details><summary>الافتراضات والأدلة العامة</summary><ul>{result.summary.assumptions.map((item) => <li key={item}>{item}</li>)}</ul>
      {result.summary.evidence.map((item) => <p key={`${item.sourceRef ?? item.version}:${item.status}`}>{item.sourceRef ?? item.version} · {item.status}</p>)}</details>}
    <p className="consultation-shadow-closed">Shadow فقط · غير معاير · بوابة التنفيذ مغلقة. لا توجد بيانات عميلة محفوظة.</p>
  </section>;
}
