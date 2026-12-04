import type { SalonExperienceCase } from "../domain/outcomes/salon-experience.js";
import { ChoiceField, FieldGroup, TextField } from "./ExperienceFields.js";

const conditionOptions = [
  { value: "HEALTHY", label: "سليم" }, { value: "dry", label: "جاف" },
  { value: "porous", label: "مسامي" }, { value: "damaged", label: "متضرر" },
  { value: "elasticity", label: "مشكلة مرونة" }, { value: "unknown", label: "غير معروف" }
];
const moistureOptions = [
  { value: "NORMAL", label: "طبيعي" }, { value: "low", label: "منخفض" },
  { value: "high", label: "مرتفع" }, { value: "unknown", label: "غير معروف" }
];
const yesNoOptions = [{ value: "true", label: "نعم" }, { value: "false", label: "لا" }];

export default function ExperienceClientCard({ item, onChange }: {
  item: SalonExperienceCase;
  onChange: (next: SalonExperienceCase) => void;
}) {
  const patch = (values: Partial<SalonExperienceCase>) => onChange({ ...item, ...values });
  const updateIngredient = (id: string, values: { code?: string; grams?: string }) =>
    patch({ ingredients: item.ingredients.map((line) => line.id === id ? { ...line, ...values } : line) });
  const addIngredient = () => patch({ ingredients: [...item.ingredients, {
    id: String(Math.max(0, ...item.ingredients.map((line) => Number(line.id) || 0)) + 1), code: "", grams: ""
  }] });
  return <article className="experience-client-card">
    <div className="experience-card-heading"><span className="eyebrow">تجربة مستقلة · {item.id}/5</span><h3>الزبونة {item.id}</h3></div>
    <FieldGroup title="التشخيص الحالي">
      <TextField label="الشعر الحالي (الوصف / الكود)" value={item.currentHair} onChange={(currentHair) => patch({ currentHair })} />
      <ChoiceField label="حالة الشعر" value={item.hairCondition} onChange={(hairCondition) => patch({ hairCondition })} options={conditionOptions} />
      <ChoiceField label="Moisture" value={item.moisture} onChange={(moisture) => patch({ moisture })} options={moistureOptions} />
      <TextField label="نسبة الشيب %" type="number" value={item.greyPercent} onChange={(greyPercent) => patch({ greyPercent })} />
      <TextField label="توزيع الشيب" value={item.greyDistribution} onChange={(greyDistribution) => patch({ greyDistribution })} />
      <ChoiceField label="شيب عنيد" value={item.resistantGrey} onChange={(resistantGrey) => patch({ resistantGrey })} options={yesNoOptions} />
      <ChoiceField label="صبغة سوداء سابقة" value={item.previousBlackDye} onChange={(previousBlackDye) => patch({ previousBlackDye })} options={yesNoOptions} />
      <TextField label="تاريخ آخر صبغة" type="date" value={item.lastColorDate} onChange={(lastColorDate) => patch({ lastColorDate })} />
      <TextField label="الهدف" value={item.goal} onChange={(goal) => patch({ goal })} />
    </FieldGroup>
    <FieldGroup title="الخلطة المدخلة — تسجيل فقط">
      {item.ingredients.map((line) => <div className="experience-ingredient" key={line.id}>
        <TextField label="كود Elgon" value={line.code} onChange={(code) => updateIngredient(line.id, { code })} />
        <TextField label="غرام" type="number" value={line.grams} onChange={(grams) => updateIngredient(line.id, { grams })} />
        <button type="button" className="secondary-button" onClick={() => patch({ ingredients: item.ingredients.filter((entry) => entry.id !== line.id) })} disabled={item.ingredients.length === 1}>حذف</button>
      </div>)}
      <button type="button" className="secondary-button" onClick={addIngredient}>＋ إضافة مكوّن</button>
      <TextField label="الأوكسي — Vol" value={item.oxidantVol} onChange={(oxidantVol) => patch({ oxidantVol })} />
      <TextField label="الأوكسي — غرام" type="number" value={item.oxidantGrams} onChange={(oxidantGrams) => patch({ oxidantGrams })} />
      <TextField label="لون المصحح" value={item.correctorColor} onChange={(correctorColor) => patch({ correctorColor })} />
      <TextField label="غرام المصحح" type="number" value={item.correctorGrams} onChange={(correctorGrams) => patch({ correctorGrams })} />
    </FieldGroup>
    <FieldGroup title="النتيجة الفعلية — دون توقع لوني آلي">
      <TextField label="توقع التطبيق (تسجيل المختصة)" value={item.applicationExpectation} onChange={(applicationExpectation) => patch({ applicationExpectation })} />
      <TextField label="اللون الفعلي بعد التطبيق" value={item.actualColor} onChange={(actualColor) => patch({ actualColor })} />
    </FieldGroup>
    <div className="experience-awr-status" aria-label="حالة القواعد">
      <span><strong>AWR-061</strong> <b>BLOCKED_UNKNOWN</b> — تاريخ آخر صبغة أو بروتوكول الفاصل الرسمي غير معروف</span>
      <span><strong>AWR-142</strong> <b>BLOCKED</b> — لا يُعتمد ترتيب المرحلتين من نص الهدف</span>
    </div>
  </article>;
}
