import { currentShadeOptions, targetLevelOptions, targetReflectionOptionsForLevel, tonerTargetOptions, chromaTargetOptions, fantasyPastelShadeOptions, toneOnToneShadeOptionsForCurrentCode, catalogShadeLevel } from "./employee-input-catalog.js";
import type { HairPorosity } from "../domain/formula/chemical-brain.js";
import type { EmployeeHairCondition, EmployeeServiceType, EmployeeZeroZeroUse } from "./employee-input-model.js";
import type { UnwantedReflection, UnwantedReflectionSeverity } from "../domain/formula/corrector-policy.js";

type HairHistory = "" | "NATURAL" | "PREVIOUSLY_COLORED" | "PREVIOUSLY_LIGHTENED";
const porosityOptions: Array<{ value: Exclude<HairPorosity, "UNKNOWN">; label: string }> = [
  { value: "LOW", label: "منخفضة" }, { value: "NORMAL", label: "عادية" }, { value: "HIGH", label: "عالية" },
];
function isHairHistory(value: string): value is HairHistory {
  return value === "" || value === "NATURAL" || value === "PREVIOUSLY_COLORED" || value === "PREVIOUSLY_LIGHTENED";
}
function isEmployeeMode(value: string): value is "SINGLE" | "ROOTS_LENGTHS" {
  return value === "SINGLE" || value === "ROOTS_LENGTHS";
}
export interface EmployeeRegionFormValues {
  hairHistory: HairHistory; currentShade: string; greyPercentage: number | null;
  greyCoverageStrategy?: "FULL_COVERAGE" | "GREY_BLENDING" | undefined; unwantedReflection?: UnwantedReflection | undefined; unwantedReflectionSeverity?: UnwantedReflectionSeverity | undefined; porosity: HairPorosity; weight: string; stubbornGrey: boolean; hairCondition: EmployeeHairCondition;
  longHairDilution: boolean; zeroZeroUse: EmployeeZeroZeroUse;
  serviceIntent?: "DYE_LIFT_LOWLIGHT" | undefined;
}

