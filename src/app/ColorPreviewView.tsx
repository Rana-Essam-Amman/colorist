import { useState } from "react";
import { evaluateColorPreview, type ColorPreviewResult } from "../domain/formula/color-preview.js";

const initialResult = (): ColorPreviewResult => evaluateColorPreview({
  currentHairCode: "5.0",
  shadeComponents: [{ code: "8.3", grams: 40 }, { code: "9.1", grams: 20 }],
  confirmedOxidantVol: 20,
});

function PreviewBlock({ title, code, reason }: { title: string; code: string; reason: string }) {
  return <section className="color-preview-output">
    <h3>{title}</h3>
    <div className="color-preview-placeholder" role="img" aria-label={`${title}: اللون غير متاح`}>
      <span>لون غير متاح</span>
    </div>
    <strong>{code || "—"}</strong>
    <p>{reason}</p>
    <small>BLOCKED / UNKNOWN</small>
  </section>;
}

export default function ColorPreviewView() {
  const [current, setCurrent] = useState("5.0");
  const [first, setFirst] = useState("8.3");
  const [firstGrams, setFirstGrams] = useState("40");
  const [second, setSecond] = useState("9.1");
  const [secondGrams, setSecondGrams] = useState("20");
  const [oxidant, setOxidant] = useState("20");
  const [result, setResult] = useState<ColorPreviewResult>(initialResult);

  function evaluate() {
    setResult(evaluateColorPreview({
      currentHairCode: current,
      shadeComponents: [
        { code: first, grams: Number(firstGrams) },
        { code: second, grams: Number(secondGrams) },
      ],
      confirmedOxidantVol: Number(oxidant) as 10 | 20 | 30 | 40,
    }));
  }

  return <section className="color-preview-view" dir="rtl">
    <div className="color-preview-intro">
      <span className="eyebrow">ELGON · MODA&STYLING</span>
      <h2>معاينة اللون</h2>
      <p>إدخال أكواد الخلطة وعرض حالة المعاينة. لا صور أشخاص أو وجوه أو شعر حقيقي أو AI خارجي.</p>
    </div>
    <div className="color-preview-form">
      <label>لون الشعر الحالي <input value={current} onChange={(event) => setCurrent(event.target.value)} /></label>
      <label>المكوّن الأول <input value={first} onChange={(event) => setFirst(event.target.value)} /></label>
      <label>وزنه بالغرام <input inputMode="decimal" value={firstGrams} onChange={(event) => setFirstGrams(event.target.value)} /></label>
      <label>المكوّن الثاني <input value={second} onChange={(event) => setSecond(event.target.value)} /></label>
      <label>وزنه بالغرام <input inputMode="decimal" value={secondGrams} onChange={(event) => setSecondGrams(event.target.value)} /></label>
      <label>الأوكسي المدخل <select value={oxidant} onChange={(event) => setOxidant(event.target.value)}>
        <option value="10">10 Vol</option><option value="20">20 Vol</option><option value="30">30 Vol</option><option value="40">40 Vol</option>
      </select></label>
      <button type="button" className="primary-button" onClick={evaluate}>فحص المعاينة</button>
    </div>
    <div className="color-preview-outputs">
      <PreviewBlock title="خصلة قبل" code={result.before.code} reason={result.before.reason} />
      <PreviewBlock title="خصلة بعد" code={result.after.code} reason={result.after.reason} />
      <PreviewBlock title="مربع لون الخلطة" code={result.mixture.code} reason={result.mixture.reason} />
    </div>
    <section className="color-preview-components">
      <h3>المكونات المدخلة — منفصلة</h3>
      {result.components.map((item, index) => <p key={`${item.code}-${index}`}>{item.code} · {item.grams}غ · {item.status}</p>)}
    </section>
    <p className="color-preview-safety">المعاينة لا تعتمد خلطة ولا تسمح بالتنفيذ الكيميائي. AWR-061 وAWR-142 لم يتم تعديلهما.</p>
  </section>;
}
