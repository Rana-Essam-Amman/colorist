import { useState } from "react";
import type { ClientDiagnosis } from "../domain/diagnosis/client-diagnosis-types.js";
import {
  GREY_ZONE_LABELS,
  type GreyServiceStrategy,
  type GreyZone
} from "../domain/grey-service-strategy.js";

const zones: readonly GreyZone[] = ["roots", "midLengths", "ends"];

export default function GreyServiceStrategyFields({ diagnosis }: { diagnosis: ClientDiagnosis }) {
  const [strategy, setStrategy] = useState<GreyServiceStrategy | null>(null);

  return <section className="diagnosis-card" data-testid="grey-service-strategy">
    <div className="diagnosis-card-heading">
      <span>04</span>
      <div>
        <h3>قرار التعامل مع الشيب</h3>
        <p>اختاري هدف الخدمة؛ هالاختيار بيوثّق المطلوب من الجلسة. نسب اللون الهدف وNatural بتتحدد حسب شريط نسبة الشيب المعتمد، وما بتتغير بسبب اختيار الهدف.</p>
      </div>
    </div>
    <label>
      هدف التعامل مع الشيب
      <select
        aria-label="هدف التعامل مع الشيب"
        value={strategy ?? ""}
        onChange={(event) => setStrategy(event.target.value ? event.target.value as GreyServiceStrategy : null)}
      >
        <option value="">اختاري هدف الخدمة</option>
        <option value="FULL_COVERAGE">تغطية الشيب قدر الإمكان</option>
        <option value="GREY_BLENDING">دمج الشيب وتخفيف وضوحه</option>
      </select>
    </label>
    {strategy && <div className="grey-strategy-results" aria-live="polite">
      {zones.map((zone) => (
        <article className="server-preview-result" key={zone} data-testid={`grey-strategy-${zone}`}>
          <strong>{GREY_ZONE_LABELS[zone]} · {diagnosis.zones[zone].greyPercent === null ? "النسبة غير مسجلة" : `${diagnosis.zones[zone].greyPercent}% شيب`}</strong>
          <span>{strategy === "FULL_COVERAGE" ? "هدف الخدمة: تغطية الشيب قدر الإمكان" : "هدف الخدمة: دمج الشيب"}</span>
          <small>نسب الخلطة وعائلة Natural بتتحدد حسب شريط نسبة الشيب المعتمد، وما بتتغير حسب هدف الخدمة.</small>
        </article>
      ))}
    </div>}
  </section>;
}