export default function EmployeeInputFields({
  mode, onMode, serviceType, onServiceType, serviceIntent, onServiceIntent, hairHistory, currentShade, targetLevel, targetReflection, greyPercentage, unwantedReflection, unwantedReflectionSeverity, greyCoverageStrategy, onGreyCoverageStrategy, porosity, weight, stubbornGrey, onStubbornGrey,
  hairCondition, onHairCondition, longHairDilution, onLongHairDilution, zeroZeroUse, onZeroZeroUse,
  correctorReinforcement, onCorrectorReinforcement, lengthsServiceType, onLengthsServiceType,
  zeroZeroRemovalStrength, onZeroZeroRemovalStrength, strandTestAccepted, onStrandTestAccepted,
  lengthsTargetLevel, lengthsTargetReflection, onLengthsTargetLevel, onLengthsTargetReflection,
  onHairHistory, onCurrentShade, onTargetLevel, onTargetReflection, onGreyPercentage, onUnwantedReflection, onUnwantedReflectionSeverity, onPorosity, onWeight,
  roots, lengths, onRoots, onLengths,
}: {
  mode: "SINGLE" | "ROOTS_LENGTHS"; onMode: (value: "SINGLE" | "ROOTS_LENGTHS") => void;
  serviceType: EmployeeServiceType; onServiceType: (value: EmployeeServiceType) => void;
  serviceIntent?: "DYE_LIFT_LOWLIGHT" | undefined; onServiceIntent: (value: "DYE_LIFT_LOWLIGHT" | undefined) => void;
  hairHistory: HairHistory; currentShade: string; targetLevel: string; targetReflection: string;
  greyPercentage: number | null; unwantedReflection?: UnwantedReflection | undefined; unwantedReflectionSeverity?: UnwantedReflectionSeverity | undefined; greyCoverageStrategy?: "FULL_COVERAGE" | "GREY_BLENDING" | undefined; onGreyCoverageStrategy: (value: "FULL_COVERAGE" | "GREY_BLENDING" | undefined) => void; porosity: HairPorosity; weight: string; stubbornGrey: boolean;
  hairCondition: EmployeeHairCondition; onHairCondition: (value: EmployeeHairCondition) => void;
  longHairDilution: boolean; onLongHairDilution: (value: boolean) => void;
  zeroZeroUse: EmployeeZeroZeroUse; onZeroZeroUse: (value: EmployeeZeroZeroUse) => void;
  correctorReinforcement: "NONE" | "LIGHT" | "STRONG"; onCorrectorReinforcement: (value: "NONE" | "LIGHT" | "STRONG") => void;
  zeroZeroRemovalStrength: "LIGHT" | "STRONG"; onZeroZeroRemovalStrength: (value: "LIGHT" | "STRONG") => void;
  strandTestAccepted: boolean; onStrandTestAccepted: (value: boolean) => void;
  lengthsServiceType: "DYE" | "TONER" | "CHROMA"; onLengthsServiceType: (value: "DYE" | "TONER" | "CHROMA") => void;
  lengthsTargetLevel: string; lengthsTargetReflection: string;
  onLengthsTargetLevel: (value: string) => void; onLengthsTargetReflection: (value: string) => void;
  onHairHistory: (value: HairHistory) => void; onCurrentShade: (value: string) => void;
  onTargetLevel: (value: string) => void; onTargetReflection: (value: string) => void;
  onGreyPercentage: (value: number) => void; onUnwantedReflection: (value: UnwantedReflection | undefined) => void; onUnwantedReflectionSeverity: (value: UnwantedReflectionSeverity | undefined) => void; onPorosity: (value: HairPorosity) => void;
  onWeight: (value: string) => void; onStubbornGrey: (value: boolean) => void;
  roots: EmployeeRegionFormValues; lengths: EmployeeRegionFormValues;
  onRoots: (value: EmployeeRegionFormValues) => void; onLengths: (value: EmployeeRegionFormValues) => void;
}) {
  const reflectionOptions = targetReflectionOptionsForLevel(targetLevel);
  const totalWeightLabel = serviceType === "TONER"
    ? "وزن التونر الكلي قبل الأكسجين بالغرام"
    : serviceType === "CHROMA"
      ? "وزن الكروما الكلي قبل الأكسجين بالغرام"
      : "وزن اللون الكلي قبل الأكسجين بالغرام";
  function correctorReinforcementField() {
    if (serviceType !== "DYE") return null;
    const mixedDye = mode === "ROOTS_LENGTHS" && serviceType === "DYE" && lengthsServiceType !== "DYE";
    const label = mixedDye ? "بدنا نقوّي انعكاس الجذور؟" : "بدنا نقوّي الانعكاس؟";
    return <label className="employee-input-field">{label}
      <select aria-label="بدنا نقوّي الانعكاس؟" value={correctorReinforcement}
        onChange={(event) => onCorrectorReinforcement(event.target.value === "LIGHT" ? "LIGHT" : event.target.value === "STRONG" ? "STRONG" : "NONE")}>
        <option value="NONE">لا</option>
        <option value="LIGHT">تقوية خفيفة</option>
        <option value="STRONG">تقوية قوية</option>
      </select>
    </label>;
  }
  function tonerTargetField() {
    return <label className="employee-input-field">كود التونر الهدف
      <select aria-label="كود التونر الهدف" value={targetReflection} onChange={(event) => {
        onTargetLevel("10"); onTargetReflection(event.target.value);
      }} required>
        <option value="">اختاري كود التونر</option>
        {tonerTargetOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </label>;
  }
  function chromaTargetField() {
    return <label className="employee-input-field">كود الكروما الهدف
      <select aria-label="كود الكروما الهدف" value={targetReflection} onChange={(event) => {
        onTargetLevel("CHROMA"); onTargetReflection(event.target.value);
      }} required>
        <option value="">اختاري كود الكروما</option>
        {chromaTargetOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </label>;
  }
  function fantasyPastelFields() { return <>
    <label className="employee-input-field">تاريخ الشعر<select aria-label="تاريخ الشعر" value={hairHistory} onChange={(event) => { if (isHairHistory(event.target.value)) onHairHistory(event.target.value); }} required><option value="">اختاري تاريخ الشعر</option><option value="NATURAL">طبيعي</option><option value="PREVIOUSLY_COLORED">مصبوغ تجميلياً</option><option value="PREVIOUSLY_LIGHTENED">مفتّح مسبقاً</option></select></label>
    <label className="employee-input-field">حالة الشعر؟<select aria-label="تقييم سلامة الشعر" value={hairCondition} onChange={(event) => { const value = event.target.value; if (value === "HEALTHY" || value === "DRY_OR_SLIGHTLY_DAMAGED" || value === "CLEARLY_DAMAGED" || value === "ELASTIC_OR_BREAKING") onHairCondition(value); }}><option value="HEALTHY">سليم</option><option value="DRY_OR_SLIGHTLY_DAMAGED">جاف أو متضرر شوي</option><option value="CLEARLY_DAMAGED">متضرر بوضوح</option><option value="ELASTIC_OR_BREAKING">مطاطي أو بيقطع</option></select></label>
    <label className="employee-input-field">المستوى الحالي<select aria-label="المستوى الحالي" value={currentShade} onChange={(event) => onCurrentShade(event.target.value)} required><option value="">اختاري المستوى الحالي</option>{currentShadeOptions.filter((option) => option.code === "9" || option.code === "10").map((option) => <option key={option.code} value={option.code}>{option.label}</option>)}</select></label>
    <div className="employee-input-field employee-grey-field"><label htmlFor="employee-grey-percentage">نسبة الشيب</label><output htmlFor="employee-grey-percentage">{greyPercentage === null ? "غير محددة" : `نسبة الشيب: ${greyPercentage}%`}</output><input id="employee-grey-percentage" type="range" min="0" max="100" step="1" value={greyPercentage ?? 0} aria-label="نسبة الشيب من صفر إلى مئة بالمئة" onChange={(event) => onGreyPercentage(Number(event.target.value))} onPointerUp={(event) => onGreyPercentage(Number(event.currentTarget.value))} /></div>
    <fieldset className="employee-input-field employee-porosity"><legend>المسامية</legend><div className="employee-porosity-options">{porosityOptions.map((option) => <button type="button" key={option.value} aria-pressed={porosity === option.value} className={porosity === option.value ? "selected" : ""} onClick={() => onPorosity(option.value)}>{option.label}</button>)}</div></fieldset>
    <label className="employee-input-field">درجة الفانتازيا<select aria-label="درجة الفانتازيا" value={targetReflection} onChange={(event) => onTargetReflection(event.target.value)} required><option value="">اختاري درجة فانتازيا</option>{fantasyPastelShadeOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
    <label className="employee-input-field">قوة الباستيل<select aria-label="قوة الباستيل" value={targetLevel} onChange={(event) => onTargetLevel(event.target.value)} required><option value="">اختاري قوة الباستيل</option><option value="LIGHT">باستيل خفيف</option><option value="CLEAR">باستيل واضح</option></select></label>
    <label className="employee-input-field employee-weight-field">وزن اللون الكلي قبل الأكسجين بالغرام<input aria-label="وزن اللون الكلي قبل الأكسجين بالغرام" type="number" min="0.1" step="0.1" inputMode="decimal" value={weight} onChange={(event) => onWeight(event.target.value)} placeholder="مثال: 60" /></label>
  </>; }
  function zeroZeroRemovalFields() { return <>
    <label className="employee-input-field">تاريخ الشعر
      <select aria-label="تاريخ الشعر" value={hairHistory} onChange={(event) => { if (isHairHistory(event.target.value)) onHairHistory(event.target.value); }} required>
        <option value="">اختاري تاريخ الشعر</option><option value="NATURAL">طبيعي</option><option value="PREVIOUSLY_COLORED">مصبوغ تجميلياً</option><option value="PREVIOUSLY_LIGHTENED">مفتّح مسبقاً</option>
      </select>
    </label>
    <label className="employee-input-field">حالة الشعر؟
      <select aria-label="تقييم سلامة الشعر" value={hairCondition} onChange={(event) => {
        const value = event.target.value;
        if (value === "HEALTHY" || value === "DRY_OR_SLIGHTLY_DAMAGED" || value === "CLEARLY_DAMAGED" || value === "ELASTIC_OR_BREAKING") onHairCondition(value);
      }}>
        <option value="HEALTHY">سليم</option><option value="DRY_OR_SLIGHTLY_DAMAGED">جاف أو متضرر شوي</option><option value="CLEARLY_DAMAGED">متضرر بوضوح</option><option value="ELASTIC_OR_BREAKING">مطاطي أو بيقطع</option>
      </select>
    </label>
    <label className="employee-input-field">المستوى الحالي
      <select aria-label="المستوى الحالي" value={currentShade} onChange={(event) => onCurrentShade(event.target.value)} required>
        <option value="">اختاري المستوى الحالي</option>{currentShadeOptions.filter((option) => (catalogShadeLevel(option.code) ?? 99) <= 7).map((option) => <option key={option.code} value={option.code}>{option.label}</option>)}
      </select>
    </label>
    <div className="employee-input-field employee-grey-field">
      <label htmlFor="employee-grey-percentage">نسبة الشيب</label>
      <output htmlFor="employee-grey-percentage" aria-live="polite">{greyPercentage === null ? "غير محددة" : `نسبة الشيب: ${greyPercentage}%`}</output>
      <input id="employee-grey-percentage" type="range" min="0" max="100" step="1" value={greyPercentage ?? 0} aria-label="نسبة الشيب من صفر إلى مئة بالمئة"
        onChange={(event) => onGreyPercentage(Number(event.target.value))} onPointerUp={(event) => onGreyPercentage(Number(event.currentTarget.value))} />
    </div>
    <fieldset className="employee-input-field employee-porosity"><legend>المسامية</legend><div className="employee-porosity-options">
      {porosityOptions.map((option) => <button type="button" key={option.value} aria-pressed={porosity === option.value} className={porosity === option.value ? "selected" : ""} onClick={() => onPorosity(option.value)}>{option.label}</button>)}
    </div></fieldset>
    <label className="employee-input-field">قوة الإزالة
      <select aria-label="قوة الإزالة" value={zeroZeroRemovalStrength} onChange={(event) => onZeroZeroRemovalStrength(event.target.value === "STRONG" ? "STRONG" : "LIGHT")} required>
        <option value="LIGHT">إزالة خفيفة · 20 Vol · نسبة 1:2</option><option value="STRONG">إزالة أقوى · 30 Vol · نسبة 1:2</option>
      </select>
    </label>
    <label className="employee-input-field">خصلة الاختبار
      <select aria-label="خصلة الاختبار" value={strandTestAccepted ? "ACCEPTED" : "NOT_ACCEPTED"} onChange={(event) => onStrandTestAccepted(event.target.value === "ACCEPTED")} required>
        <option value="ACCEPTED">نتيجتها مقبولة</option><option value="NOT_ACCEPTED">لسا ما عملناها أو نتيجتها مش مقبولة</option>
      </select>
    </label>
    <label className="employee-input-field employee-weight-field">وزن 0/0 قبل الأكسجين بالغرام
      <input aria-label="وزن 0/0 قبل الأكسجين بالغرام" type="number" min="0.1" step="0.1" inputMode="decimal" value={weight} onChange={(event) => onWeight(event.target.value)} placeholder="مثال: 40" />
    </label>
  </>; }
  function toneOnToneFields() {
    const strandOptions = toneOnToneShadeOptionsForCurrentCode(currentShade);
    return <>
      <label className="employee-input-field">تاريخ الشعر
        <select aria-label="تاريخ الشعر" value={hairHistory} onChange={(event) => { if (isHairHistory(event.target.value)) onHairHistory(event.target.value); }} required>
          <option value="">اختاري تاريخ الشعر</option><option value="NATURAL">طبيعي</option><option value="PREVIOUSLY_COLORED">مصبوغ تجميلياً</option><option value="PREVIOUSLY_LIGHTENED">مفتّح مسبقاً</option>
        </select>
      </label>
      <label className="employee-input-field">حالة الشعر؟
        <select aria-label="تقييم سلامة الشعر" value={hairCondition} onChange={(event) => {
          const value = event.target.value;
          if (value === "HEALTHY" || value === "DRY_OR_SLIGHTLY_DAMAGED" || value === "CLEARLY_DAMAGED" || value === "ELASTIC_OR_BREAKING") onHairCondition(value);
        }}>
          <option value="HEALTHY">سليم</option><option value="DRY_OR_SLIGHTLY_DAMAGED">جاف أو متضرر شوي</option><option value="CLEARLY_DAMAGED">متضرر بوضوح</option><option value="ELASTIC_OR_BREAKING">مطاطي أو بيقطع</option>
        </select>
      </label>
      <label className="employee-input-field">لون الشعر الحالي
        <select aria-label="لون الشعر الحالي" value={currentShade} onChange={(event) => onCurrentShade(event.target.value)} required>
          <option value="">اختاري كوداً من الكتالوج</option>{currentShadeOptions.map((option) => <option key={option.code} value={option.code}>{option.label}</option>)}
        </select>
      </label>
      <div className="employee-input-field employee-grey-field">
        <label htmlFor="employee-grey-percentage">نسبة الشيب</label>
        <output htmlFor="employee-grey-percentage" aria-live="polite">{greyPercentage === null ? "غير محددة" : `نسبة الشيب: ${greyPercentage}%`}</output>
        <input id="employee-grey-percentage" type="range" min="0" max="100" step="1" value={greyPercentage ?? 0} aria-label="نسبة الشيب من صفر إلى مئة بالمئة"
          onChange={(event) => onGreyPercentage(Number(event.target.value))} onPointerUp={(event) => onGreyPercentage(Number(event.currentTarget.value))} />
      </div>
      <fieldset className="employee-input-field employee-porosity"><legend>المسامية</legend><div className="employee-porosity-options">
        {porosityOptions.map((option) => <button type="button" key={option.value} aria-pressed={porosity === option.value} className={porosity === option.value ? "selected" : ""} onClick={() => onPorosity(option.value)}>{option.label}</button>)}
      </div></fieldset>
      <label className="employee-input-field">درجة الخصل
        <select aria-label="درجة الخصل" value={strandOptions.some((option) => option.value === targetReflection) ? targetReflection : ""}
          onChange={(event) => onTargetReflection(event.target.value)} required>
          <option value="">اختاري درجة خصل</option>{strandOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      </label>
      <label className="employee-input-field">قوة الخصل
        <select aria-label="قوة الخصل" value={targetLevel} onChange={(event) => onTargetLevel(event.target.value)} required>
          <option value="">اختاري قوة الخصل</option><option value="SOFT">خصل ناعمة · 50% درجة الخصل + 50% 0/0</option><option value="DEFINED">خصل واضحة · 75% درجة الخصل + 25% 0/0</option>
        </select>
      </label>
      <label className="employee-input-field employee-weight-field">وزن اللون الكلي قبل الأكسجين بالغرام
        <input aria-label="وزن اللون الكلي قبل الأكسجين بالغرام" type="number" min="0.1" step="0.1" inputMode="decimal" value={weight} onChange={(event) => onWeight(event.target.value)} placeholder="مثال: 60" />
      </label>
    </>;
  }
  function clearGlossFields() { return <>
    <label className="employee-input-field">تاريخ الشعر<select aria-label="تاريخ الشعر" value={hairHistory} onChange={(event) => { if (isHairHistory(event.target.value)) onHairHistory(event.target.value); }} required>
      <option value="">اختاري تاريخ الشعر</option><option value="NATURAL">طبيعي، بدون صبغة أو سحب لون</option><option value="PREVIOUSLY_COLORED">مصبوغ تجميلياً</option><option value="PREVIOUSLY_LIGHTENED">مفتّح سابقاً</option></select></label>
    <label className="employee-input-field">حالة الشعر؟<select aria-label="تقييم سلامة الشعر" value={hairCondition} onChange={(event) => {
      const value = event.target.value; if (value === "HEALTHY" || value === "DRY_OR_SLIGHTLY_DAMAGED" || value === "CLEARLY_DAMAGED" || value === "ELASTIC_OR_BREAKING") onHairCondition(value);
    }}><option value="HEALTHY">سليم</option><option value="DRY_OR_SLIGHTLY_DAMAGED">جاف أو متضرر شوي</option><option value="CLEARLY_DAMAGED">متضرر بوضوح</option><option value="ELASTIC_OR_BREAKING">مطاطي أو بيقطع</option></select></label>
    <label className="employee-input-field">المستوى الحالي<select aria-label="المستوى الحالي" value={currentShade} onChange={(event) => onCurrentShade(event.target.value)} required>
      <option value="">اختاري المستوى الحالي</option>{currentShadeOptions.map((option) => <option key={option.code} value={option.code}>{option.label}</option>)}</select></label>
    <div className="employee-input-field employee-grey-field"><label htmlFor="employee-grey-percentage">نسبة الشيب</label>
      <output htmlFor="employee-grey-percentage" aria-live="polite">{greyPercentage === null ? "نسبة الشيب: غير محددة" : `نسبة الشيب: ${greyPercentage}%`}</output>
      {greyPercentage === null && <p>حددي نسبة الشيب، حتى لو كانت 0%.</p>}
      <input id="employee-grey-percentage" type="range" min="0" max="100" step="1" value={greyPercentage ?? 0} aria-label="نسبة الشيب من صفر إلى مئة بالمئة"
        onChange={(event) => onGreyPercentage(Number(event.target.value))} onPointerUp={(event) => onGreyPercentage(Number(event.currentTarget.value))} /></div>
    <fieldset className="employee-input-field employee-porosity"><legend>المسامية</legend><div className="employee-porosity-options">{porosityOptions.map((option) =>
      <button type="button" key={option.value} aria-pressed={porosity === option.value} className={porosity === option.value ? "selected" : ""} onClick={() => onPorosity(option.value)}>{option.label}</button>)}</div></fieldset>
    <label className="employee-input-field employee-weight-field">وزن 0/0 بالغرام<input aria-label="وزن 0/0 بالغرام" type="number" min="0.01" step="0.1" inputMode="decimal" value={weight}
      onChange={(event) => onWeight(event.target.value)} placeholder="مثال: 60" /></label>
  </>; }
  function sharedTargetFields() {
    const targetScope = serviceType === "DYE" && lengthsServiceType !== "DYE" ? "للجذور" : "للمنطقتين";
    return <>{serviceType === "TONER" ? tonerTargetField() : serviceType === "CHROMA" ? chromaTargetField() : <fieldset className="employee-input-field employee-target-field">
      <legend>اللون المطلوب {targetScope}</legend><div className="employee-target-pair">
        <label>المستوى المطلوب {targetScope}
          <select aria-label={`المستوى المطلوب ${targetScope}`} value={targetLevelOptions.includes(targetLevel) ? targetLevel : ""} onChange={(event) => {
            const next = event.target.value;
            onTargetLevel(next);
            if (Number.isInteger(Number(next)) && targetReflection &&
                !targetReflectionOptionsForLevel(next).some((option) => option.value === targetReflection)) onTargetReflection("");
          }} required>
            <option value="">اختاري المستوى</option>{targetLevelOptions.map((level) => <option key={level} value={level}>{level}</option>)}
          </select>
        </label>
        <label>الانعكاس المطلوب {targetScope}
          <select aria-label={`الانعكاس المطلوب ${targetScope}`} value={targetReflection} onChange={(event) => onTargetReflection(event.target.value)} required>
            <option value="">اختاري الانعكاس</option>{reflectionOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>
      </div>
    </fieldset>}{correctorReinforcementField()}</>;
  }
  function regionFields(title: "الجذور" | "الأطوال", values: EmployeeRegionFormValues, update: (next: EmployeeRegionFormValues) => void, zoneServiceType: "DYE" | "TONER" | "CHROMA") {
    const id = title === "الجذور" ? "roots" : "lengths";
    const regionName = title === "الجذور" ? "للجذور" : "للأطوال";
    const regionWeightLabel = zoneServiceType === "TONER"
      ? `وزن التونر ${regionName} (غ)`
      : zoneServiceType === "CHROMA"
        ? `وزن الكروما ${regionName} (غ)`
        : `وزن صبغة ${title} (غ)`;
    return <fieldset className="employee-input-region-card" aria-label={`مدخلات ${title}`}>
      <legend>تشخيص {title}</legend>
      <label className="employee-input-field">تاريخ الشعر - {title}
        <select aria-label={`تاريخ الشعر - ${title}`} value={values.hairHistory} onChange={(event) => { if (isHairHistory(event.target.value)) update({ ...values, hairHistory: event.target.value }); }} required>
          <option value="">اختاري تاريخ الشعر</option><option value="NATURAL">طبيعي، بدون صبغة أو سحب لون</option>
          <option value="PREVIOUSLY_COLORED">مصبوغ سابقاً</option><option value="PREVIOUSLY_LIGHTENED">مسحوب أو مفتّح سابقاً</option>
        </select>
      </label>
      <label className="employee-input-field">حالة الشعر؟ - {title}
        <select aria-label={`تقييم سلامة الشعر - ${title}`} value={values.hairCondition} onChange={(event) => {
          const value = event.target.value;
          if (value === "HEALTHY" || value === "DRY_OR_SLIGHTLY_DAMAGED" || value === "CLEARLY_DAMAGED" || value === "ELASTIC_OR_BREAKING") update({ ...values, hairCondition: value });
        }}>
          <option value="HEALTHY">سليم</option>
          <option value="DRY_OR_SLIGHTLY_DAMAGED">جاف أو تالف شوي</option>
          <option value="CLEARLY_DAMAGED">تالف واضح</option>
          <option value="ELASTIC_OR_BREAKING">مطاطي أو بيقطع</option>
        </select>
        <small>المطاطي بيشد مثل المطاط أو بيقطع وهو مبلول، والتالف الواضح خشن وبيقطع بسهولة أو أطرافه محروقة.</small>
      </label>
      <label className="employee-input-field">لون الشعر الحالي - {title}
        <select aria-label={`لون الشعر الحالي - ${title}`} value={values.currentShade} onChange={(event) => update({ ...values, currentShade: event.target.value })} required>
          <option value="">اختاري كوداً من الكتالوج</option>{currentShadeOptions.map((option) => <option key={option.code} value={option.code}>{option.label}</option>)}
        </select>
      </label>
      {zoneServiceType === "DYE" && serviceType === "DYE" && mode === "ROOTS_LENGTHS" && <label className="employee-input-field">نية خدمة الصبغة - {title}
        <select aria-label={`نية خدمة الصبغة - ${title}`} value={values.serviceIntent ?? ""} onChange={(event) =>
          update({ ...values, serviceIntent: event.target.value === "DYE_LIFT_LOWLIGHT" ? "DYE_LIFT_LOWLIGHT" : undefined })}>
          <option value="">صبغة عادية</option><option value="DYE_LIFT_LOWLIGHT">رفع / لولايت</option>
        </select>
      </label>}
      {title === "الأطوال" && mode === "ROOTS_LENGTHS" && serviceType === "DYE" && (
        zoneServiceType === "TONER" ? <label className="employee-input-field">كود التونر للأطوال
          <select aria-label="كود التونر للأطوال" value={lengthsTargetReflection} onChange={(event) => onLengthsTargetReflection(event.target.value)} required>
            <option value="">اختاري كود التونر</option>{tonerTargetOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label> : zoneServiceType === "CHROMA" ? <label className="employee-input-field">كود Chroma للأطوال
          <select aria-label="كود Chroma للأطوال" value={lengthsTargetReflection} onChange={(event) => onLengthsTargetReflection(event.target.value)} required>
            <option value="">اختاري كود Chroma</option>{chromaTargetOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label> : null
      )}
      <div className="employee-input-field employee-grey-field">
        <label htmlFor={`employee-grey-${id}`}>نسبة الشيب - {title}</label>
        <output htmlFor={`employee-grey-${id}`} aria-live="polite">{values.greyPercentage === null ? "نسبة الشيب: غير محددة" : `نسبة الشيب: ${values.greyPercentage}%`}</output>
        {values.greyPercentage === null && <p>حرّكي المؤشر لتأكيد النسبة، حتى لو كانت 0%.</p>}
        <input id={`employee-grey-${id}`} type="range" min="0" max="100" step="1" value={values.greyPercentage ?? 0}
          aria-label={`نسبة الشيب - ${title}`} onChange={(event) => update({ ...values, greyPercentage: Number(event.target.value), greyCoverageStrategy: Number(event.target.value) === 0 ? undefined : values.greyCoverageStrategy })}
          onPointerUp={(event) => update({ ...values, greyPercentage: Number(event.currentTarget.value), greyCoverageStrategy: Number(event.currentTarget.value) === 0 ? undefined : values.greyCoverageStrategy })} />
      </div>
      {zoneServiceType === "DYE" && targetLevel !== "12" && (values.greyPercentage ?? 0) > 0 && <label className="employee-input-field">هدف التعامل مع الشيب - {title}<select aria-label={`هدف التعامل مع الشيب - ${title}`} value={values.greyCoverageStrategy ?? ""} onChange={(event) => update({ ...values, greyCoverageStrategy: event.target.value === "FULL_COVERAGE" || event.target.value === "GREY_BLENDING" ? event.target.value : undefined })} required><option value="">اختاري هدف الخدمة</option><option value="FULL_COVERAGE">تغطية الشيب قدر الإمكان</option><option value="GREY_BLENDING">دمج الشيب وتخفيف وضوحه</option></select><small>هالاختيار بيوثّق هدف الخدمة فقط؛ نسب اللون الهدف وNatural بتتحدد حسب شريط نسبة الشيب المعتمد، وما بتتغير بسبب اختيار الهدف.</small></label>}
      {zoneServiceType === "DYE" && targetLevel !== "12" && <fieldset className="employee-input-field">
        <legend>الانعكاس المزعج الموجود - {title}</legend>
        <select aria-label={`الانعكاس المزعج الموجود - ${title}`} value={values.unwantedReflection ?? ""} onChange={(event) => {
          const value = event.target.value;
          const reflection = value === "NONE" || value === "RED" || value === "ORANGE" || value === "YELLOW" || value === "GREEN" || value === "UNKNOWN" ? value : undefined;
          update({ ...values, unwantedReflection: reflection, unwantedReflectionSeverity: reflection === "NONE" || reflection === "UNKNOWN" ? undefined : values.unwantedReflectionSeverity });
        }}>
          <option value="">اختاري التشخيص</option><option value="NONE">ما في</option><option value="RED">أحمر</option><option value="ORANGE">نحاسي</option><option value="YELLOW">أصفر</option><option value="GREEN">أخضر</option><option value="UNKNOWN">مش متأكدة</option>
        </select>
        {(values.unwantedReflection === "RED" || values.unwantedReflection === "ORANGE" || values.unwantedReflection === "YELLOW" || values.unwantedReflection === "GREEN") && <label>قديش واضح؟
          <select aria-label={`قديش واضح؟ - ${title}`} value={values.unwantedReflectionSeverity ?? ""} onChange={(event) => update({ ...values, unwantedReflectionSeverity: event.target.value === "LIGHT" || event.target.value === "MEDIUM" || event.target.value === "STRONG" ? event.target.value : undefined })}>
            <option value="">اختاري الشدة</option><option value="LIGHT">خفيف</option><option value="MEDIUM">واضح</option><option value="STRONG">قوي</option>
          </select>
        </label>}
      </fieldset>}
      <label className="employee-input-field">الشيب عنيد؟ <input type="checkbox" aria-label={`الشيب عنيد - ${title}`} checked={values.stubbornGrey} onChange={(event) => update({ ...values, stubbornGrey: event.target.checked })} /><small>إذا الصبغة قبل ما غطّت الشيب، أو الشعرة قاسية وسميكة.</small></label>
      <fieldset className="employee-input-field employee-porosity"><legend>المسامية - {title}</legend>
        <div className="employee-porosity-options">
          {porosityOptions.map((option) =>
            <button type="button" key={option.value} aria-label={`المسامية - ${title}: ${option.label}`}
              aria-pressed={values.porosity === option.value} className={values.porosity === option.value ? "selected" : ""}
              onClick={() => update({ ...values, porosity: option.value })}>{option.label}</button>)}
        </div>
      </fieldset>
      {zoneServiceType === "DYE" && targetLevel !== "12" && <label className="employee-input-field">استعمال 0/0
        <select aria-label={`استعمال 0/0 - ${title}`} value={values.zeroZeroUse}
          onChange={(event) => update({ ...values, zeroZeroUse: event.target.value === "LIGHT_DILUTION" ? "LIGHT_DILUTION" : event.target.value === "STRONG_DILUTION" ? "STRONG_DILUTION" : event.target.value === "RESISTANT_GREY" ? "RESISTANT_GREY" : event.target.value === "LIGHTENING_ENHANCEMENT" ? "LIGHTENING_ENHANCEMENT" : "NONE" })}>
          <option value="NONE">بدون</option><option value="LIGHT_DILUTION">تخفيف خفيف</option>
          <option value="STRONG_DILUTION">تخفيف قوي</option><option value="RESISTANT_GREY">مساعدة شيب عنيد</option><option value="LIGHTENING_ENHANCEMENT">تقوية تفتيح</option>
        </select>
        {values.zeroZeroUse === "LIGHTENING_ENHANCEMENT" && <small>0/0 لتقوية التفتيح وتخفيف الدفء غير المرغوب</small>}
      </label>}
      {zoneServiceType === "TONER" && <label className="employee-input-field">شعر طويل وبدنا نخفف التونر 1:2؟
        <input type="checkbox" aria-label={`شعر طويل وبدنا نخفف التونر 1:2؟ - ${title}`} checked={values.longHairDilution}
          onChange={(event) => update({ ...values, longHairDilution: event.target.checked })} />
      </label>}
      <label className="employee-input-field employee-weight-field">{regionWeightLabel}
        <input aria-label={regionWeightLabel} type="number" min="0.01" step="any" inputMode="decimal" value={values.weight}
          onChange={(event) => update({ ...values, weight: event.target.value })} placeholder="مثال: 30" />
      </label>
    </fieldset>;
  }
  return <section className="employee-input-form" aria-label="مدخلات الموظفة">
    <label className="employee-input-field">نوع الخدمة؟
      <select aria-label="نوع الخدمة؟" value={serviceType} onChange={(event) => onServiceType(event.target.value === "TONER" ? "TONER" : event.target.value === "CHROMA" ? "CHROMA" : event.target.value === "CLEAR_GLOSS" ? "CLEAR_GLOSS" : event.target.value === "FANTASY_PASTEL" ? "FANTASY_PASTEL" : event.target.value === "TONE_ON_TONE_STRANDS" ? "TONE_ON_TONE_STRANDS" : event.target.value === "ZERO_ZERO_COLOUR_REMOVAL" ? "ZERO_ZERO_COLOUR_REMOVAL" : "DYE")}>
        <option value="DYE">صبغة</option><option value="TONER">تونر</option><option value="CHROMA">كروما (Chroma)</option><option value="CLEAR_GLOSS">غلوس شفاف 0/0</option><option value="FANTASY_PASTEL">فانتازيا باستيل 0/0</option><option value="TONE_ON_TONE_STRANDS">خصل tone-on-tone 0/0</option><option value="ZERO_ZERO_COLOUR_REMOVAL">إزالة لون 0/0</option>
      </select>
    </label>
    {serviceType !== "CLEAR_GLOSS" && serviceType !== "FANTASY_PASTEL" && serviceType !== "TONE_ON_TONE_STRANDS" && serviceType !== "ZERO_ZERO_COLOUR_REMOVAL" && <label className="employee-input-field">وضع الشغل
      <select aria-label="وضع الشغل" value={mode} onChange={(event) => { if (isEmployeeMode(event.target.value)) onMode(event.target.value); }}>
        <option value="SINGLE">الشعر كله حالة وحدة</option><option value="ROOTS_LENGTHS">الجذور غير الأطوال</option>
      </select>
    </label>}
    {mode === "SINGLE" && serviceType === "DYE" && <label className="employee-input-field">نية خدمة الصبغة
      <select aria-label="نية خدمة الصبغة" value={serviceIntent ?? ""} onChange={(event) => onServiceIntent(event.target.value === "DYE_LIFT_LOWLIGHT" ? "DYE_LIFT_LOWLIGHT" : undefined)}>
        <option value="">صبغة عادية</option><option value="DYE_LIFT_LOWLIGHT">رفع / لولايت</option>
      </select>
    </label>}
    {mode === "SINGLE" ? (serviceType === "CLEAR_GLOSS" ? clearGlossFields() : serviceType === "FANTASY_PASTEL" ? fantasyPastelFields() : serviceType === "TONE_ON_TONE_STRANDS" ? toneOnToneFields() : serviceType === "ZERO_ZERO_COLOUR_REMOVAL" ? zeroZeroRemovalFields() : <>
      <label className="employee-input-field">تاريخ الشعر
        <select value={hairHistory} onChange={(event) => { if (isHairHistory(event.target.value)) onHairHistory(event.target.value); }} required>
          <option value="">اختاري تاريخ الشعر</option><option value="NATURAL">طبيعي، بدون صبغة أو سحب لون</option>
          <option value="PREVIOUSLY_COLORED">مصبوغ سابقاً</option><option value="PREVIOUSLY_LIGHTENED">مسحوب أو مفتّح سابقاً</option>
        </select>
      </label>
      <label className="employee-input-field">حالة الشعر؟
        <select aria-label="تقييم سلامة الشعر" value={hairCondition} onChange={(event) => {
          const value = event.target.value;
          if (value === "HEALTHY" || value === "DRY_OR_SLIGHTLY_DAMAGED" || value === "CLEARLY_DAMAGED" || value === "ELASTIC_OR_BREAKING") onHairCondition(value);
        }}>
          <option value="HEALTHY">سليم</option>
          <option value="DRY_OR_SLIGHTLY_DAMAGED">جاف أو تالف شوي</option>
          <option value="CLEARLY_DAMAGED">تالف واضح</option>
          <option value="ELASTIC_OR_BREAKING">مطاطي أو بيقطع</option>
        </select>
        <small>المطاطي بيشد مثل المطاط أو بيقطع وهو مبلول، والتالف الواضح خشن وبيقطع بسهولة أو أطرافه محروقة.</small>
      </label>
      <label className="employee-input-field">لون الشعر الحالي
        <select value={currentShade} onChange={(event) => onCurrentShade(event.target.value)} required>
          <option value="">اختاري كوداً من الكتالوج</option>{currentShadeOptions.map((option) => <option key={option.code} value={option.code}>{option.label}</option>)}
        </select>
      </label>
      {serviceType === "TONER" ? tonerTargetField() : serviceType === "CHROMA" ? chromaTargetField() : <fieldset className="employee-input-field employee-target-field"><legend>اللون المطلوب</legend><div className="employee-target-pair">
        <label>المستوى الكسري
          <select value={targetLevelOptions.includes(targetLevel) ? targetLevel : ""} onChange={(event) => {
            const next = event.target.value; onTargetLevel(next);
            if (Number.isInteger(Number(next)) && targetReflection &&
                !targetReflectionOptionsForLevel(next).some((option) => option.value === targetReflection)) onTargetReflection("");
          }} required><option value="">اختاري المستوى</option>{targetLevelOptions.map((level) => <option key={level} value={level}>{level}</option>)}</select>
        </label>
        <label>الانعكاس من الكتالوج
          <select value={targetReflection} onChange={(event) => onTargetReflection(event.target.value)} required>
            <option value="">اختاري الانعكاس</option>{reflectionOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>
      </div></fieldset>}
      {serviceType === "DYE" && targetLevel !== "12" && <fieldset className="employee-input-field"><legend>الانعكاس المزعج الموجود</legend>
        <select aria-label="الانعكاس المزعج الموجود" value={unwantedReflection ?? ""} onChange={(event) => {
          const value = event.target.value;
          const reflection = value === "NONE" || value === "RED" || value === "ORANGE" || value === "YELLOW" || value === "GREEN" || value === "UNKNOWN" ? value : undefined;
          onUnwantedReflection(reflection);
          if (reflection === "NONE" || reflection === "UNKNOWN") onUnwantedReflectionSeverity(undefined);
        }}>
          <option value="">اختاري التشخيص</option><option value="NONE">ما في</option><option value="RED">أحمر</option><option value="ORANGE">نحاسي</option><option value="YELLOW">أصفر</option><option value="GREEN">أخضر</option><option value="UNKNOWN">مش متأكدة</option>
        </select>
        {(unwantedReflection === "RED" || unwantedReflection === "ORANGE" || unwantedReflection === "YELLOW" || unwantedReflection === "GREEN") && <label>قديش واضح؟
          <select aria-label="قديش واضح؟" value={unwantedReflectionSeverity ?? ""} onChange={(event) => onUnwantedReflectionSeverity(event.target.value === "LIGHT" || event.target.value === "MEDIUM" || event.target.value === "STRONG" ? event.target.value : undefined)}>
            <option value="">اختاري الشدة</option><option value="LIGHT">خفيف</option><option value="MEDIUM">واضح</option><option value="STRONG">قوي</option>
          </select>
        </label>}
      </fieldset>}
      {correctorReinforcementField()}
      {serviceType === "DYE" && targetLevel !== "12" && <label className="employee-input-field">استعمال 0/0
        <select aria-label="استعمال 0/0" value={zeroZeroUse}
          onChange={(event) => onZeroZeroUse(event.target.value === "LIGHT_DILUTION" ? "LIGHT_DILUTION" : event.target.value === "STRONG_DILUTION" ? "STRONG_DILUTION" : event.target.value === "RESISTANT_GREY" ? "RESISTANT_GREY" : event.target.value === "LIGHTENING_ENHANCEMENT" ? "LIGHTENING_ENHANCEMENT" : "NONE")}>
          <option value="NONE">بدون</option><option value="LIGHT_DILUTION">تخفيف خفيف</option>
          <option value="STRONG_DILUTION">تخفيف قوي</option><option value="RESISTANT_GREY">مساعدة شيب عنيد</option>
          <option value="LIGHTENING_ENHANCEMENT">تقوية تفتيح</option>
        </select>
        {zeroZeroUse === "LIGHTENING_ENHANCEMENT" && <small>0/0 لتقوية التفتيح وتخفيف الدفء غير المرغوب</small>}
      </label>}
      {serviceType === "TONER" && <label className="employee-input-field">شعر طويل وبدنا نخفف التونر 1:2؟
        <input type="checkbox" aria-label="شعر طويل وبدنا نخفف التونر 1:2؟" checked={longHairDilution}
          onChange={(event) => onLongHairDilution(event.target.checked)} />
      </label>}
      <div className="employee-input-field employee-grey-field">
        <label htmlFor="employee-grey-percentage">نسبة الشيب</label>
        <output htmlFor="employee-grey-percentage" aria-live="polite">{greyPercentage === null ? "نسبة الشيب: غير محددة" : `نسبة الشيب: ${greyPercentage}%`}</output>
        {greyPercentage === null && <p>حرّكي المؤشر لتأكيد النسبة، حتى لو كانت 0%.</p>}
        <input id="employee-grey-percentage" type="range" min="0" max="100" step="1" value={greyPercentage ?? 0}
          aria-label="نسبة الشيب من صفر إلى مئة بالمئة" onChange={(event) => onGreyPercentage(Number(event.target.value))}
          onPointerUp={(event) => onGreyPercentage(Number(event.currentTarget.value))} />
      </div>
      {serviceType === "DYE" && targetLevel !== "12" && (greyPercentage ?? 0) > 0 && <label className="employee-input-field">استراتيجية تغطية الشيب<select aria-label="استراتيجية تغطية الشيب" value={greyCoverageStrategy ?? ""} onChange={(event) => onGreyCoverageStrategy(event.target.value === "FULL_COVERAGE" || event.target.value === "GREY_BLENDING" ? event.target.value : undefined)} required><option value="">اختاري استراتيجية الشيب</option><option value="FULL_COVERAGE">تغطية كاملة — نغطي الشيب قد ما بنقدر.</option><option value="GREY_BLENDING">دمج الشيب — نخفف ظهور الشيب ونخلي الانعكاس أوضح.</option></select></label>}
      <label className="employee-input-field">الشيب عنيد؟ <input type="checkbox" aria-label="الشيب عنيد؟" checked={stubbornGrey} onChange={(event) => onStubbornGrey(event.target.checked)} /><small>إذا الصبغة قبل ما غطّت الشيب، أو الشعرة قاسية وسميكة.</small></label>
      <fieldset className="employee-input-field employee-porosity"><legend>المسامية</legend><div className="employee-porosity-options">
        {porosityOptions.map((option) =>
          <button type="button" key={option.value} aria-pressed={porosity === option.value} className={porosity === option.value ? "selected" : ""}
            onClick={() => onPorosity(option.value)}>{option.label}</button>)}
      </div></fieldset>
      <label className="employee-input-field employee-weight-field">{totalWeightLabel}
        <input aria-label={totalWeightLabel} type="number" min="0.01" step="any" inputMode="decimal" value={weight} onChange={(event) => onWeight(event.target.value)} placeholder="مثال: 60" />
      </label>
    </>) : <>
      {serviceType === "DYE" && <label className="employee-input-field">خدمة الأطوال
        <select aria-label="خدمة الأطوال" value={lengthsServiceType} onChange={(event) => onLengthsServiceType(event.target.value === "TONER" ? "TONER" : event.target.value === "CHROMA" ? "CHROMA" : "DYE")}>
          <option value="DYE">صبغة</option><option value="TONER">تونر</option><option value="CHROMA">Chroma</option>
        </select>
      </label>}
      {sharedTargetFields()}
      <div className="employee-input-regions">{regionFields("الجذور", roots, onRoots, serviceType === "CLEAR_GLOSS" || serviceType === "FANTASY_PASTEL" || serviceType === "TONE_ON_TONE_STRANDS" || serviceType === "ZERO_ZERO_COLOUR_REMOVAL" ? "DYE" : serviceType)}{regionFields("الأطوال", lengths, onLengths, serviceType === "DYE" ? lengthsServiceType : serviceType === "CLEAR_GLOSS" || serviceType === "FANTASY_PASTEL" || serviceType === "TONE_ON_TONE_STRANDS" || serviceType === "ZERO_ZERO_COLOUR_REMOVAL" ? "DYE" : serviceType)}</div>
    </>}
  </section>;
}
