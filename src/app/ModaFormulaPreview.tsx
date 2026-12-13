import { useMemo, useState } from "react";
import type { ClientDiagnosis } from "../domain/diagnosis/client-diagnosis.js";
import {
  calculateFormula,
  createDiagnosisInputFromDiagnosis,
  getModaDeveloper
} from "../domain/formula/clarification.js";
import { deriveManualBatchBreakdown } from "../domain/formula/manual-batch.js";
import { deriveFormulaCheckStage } from "../domain/timer/check-stage.js";
import ComplexColorCorrectionPreview from "./ComplexColorCorrectionPreview.js";
import ProcessingTimer from "./ProcessingTimer.js";

export default function ModaFormulaPreview({ diagnosis }: { diagnosis: ClientDiagnosis }) {
  const [batchInput, setBatchInput] = useState("");
  const requestedTotalMixGrams = batchInput.trim() === "" ? null : Number(batchInput);
  const input = useMemo(
    () => createDiagnosisInputFromDiagnosis(diagnosis, 0),
    [diagnosis]
  );
  const formulaMetadata = useMemo(
    () => input.status === "READY" ? calculateFormula(input.input) : null,
    [input]
  );
  const developerRatio = formulaMetadata?.route === "DIRECT" && input.status === "READY"
    ? getModaDeveloper(
        formulaMetadata.developer.vol,
        Boolean(input.input.highLift && !input.input.greyResistant)
      ).ratio
    : null;
  const batch = developerRatio === null
    ? null
    : deriveManualBatchBreakdown(requestedTotalMixGrams, developerRatio);
  const formula = useMemo(
    () => input.status === "READY" && batch
      ? calculateFormula({ ...input.input, totalColorGrams: batch.colorGrams })
      : null,
    [input, batch]
  );
  const formulaExecutionAllowed = false;
  const checkStage = formulaMetadata ? deriveFormulaCheckStage({
    greyPercentages: [
      diagnosis.zones.roots.greyPercent,
      diagnosis.zones.midLengths.greyPercent,
      diagnosis.zones.ends.greyPercent
    ],
    greyCoverageBands: [
      diagnosis.zones.roots.greyCoverageBand,
      diagnosis.zones.midLengths.greyCoverageBand,
      diagnosis.zones.ends.greyCoverageBand
    ],
    rootsLevel: diagnosis.zones.roots.artificialLevel ?? diagnosis.zones.roots.naturalLevel,
    endsLevel: diagnosis.zones.ends.artificialLevel ?? diagnosis.zones.ends.naturalLevel,
    rootsShadeCode: diagnosis.zones.roots.shadeCode,
    endsShadeCode: diagnosis.zones.ends.shadeCode,
    porosities: [
      diagnosis.zones.roots.porosity,
      diagnosis.zones.midLengths.porosity,
      diagnosis.zones.ends.porosity
    ]
  }, formulaMetadata.timeMinutes) : null;

  return <>
    <div className="server-preview-result" data-testid="formula-educational-preview">
      <strong>DRAFT_EDUCATIONAL_PREVIEW</strong>
      {formulaMetadata ? <>
        <span>حالة المحرك: {formulaMetadata.status}</span>
        <span>المسار: {formulaMetadata.route}</span>
        {formulaMetadata.route === "DIRECT" ? <>
          <label className="manual-batch-field" style={{ display: "grid", gap: "8px", marginBlock: "12px" }}>
            <span>كم غرام خلطة بدك تحضري؟</span>
            <input
              aria-label="كم غرام خلطة بدك تحضري؟"
              data-testid="manual-batch-total"
              type="number"
              min="0.01"
              step="any"
              inputMode="decimal"
              value={batchInput}
              onChange={(event) => setBatchInput(event.currentTarget.value)}
            />
          </label>
          {batch && formula ? <>
            <span>إجمالي الخلطة حسب إدخالك: {batch.totalMixGrams}غ</span>
            <span>مجموع الصبغة: {formula.totalColorGrams}غ</span>
            <span>تفصيل الألوان: {formula.colorParts.length > 0
              ? formula.colorParts.map(part => `${part.shade} · ${part.grams}غ`).join(" + ")
              : "لا توجد مكونات لونية لهذا المسار"}</span>
            <span>الأوكسجين: {formula.developer.product} · {formula.developer.vol} Vol · {formula.developer.grams}غ</span>
            <span>مجموع التفصيل: {formula.totalMixGrams}غ</span>
            {formula.timeMinutes > 0 && <span>الوقت المعروض في المحرك: {formula.timeMinutes} دقيقة</span>}
            {checkStage && <span data-testid="formula-check-stage">
              مرحلة الفحص: {checkStage.check_required
                ? `بعد ${checkStage.check_after_minutes} دقيقة — ${checkStage.check_message}`
                : "لا يلزم فحص وسيط حسب بيانات التشخيص المسجلة."}
            </span>}
            {formula.warnings.map((warning, index) => <small key={index}>{warning}</small>)}
            {formula.timeMinutes > 0 && formula.colorParts.length > 0 && checkStage && <ProcessingTimer
              key={`${batch.totalMixGrams}:${formula.timeMinutes}:${formula.colorParts.map(part => `${part.shade}-${part.grams}`).join("|")}:${formula.developer.grams}:${checkStage.check_after_minutes}:${checkStage.check_message}`}
              durationMinutes={formula.timeMinutes}
              checkAfterMinutes={checkStage.check_after_minutes}
              checkMessage={checkStage.check_message}
            />}
          </> : <span>أدخلي الكمية الكلية أولاً؛ التطبيق لن يقدّر كمية من تلقاء نفسه.</span>}
        </> : <>
          <span>لا توجد خلطة مباشرة لهذا المسار؛ لم يتم إنشاء كمية تلقائية.</span>
          {formulaMetadata.warnings.map((warning, index) => <small key={index}>{warning}</small>)}
        </>}
      </> : <span>المعاينة الحسابية متوقفة — حقول التشخيص المطلوبة غير مكتملة: {input.status === "BLOCKED" ? input.missingFields.join("، ") : ""}</span>}
      <small>formulaExecutionAllowed = {String(formulaExecutionAllowed)}</small>
      <small>approved_for_formula_execution = false</small>
      <small>canExport = false · canPrint = false</small>
      <small>معاينة تعليمية فقط؛ لا تعتمد وصفة ولا تسمح بالتنفيذ أو التصدير أو الطباعة.</small>
    </div>
    <ComplexColorCorrectionPreview diagnosis={diagnosis} />
  </>;
}
