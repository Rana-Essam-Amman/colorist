import { useMemo } from "react";
import type { ClientDiagnosis } from "../domain/diagnosis/client-diagnosis.js";
import { calculateFormula, createDiagnosisInputFromDiagnosis } from "../domain/formula/clarification.js";
import { deriveFormulaCheckStage } from "../domain/timer/check-stage.js";
import ComplexColorCorrectionPreview from "./ComplexColorCorrectionPreview.js";
import ProcessingTimer from "./ProcessingTimer.js";

export default function ModaFormulaPreview({ diagnosis }: { diagnosis: ClientDiagnosis }) {
  const input = useMemo(() => createDiagnosisInputFromDiagnosis(diagnosis), [diagnosis]);
  const formula = useMemo(
    () => input.status === "READY" ? calculateFormula(input.input) : null,
    [input]
  );
  const formulaExecutionAllowed = false;
  const checkStage = formula ? deriveFormulaCheckStage({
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
  }, formula.timeMinutes) : null;
  const formulaData = formula && checkStage ? { ...formula, check_stage: checkStage } : null;

  return <>
    <div className="server-preview-result" data-testid="formula-educational-preview">
      <strong>DRAFT_EDUCATIONAL_PREVIEW</strong>
      {formula ? <>
        <span>حالة المحرك: {formula.status}</span>
        <span>المسار: {formula.route}</span>
        <span>الألوان: {formula.colorParts.length > 0
          ? formula.colorParts.map(part => `${part.shade} · ${part.grams}غ`).join(" + ")
          : "لا توجد تركيبة مباشرة لهذا المسار"}</span>
        <span>المؤكسد: {formula.developer.product} · {formula.developer.vol} Vol · {formula.developer.grams}غ</span>
        <span>الوقت المعروض في المحرك: {formula.timeMinutes} دقيقة</span>
        {formulaData && <span data-testid="formula-check-stage">
          مرحلة الفحص: {formulaData.check_stage.check_required
            ? `بعد ${formulaData.check_stage.check_after_minutes} دقيقة — ${formulaData.check_stage.check_message}`
            : "لا يلزم فحص وسيط حسب بيانات التشخيص المسجلة."}
        </span>}
        {formula.warnings.map((warning, index) => <small key={index}>{warning}</small>)}
        {formula.timeMinutes > 0 && formula.colorParts.length > 0 && formulaData && <ProcessingTimer
          key={`${formula.timeMinutes}:${formula.colorParts.map(part => `${part.shade}-${part.grams}`).join("|")}:${formula.developer.grams}:${formulaData.check_stage.check_after_minutes}:${formulaData.check_stage.check_message}`}
          durationMinutes={formula.timeMinutes}
          checkAfterMinutes={formulaData.check_stage.check_after_minutes}
          checkMessage={formulaData.check_stage.check_message}
        />}
      </> : <span>المعاينة الحسابية متوقفة — حقول التشخيص المطلوبة غير مكتملة: {input.status === "BLOCKED" ? input.missingFields.join("، ") : ""}</span>}
      <small>formulaExecutionAllowed = {String(formulaExecutionAllowed)}</small>
      <small>approved_for_formula_execution = {String(formula?.approved_for_formula_execution ?? false)}</small>
      <small>canExport = {String(formula?.canExport ?? false)} · canPrint = {String(formula?.canPrint ?? false)}</small>
      <small>معاينة تعليمية فقط؛ لا تعتمد وصفة ولا تسمح بالتنفيذ أو التصدير أو الطباعة.</small>
    </div>
    <ComplexColorCorrectionPreview diagnosis={diagnosis} />
  </>;
}
