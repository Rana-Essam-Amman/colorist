import { useState, type FormEvent } from "react";
import {
  simulateTargetCandidates,
  type TargetCandidateSimulation,
  type TargetProfile,
  type TargetSimulationDiagnosis,
} from "./target-profile-candidate-ranking.js";

function isSaturationBand(value: string): value is TargetProfile["saturation"] { return ["low", "medium-low", "medium", "high"].includes(value); }
function isHairHistory(value: string): value is TargetSimulationDiagnosis["hairHistory"] { return ["NATURAL", "PREVIOUSLY_COLORED", "PREVIOUSLY_LIGHTENED"].includes(value); }
function isPorosity(value: string): value is NonNullable<TargetSimulationDiagnosis["porosity"]> { return ["LOW", "NORMAL", "HIGH", "UNKNOWN"].includes(value); }

function optionalNumber(value: string): number | undefined {
  if (value.trim() === "") return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

export default function TargetProfileCandidateSimulation() {
  const [confirmed, setConfirmed] = useState(false);
  const [targetLevel, setTargetLevel] = useState("");
  const [primary, setPrimary] = useState("");
  const [secondary, setSecondary] = useState("");
  const [muting, setMuting] = useState("");
  const [saturation, setSaturation] = useState<TargetProfile["saturation"]>("medium-low");
  const [currentLevel, setCurrentLevel] = useState("");
  const [history, setHistory] = useState<TargetSimulationDiagnosis["hairHistory"]>("NATURAL");
  const [grey, setGrey] = useState("");
  const [porosity, setPorosity] = useState<NonNullable<TargetSimulationDiagnosis["porosity"]>>("UNKNOWN");
  const [weight, setWeight] = useState("");
  const [zoneLevels, setZoneLevels] = useState("");
  const [mutingStrength, setMutingStrength] = useState("");
  const [result, setResult] = useState<TargetCandidateSimulation | null>(null);

  function runSimulation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!confirmed) {
      setResult(null);
      return;
    }
    const targetLevelValue = optionalNumber(targetLevel);
    const primaryValue = optionalNumber(primary);
    const currentLevelValue = optionalNumber(currentLevel);
    const weightValue = optionalNumber(weight);
    if (targetLevelValue === undefined || primaryValue === undefined ||
        currentLevelValue === undefined || weightValue === undefined) {
      setResult(null);
      return;
    }
    const secondaryValue = optionalNumber(secondary);
    const mutingValue = optionalNumber(muting);
    const zoneValues = zoneLevels.split(",").map((value) => optionalNumber(value))
      .filter((value): value is number => value !== undefined);
    const strengthValue = optionalNumber(mutingStrength);
    const target: TargetProfile = {
      targetLevel: targetLevelValue,
      primaryReflection: primaryValue,
      saturation,
      source: "EMPLOYEE_CONFIRMED",
      ...(secondaryValue === undefined ? {} : { secondaryReflection: secondaryValue }),
      ...(mutingValue === undefined ? {} : { mutingReflection: mutingValue }),
    };
    const diagnosis: TargetSimulationDiagnosis = {
      currentLevel: currentLevelValue,
      hairHistory: history,
      dyeGrams: weightValue,
      porosity,
      ...(grey.trim() === "" ? {} : { greyPercentage: Number(grey) }),
      ...(zoneValues.length === 0 ? {} : { zoneLevels: zoneValues }),
      ...(strengthValue === undefined ? {} : { mutingStrength: strengthValue }),
    };
    setResult(simulateTargetCandidates(target, diagnosis));
  }

  return <section className="employee-target-simulation" aria-label="محاكاة ملف الهدف وترتيب المرشحين">
    <header>
      <span className="eyebrow">V0.4.5 · SIMULATION ONLY</span>
      <h3>ملف الهدف ومحاكاة المرشحين</h3>
      <p>أدخلي الهدف البصري يدوياً وأكّدي اختياراتك. هذه محاكاة ترتيب وليست قراءة صورة أو خلطة تنفيذ.</p>
    </header>
    <form onSubmit={runSimulation}>
      <fieldset>
        <legend>ملف الهدف المؤكد</legend>
        <label className="employee-input-field">مستوى الهدف البصري
          <input inputMode="decimal" value={targetLevel} onChange={(event) => setTargetLevel(event.target.value)} placeholder="مثال: 6.8" />
        </label>
        <label className="employee-input-field">الانعكاس الأساسي
          <input inputMode="numeric" value={primary} onChange={(event) => setPrimary(event.target.value)} placeholder="مثال: 4" />
        </label>
        <label className="employee-input-field">الانعكاس الثاني (اختياري)
          <input inputMode="numeric" value={secondary} onChange={(event) => setSecondary(event.target.value)} placeholder="مثال: 3" />
        </label>
        <label className="employee-input-field">التغبير (اختياري)
          <input inputMode="numeric" value={muting} onChange={(event) => setMuting(event.target.value)} placeholder="مثال: 8" />
        </label>
        <label className="employee-input-field">نطاق التشبع
          <select value={saturation} onChange={(event) => { if (isSaturationBand(event.target.value)) setSaturation(event.target.value); }}>
            <option value="low">منخفض</option><option value="medium-low">متوسط منخفض</option>
            <option value="medium">متوسط</option><option value="high">مرتفع</option>
          </select>
        </label>
        <label><input type="checkbox" checked={confirmed} onChange={(event) => { setConfirmed(event.target.checked); setResult(null); }} />
          أؤكد أن ملف الهدف اختير يدوياً بعد الاستشارة
        </label>
      </fieldset>
      <fieldset>
        <legend>تشخيص الشعر</legend>
        <label className="employee-input-field">المستوى الحالي
          <input inputMode="decimal" value={currentLevel} onChange={(event) => setCurrentLevel(event.target.value)} placeholder="المستوى الحالي" />
        </label>
        <label className="employee-input-field">حالة الصبغة السابقة
          <select value={history} onChange={(event) => { if (isHairHistory(event.target.value)) setHistory(event.target.value); }}>
            <option value="NATURAL">طبيعي غير مصبوغ</option>
            <option value="PREVIOUSLY_COLORED">مصبوغ سابقاً</option>
            <option value="PREVIOUSLY_LIGHTENED">مفتّح سابقاً</option>
          </select>
        </label>
        <label className="employee-input-field">نسبة الشيب (اتركيه فارغاً إذا غير معروفة)
          <input inputMode="decimal" value={grey} onChange={(event) => setGrey(event.target.value)} placeholder="%" />
        </label>
        <label className="employee-input-field">المسامية
          <select value={porosity} onChange={(event) => { if (isPorosity(event.target.value)) setPorosity(event.target.value); }}>
            <option value="UNKNOWN">غير معروفة</option><option value="LOW">منخفضة</option>
            <option value="NORMAL">طبيعية</option><option value="HIGH">عالية</option>
          </select>
        </label>
        <label className="employee-input-field">مجموع وزن الصبغة (غ)
          <input inputMode="decimal" value={weight} onChange={(event) => setWeight(event.target.value)} placeholder="مثال: 60" />
        </label>
        <label className="employee-input-field">مستويات المناطق (اختياري، مفصولة بفاصلة)
          <input value={zoneLevels} onChange={(event) => setZoneLevels(event.target.value)} placeholder="مثال: 5, 5.5, 6" />
        </label>
        <label className="employee-input-field">قوة التغبير (اختياري من 0 إلى 10)
          <input inputMode="numeric" value={mutingStrength} onChange={(event) => setMutingStrength(event.target.value)} placeholder="اتركيه فارغاً للمعايرة الأساسية" />
        </label>
      </fieldset>
      <button type="submit" disabled={!confirmed}>شغّلي المحاكاة</button>
    </form>
    {result && <div className="employee-target-simulation-result" aria-live="polite">
      <h4>{result.status === "SIMULATION_ONLY" ? "نتيجة محاكاة مؤقتة" : result.status === "CONSULTATION_REQUIRED" ? "يلزم استشارة" : "المحاكاة محجوبة"}</h4>
      {result.mix && <ul className="employee-formula-list">
        {result.mix.map((part) => <li key={part.role}>
          <div><b dir="ltr">{part.code}</b><span>{part.role === "Main" ? "اللون الأساسي" : part.role === "Support" ? "دعم الانعكاس والتغبير" : "مخفف التشبع"}</span></div>
          <strong>{part.grams} غ · {part.percentage}%</strong>
        </li>)}
      </ul>}
      {result.developer && <p>الأكسجين: {result.developer.volume} Vol · {result.developer.grams} غ · نسبة 1:1 · الوقت {result.developer.timeMinutes?.min}-{result.developer.timeMinutes?.max} دقيقة.</p>}
      <h5>ترتيب الدرجات المرشحة</h5>
      <ol>{result.rankedCandidates.slice(0, 6).map((candidate) => <li key={candidate.code}>
        <b dir="ltr">{candidate.code}</b> · {candidate.score} نقطة
        <ul>{candidate.reasons.map((reason) => <li key={reason}>{reason}</li>)}</ul>
      </li>)}</ol>
      {result.incompleteInputs.length > 0 && <p>المعلومات الناقصة: {result.incompleteInputs.join("، ")}.</p>}
      {result.explanation.map((line) => <p key={line}>{line}</p>)}
      <p><strong>المحاكاة فقط:</strong> اعتماد التركيبة والتنفيذ والتصدير والطباعة مغلقة دائماً.</p>
    </div>}
  </section>;
}
