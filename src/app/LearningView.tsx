import { useEffect, useState } from "react";
import { ApiClientError, type createColoristApiClient } from "../lib/api/client.js";
import type { GlobalLearningInsightsResponse } from "../lib/api/learning-insights-client.js";

type LearningApi = Pick<ReturnType<typeof createColoristApiClient>, "getGlobalLearningInsights">;

const stages = [
  ["01", "التشخيص والهدف", "مستوى الشعر، تاريخ الصبغات، الشيب، المسامية وحالة كل منطقة، واللون المطلوب."],
  ["02", "الخطة المعتمدة", "نسخة الخطة ومراجعها ومناطق التطبيق، دون افتراض أي خلطة غير موثّقة."],
  ["03", "التنفيذ الفعلي", "ما استُخدم فعلياً بالغرام، الأكسجين، التوقيت، ترتيب التطبيق وأي اختلاف عن الخطة."],
  ["04", "النتيجة المرصودة", "اللون في الجذور والأطوال والأطراف، التجانس، حالة الشعر وتقييم الزبونة والمختصة."]
];

export default function LearningView({ api }: { api: LearningApi }) {
  const [result, setResult] = useState<GlobalLearningInsightsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshVersion, setRefreshVersion] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    setResult(null);
    void api.getGlobalLearningInsights().then((value) => {
      if (active) setResult(value);
    }).catch((cause: unknown) => {
      if (active) setError(readableError(cause));
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [api, refreshVersion]);

  return <section className="surface-card learning-page">
    <span className="eyebrow">ذاكرة الخبرة · التعلّم العالمي</span>
    <h2>كل خدمة موثّقة تساعدنا على فهم النتائج بشكل أفضل.</h2>
    <p className="intro-copy">يفصل Colorist بين التشخيص والخطة والتنفيذ والنتيجة المرصودة. لا تتحول الملاحظات تلقائياً إلى قواعد كيميائية.</p>
    <div className="learning-stages">{stages.map(([number, title, detail]) =>
      <article key={number}><span>{number}</span><div><h3>{title}</h3><p>{detail}</p></div></article>
    )}</div>

    <section aria-labelledby="global-insights-title">
      <div className="card-heading"><h3 id="global-insights-title">الأنماط المجمّعة من الصالونات</h3><span className="soft-tag">وصفية فقط</span></div>
      {result && <div className="learning-limitations" aria-label="حدود المؤشرات">
        <strong>ملاحظات على قراءة البيانات</strong>
        <ul>{result.limitations.map((limitation, index) => <li key={index}>{limitation}</li>)}</ul>
      </div>}
      {loading && <div className="history-state" role="status">جارٍ تحميل المؤشرات المجمّعة…</div>}
      {!loading && error && <div className="history-state history-error" role="alert">
        <strong>المؤشرات العالمية غير متاحة حالياً</strong><p>{error}</p>
        <button className="secondary-button" onClick={() => setRefreshVersion((value) => value + 1)}>إعادة المحاولة</button>
      </div>}
      {!loading && !error && result?.insights.length === 0 && <div className="history-state">
        <strong>لا توجد مجموعات مؤهلة للعرض بعد</strong>
        <p>لن نعرض حالة منفردة أو مجموعة صغيرة. يلزم 20 سجلاً مؤهلاً على الأقل، مع إخفاء التوزيعات النادرة.</p>
      </div>}
      {!loading && !error && result && result.insights.length > 0 && <div className="history-list">
        {result.insights.map((insight) => <article className="history-card" key={insight.jurisdiction_code + ":" + insight.service_key + ":" + insight.catalog_version + ":" + insight.starting_level_band}>
          <div className="history-card-head">
            <div><span className="eyebrow">{insight.jurisdiction_code} · {serviceLabel(insight.service_key)}</span><h3>{insight.catalog_version}</h3></div>
            <strong>{insight.sample_size} حالة</strong>
          </div>
          <dl>
            <div><dt>مستوى البداية</dt><dd>{insight.starting_level_band}</dd></div>
            <div><dt>الفترة</dt><dd>{insight.first_observed_month} — {insight.last_observed_month}</dd></div>
          </dl>
          <Distribution title="النتيجة المرصودة" distribution={insight.target_result_distribution} suppressed={insight.target_result_suppressed} />
          <Distribution title="تجانس النتيجة" distribution={insight.evenness_distribution} suppressed={insight.evenness_suppressed} />
        </article>)}
      </div>}
    </section>

    <div className="learning-rule"><strong>حدود التعلّم</strong>
      <p>تعرض هذه النسخة ارتباطات وصفية من مساهمات مقبولة فقط؛ لا تقدّر عدم اليقين ولا تثبت السببية. لا تعدّل نسب الخلط أو المصححات أو قوة الأكسجين أو زمن المعالجة أو قواعد السلامة، ولا تصدر خلطة أو تصريح تنفيذ.</p>
    </div>
    <div className="privacy-line">تسجيل الدخول والتحقق من عضوية الصالون مرتبطان بالخادم؛ حفظ سجلات الصالون ما زال مغلقاً افتراضياً. الخصوصية أولاً: لا تظهر بيانات الزبائن أو الموظفين أو الصالونات. الحد الأدنى 20 ليس ضماناً لإخفاء الهوية. لا يعمل التعلّم أو حفظ الحالات لمجرد دمج الكود؛ يتطلب ذلك موافقات ومراجعة وتشغيلاً منفصلاً.</div>
  </section>;
}

function Distribution({ title, distribution, suppressed }: {
  title: string;
  distribution: Record<string, number> | null;
  suppressed: boolean;
}) {
  return <div className="learning-distribution">
    <strong>{title}</strong>
    {suppressed || !distribution
      ? <p>التوزيع مخفي لحماية الفئات الصغيرة أو البيانات غير المكتملة.</p>
      : <ul>{Object.entries(distribution).map(([key, count]) =>
        <li key={key}><span>{categoryLabel(key)}</span><b>{count}</b></li>
      )}</ul>}
  </div>;
}

function serviceLabel(value: string): string {
  const labels: Record<string, string> = {
    fullColor: "صبغة كاملة", rootRetouch: "جذور", highlights: "خصل",
    balayage: "بالياج", toning: "تونر"
  };
  return labels[value] ?? value;
}

function categoryLabel(value: string): string {
  const labels: Record<string, string> = {
    metTarget: "وصل للهدف", partiallyMetTarget: "وصل جزئياً",
    missedTarget: "لم يصل للهدف", notAssessed: "غير مقيّم",
    even: "متجانس", slightlyUneven: "تفاوت بسيط", uneven: "غير متجانس"
  };
  return labels[value] ?? value;
}

function readableError(cause: unknown): string {
  if (cause instanceof ApiClientError && cause.code === "learning_insights_disabled") {
    return "قراءة المؤشرات العالمية مغلقة افتراضياً بانتظار الموافقات والمراجعة التشغيلية.";
  }
  if (cause instanceof ApiClientError && cause.code === "membership_required") {
    return "يلزم وجود عضوية صالون فعّالة لعرض المؤشرات.";
  }
  return "تعذّر الاتصال بخدمة المؤشرات. لم يتم تغيير أي بيانات؛ حاولي مجدداً لاحقاً.";
}
