import { useState } from "react";
import ExperienceClientCard from "./ExperienceClientCard.js";
import {
  compareExperienceOutcome,
  createSalonExperienceCases,
  type SalonExperienceCase
} from "../domain/outcomes/salon-experience.js";

export default function ExperienceTrackerView() {
  const [cases, setCases] = useState(createSalonExperienceCases);
  const updateCase = (next: SalonExperienceCase) =>
    setCases((current) => current.map((item) => item.id === next.id ? next : item));
  const comparisons = cases.map(compareExperienceOutcome);
  return <section className="experience-tracker">
    <div className="consultation-intro">
      <span className="eyebrow">PHASE 4 · SALON EXPERIENCE</span>
      <h2>تتبّع خمس تجارب صالون</h2>
      <p>سجل مؤقت داخل هذه الجلسة فقط. لا أسماء أو صور، ولا حفظ للخادم أو تعلّم تلقائي أو حساب لون.</p>
      <span className="temporary-note">تسجيل المدخلات فقط · لا تنفيذ · APPROVED_FOR_FORMULA_EXECUTION = false</span>
    </div>
    <div className="experience-client-list">
      {cases.map((item) => <ExperienceClientCard key={item.id} item={item} onChange={updateCase} />)}
    </div>
    <section className="experience-report" aria-live="polite">
      <div className="section-heading"><div><span className="eyebrow">OUTCOME COMPARISON</span><h3>تقرير توقع التطبيق مقابل اللون الفعلي</h3></div></div>
      <div className="experience-report-grid">
        {comparisons.map((item) => <article className="experience-report-card" key={item.clientLabel}>
          <h4>{item.clientLabel}</h4>
          <dl><div><dt>التوقع المسجل</dt><dd>{item.expectation}</dd></div>
            <div><dt>اللون الفعلي المسجل</dt><dd>{item.actual}</dd></div></dl>
          <strong className={item.comparisonStatus === "VERIFIED" ? "experience-status verified" : "experience-status blocked"}>{item.comparisonStatus}</strong>
        </article>)}
      </div>
      <p className="experience-report-note">VERIFIED هنا تعني اكتمال حقلي المقارنة فقط، ولا تعني صحة توقع اللون أو اعتماد الخلطة أو نجاح التنفيذ.</p>
    </section>
  </section>;
}
