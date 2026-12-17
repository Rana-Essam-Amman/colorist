import {
  currentShadeOptions,
  targetLevelOptions,
  targetReflectionOptionsForLevel,
} from "./employee-input-catalog.js";
import type { HairPorosity } from "../domain/formula/chemical-brain.js";

export default function EmployeeInputFields({
  hairHistory, currentShade, targetLevel, targetReflection, greyPercentage, porosity, weight,
  onHairHistory, onCurrentShade, onTargetLevel, onTargetReflection, onGreyPercentage, onPorosity, onWeight,
}: {
  hairHistory: "" | "NATURAL" | "PREVIOUSLY_COLORED" | "PREVIOUSLY_LIGHTENED";
  currentShade: string; targetLevel: string; targetReflection: string;
  greyPercentage: number | null; porosity: HairPorosity; weight: string;
  onHairHistory: (value: "NATURAL" | "PREVIOUSLY_COLORED" | "PREVIOUSLY_LIGHTENED" | "") => void;
  onCurrentShade: (value: string) => void; onTargetLevel: (value: string) => void;
  onTargetReflection: (value: string) => void; onGreyPercentage: (value: number) => void;
  onPorosity: (value: HairPorosity) => void; onWeight: (value: string) => void;
}) {
  const reflectionOptions = targetReflectionOptionsForLevel(targetLevel);

  return <section className="employee-input-form" aria-label="مدخلات الموظفة">
    <label className="employee-input-field">تاريخ الشعر
      <select value={hairHistory} onChange={(event) => onHairHistory(event.target.value as typeof hairHistory)} required>
        <option value="">اختاري تاريخ الشعر</option>
        <option value="NATURAL">طبيعي، بدون صبغة أو سحب لون</option>
        <option value="PREVIOUSLY_COLORED">مصبوغ سابقاً</option>
        <option value="PREVIOUSLY_LIGHTENED">مسحوب أو مفتّح سابقاً</option>
      </select>
    </label>
    <label className="employee-input-field">لون الشعر الحالي
      <select value={currentShade} onChange={(event) => onCurrentShade(event.target.value)} required>
        <option value="">اختاري كوداً من الكتالوج</option>
        {currentShadeOptions.map((option) => <option key={option.code} value={option.code}>{option.label}</option>)}
      </select>
    </label>
    <fieldset className="employee-input-field employee-target-field">
      <legend>اللون المطلوب</legend>
      <div className="employee-target-pair">
        <label>المستوى الكسري
          <select value={targetLevelOptions.includes(targetLevel) ? targetLevel : ""} onChange={(event) => {
            const nextLevel = event.target.value;
            const nextReflectionOptions = targetReflectionOptionsForLevel(nextLevel);
            onTargetLevel(nextLevel);
            if (Number.isInteger(Number(nextLevel)) &&
                targetReflection &&
                !nextReflectionOptions.some((option) => option.value === targetReflection)) {
              onTargetReflection("");
            }
          }} required>
            <option value="">اختاري المستوى</option>
            {targetLevelOptions.map((level) => <option key={level} value={level}>{level}</option>)}
          </select>
        </label>
        <label>الانعكاس من الكتالوج
          <select value={targetReflection} onChange={(event) => onTargetReflection(event.target.value)} required>
            <option value="">اختاري الانعكاس</option>
            {reflectionOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>
      </div>
    </fieldset>
    <div className="employee-input-field employee-grey-field">
      <label htmlFor="employee-grey-percentage">نسبة الشيب</label>
      <output htmlFor="employee-grey-percentage" aria-live="polite">
        {greyPercentage === null ? "نسبة الشيب: غير محددة" : `نسبة الشيب: ${greyPercentage}%`}
      </output>
      {greyPercentage === null && <p>حرّكي المؤشر لتأكيد النسبة، حتى لو كانت 0%.</p>}
      <input id="employee-grey-percentage" type="range" min="0" max="100" step="1" value={greyPercentage ?? 0}
        aria-label="نسبة الشيب من صفر إلى مئة بالمئة"
        onChange={(event) => onGreyPercentage(Number(event.target.value))}
        onPointerUp={(event) => onGreyPercentage(Number(event.currentTarget.value))} />
    </div>
    <fieldset className="employee-input-field employee-porosity">
      <legend>المسامية</legend>
      <div className="employee-porosity-options">
        {([{ value: "LOW", label: "منخفضة" }, { value: "NORMAL", label: "عادية" }, { value: "HIGH", label: "عالية" }] as const).map((option) =>
          <button type="button" key={option.value} aria-pressed={porosity === option.value}
            className={porosity === option.value ? "selected" : ""}
            onClick={() => onPorosity(option.value)}>{option.label}</button>)}
      </div>
    </fieldset>
    <label className="employee-input-field employee-weight-field">الوزن الكلي الذي تحدده الموظفة (غ)
      <input type="number" min="0.01" step="any" inputMode="decimal" value={weight}
        onChange={(event) => onWeight(event.target.value)} placeholder="مثال: 60" />
    </label>
  </section>;
}
