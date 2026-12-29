import { COMPLEMENTARY_FAMILY, type ColorFamily, type PigmentObservation } from "../domain/color-theory/color-theory.js";

const familyLabels: Record<ColorFamily | "unclear", string> = {
  red: "أحمر",
  orange: "برتقالي",
  yellow: "أصفر",
  green: "أخضر",
  blue: "أزرق",
  violet: "بنفسجي",
  unclear: "غير واضح"
};

const intensityLabels: Record<PigmentObservation["intensity"], string> = {
  subtle: "خفيف",
  moderate: "متوسط",
  strong: "قوي",
  unclear: "غير محدد"
};

export function ZonePigmentFields({ value, onChange }: {
  value: PigmentObservation | undefined;
  onChange: (value: PigmentObservation) => void;
}) {
  const observation = value ?? { dominantFamily: "unclear" as const, intensity: "unclear" as const };
  const complementary = observation.dominantFamily === "unclear"
    ? null
    : COMPLEMENTARY_FAMILY[observation.dominantFamily];

  return <>
    <div className="diagnosis-fields">
      <label>الصبغة الأساسية الظاهرة
        <select value={observation.dominantFamily} onChange={(event) => onChange({
          ...observation,
          dominantFamily: event.target.value as ColorFamily | "unclear"
        })}>
          {Object.entries(familyLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <label>شدة الصبغة الظاهرة
        <select value={observation.intensity} onChange={(event) => onChange({
          ...observation,
          intensity: event.target.value as PigmentObservation["intensity"]
        })}>
          {Object.entries(intensityLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
    </div>
    <p className="assessment-boundary">
      {complementary
        ? `المقابل النظري: ${familyLabels[complementary]} — مرجع عجلة الألوان فقط.`
        : "لا يمكن تحديد المقابل النظري قبل وضوح الصبغة الأساسية."}
      {" "}هذا لا يحدد مصحح Elgon أو كوده أو جرعته.
    </p>
  </>;
}
