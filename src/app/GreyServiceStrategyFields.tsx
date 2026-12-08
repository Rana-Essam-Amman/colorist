import { useState } from "react";
import type { ClientDiagnosis } from "../domain/diagnosis/client-diagnosis-types.js";
import {
  GREY_ZONE_LABELS,
  resolveGreyStrategy,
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
        <p>اختاري هدف الخدمة أولاً؛ سيُعرض المسار بحسب نسبة الشيب المسجلة لكل منطقة.</p>
      </div>
    </div>
    <label>
      تغطية كاملة أو دمج شيب؟
      <select
        aria-label="تغطية كاملة أو دمج شيب؟"
        value={strategy ?? ""}
        onChange={(event) => setStrategy(event.target.value ? event.target.value as GreyServiceStrategy : null)}
      >
        <option value="">اختاري القرار</option>
        <option value="FULL_COVERAGE">تغطية كاملة</option>
        <option value="GREY_BLENDING">دمج شيب</option>
      </select>
    </label>
    {strategy && <div className="grey-strategy-results" aria-live="polite">
      {zones.map((zone) => {
        const result = resolveGreyStrategy(strategy, diagnosis.zones[zone].greyPercent);
        return <article className="server-preview-result" key={zone} data-testid={`grey-strategy-${zone}`}>
          <strong>{GREY_ZONE_LABELS[zone]} · {diagnosis.zones[zone].greyPercent === null ? "النسبة غير مسجلة" : `${diagnosis.zones[zone].greyPercent}% شيب`}</strong>
          <span>{result.title}</span>
          {result.details.map((detail, index) => <small key={index}>{detail}</small>)}
          <small>الحالة: {result.status}</small>
          <small>approved_for_formula_execution = false</small>
        </article>;
      })}
    </div>}
  </section>;
}
