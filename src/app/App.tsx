import { useState } from "react";
import ConsultationView, { createEmptyDiagnosis } from "./ConsultationView.js";
import ServiceOutcomeView from "./ServiceOutcomeView.js";
import type { ClientDiagnosis } from "../domain/diagnosis/client-diagnosis.js";
import { createOpaqueClientReference } from "../domain/clients/client-reference.js";
import ServiceHistoryView from "./ServiceHistoryView.js";
import ClientDirectoryView from "./ClientDirectoryView.js";
import type { CurrentUser, TenantMembership } from "../lib/api/client.js";
import type { createColoristApiClient } from "../lib/api/client.js";
type ColoristApi = ReturnType<typeof createColoristApiClient>;


type SectionId = "home" | "clients" | "consultation" | "services" | "history" | "learning";
const navigation: { id: SectionId; label: string; icon: string }[] = [
  { id: "home", label: "الرئيسية", icon: "⌂" },
  { id: "clients", label: "الزبائن", icon: "♙" },
  { id: "consultation", label: "تشخيص جديد", icon: "＋" },
  { id: "services", label: "توثيق الخدمة", icon: "✳" },
  { id: "history", label: "سجل النتائج", icon: "◷" },
  { id: "learning", label: "تعلّم Colorist", icon: "⌁" }
];
const sectionTitles: Record<SectionId, string> = {
  home: "مساحة العمل", clients: "ملفات الزبائن", consultation: "استشارة وتشخيص جديد",
  services: "توثيق التنفيذ والنتيجة", history: "سجل النتائج", learning: "تعلّم Colorist"
};

function HomeView({
  onNavigate,
  onStartNewConsultation
}: {
  onNavigate: (section: SectionId) => void;
  onStartNewConsultation: () => void;
}) {
  return <>
    <section className="welcome-panel">
      <div><span className="eyebrow">مساحة الصالون الذكية</span><h2>كل نتيجة لون تبدأ بتشخيص صحيح.</h2>
        <p>نظّم الاستشارة، وثّق خطوات الخدمة، وتابع النتيجة لتصبح خبرة الصالون أكثر دقة مع الوقت.</p>
        <button className="primary-button" onClick={onStartNewConsultation}>＋ ابدأ استشارة جديدة</button>
      </div><div className="welcome-orbit" aria-hidden="true"><span>C</span><i/><b/></div>
    </section>
    <div className="section-heading"><div><span className="eyebrow">نظرة عامة</span><h3>لوحة اليوم</h3></div><span className="date-chip">مساحة تجريبية · لا توجد بيانات زبائن بعد</span></div>
    <div className="metric-grid">
      <article className="metric-card"><span className="metric-icon sand">♙</span><strong>—</strong><span>ملفات الزبائن</span><small>تظهر بعد اعتماد تشغيل سجل الصالون</small></article>
      <article className="metric-card"><span className="metric-icon green">✳</span><strong>—</strong><span>خدمات هذا الأسبوع</span><small>الحفظ الدائم مغلق حالياً بقرار أمان</small></article>
      <article className="metric-card"><span className="metric-icon rose">◉</span><strong>—</strong><span>نتائج موثّقة</span><small>بانتظار أول نتيجة فعلية</small></article>
    </div>
    <div className="content-grid">
      <article className="surface-card workflow-card"><div className="card-heading"><div><span className="eyebrow">سير العمل</span><h3>من الاستشارة إلى النتيجة</h3></div><span className="soft-tag">11 خطوة مترابطة</span></div>
        <div className="workflow-list">{["ملف الزبون والاستشارة","تشخيص الشعر حسب المناطق","اللون المطلوب ومدى إمكانية الوصول","خطة التطبيق ومراجعة المختصة","توثيق التنفيذ والنتيجة"].map((item,index)=><div className="workflow-step" key={item}><span>{String(index+1).padStart(2,"0")}</span><p>{item}</p><i>{index===0?"البداية":"ضمن المسار"}</i></div>)}</div>
      </article>
      <article className="surface-card learning-card"><div className="card-heading"><div><span className="eyebrow">ذاكرة الخبرة</span><h3>التعلّم من النتائج</h3></div><span className="learning-mark">⌁</span></div>
        <p>سيحلّل Colorist الفرق بين التشخيص والخطة والتنفيذ واللون النهائي، حتى تظهر أنماط مفيدة مبنية على نتائج حقيقية.</p>
        <div className="learning-empty"><span>✧</span><strong>بانتظار أول خدمة موثّقة</strong><small>لن نخترع بيانات أو نستنتج قاعدة من حالة واحدة.</small></div>
        <button className="text-button" onClick={() => onNavigate("learning")}>اكتشف كيف يتعلّم التطبيق ←</button>
      </article>
    </div>
    <div className="safety-note"><span>盾</span><p><strong>الدقة قبل السرعة</strong> — لا تُفعّل خلطات أو تعليمات كيميائية قبل اكتمال أدلة الشركة ومراجعتها. لا يغيّر التعلّم نسب Elgon أو قواعدها تلقائياً.</p></div>
  </>;
}

function LearningView() {
  const stages = [
    ["01","التشخيص والهدف","مستوى الشعر، تاريخ الصبغات، الشيب، المسامية وحالة كل منطقة، واللون المطلوب."],
    ["02","الخطة المعتمدة","نسخة الخطة ومراجعها ومناطق التطبيق، دون افتراض أي خلطة غير موثّقة."],
    ["03","التنفيذ الفعلي","ما استُخدم فعلياً بالغرام، الأكسجين، التوقيت، ترتيب التطبيق وأي اختلاف عن الخطة."],
    ["04","النتيجة المرصودة","اللون في الجذور والأطوال والأطراف، التجانس، حالة الشعر وتقييم الزبونة والمختصة."]
  ];
  return <section className="surface-card learning-page"><span className="eyebrow">ذاكرة الخبرة · المرحلة الأولى</span>
    <h2>كل خدمة موثّقة تساعدنا على فهم النتائج بشكل أفضل.</h2>
    <p className="intro-copy">سيحتفظ النظام، بعد اعتماد البنية الآمنة للبيانات، بأربع طبقات منفصلة حتى لا تختلط التوقعات بما حدث فعلاً.</p>
    <div className="learning-stages">{stages.map(([number,title,detail])=><article key={number}><span>{number}</span><div><h3>{title}</h3><p>{detail}</p></div></article>)}</div>
    <div className="learning-rule"><strong>حدود التعلّم</strong><p>يمكن للنظام اكتشاف الأنماط وعرض عدد الحالات ودرجة الثقة والقيود. لا يمكنه تعديل نسب الخلط أو المصححات أو قوة الأكسجين أو زمن المعالجة أو قواعد السلامة. أي تغيير فني يحتاج مصدراً رسمياً ومراجعة مختصة واختبارات وموافقة إصدار صريحة.</p></div>
    <div className="privacy-line">الخصوصية أولاً: الصور واستخدام البيانات لتحسين المنتج يحتاجان موافقة مستقلة وصريحة. تسجيل الدخول والتحقق من عضوية الصالون مرتبطان بالخادم؛ لكن حفظ سجلات الصالون ما زال مغلقاً افتراضياً، ولا تُحفظ بيانات زبائن في هذا الإصدار.</div>
  </section>;
}

export default function App({ user, tenant, api, onTenantChange, onSignOut, submissionEnabled }: {
  user: CurrentUser;
  tenant: TenantMembership;
  api: ColoristApi;
  onTenantChange: (tenantId: string) => void;
  onSignOut: () => void;
  submissionEnabled: boolean;
}) {
  const [active,setActive] = useState<SectionId>("home");
  const [menuOpen,setMenuOpen] = useState(false);
  const [diagnosisLocked, setDiagnosisLocked] = useState(false);
  const [diagnosis, setDiagnosis] = useState<ClientDiagnosis>(createEmptyDiagnosis);
  const [diagnosisId, setDiagnosisId] = useState(() => crypto.randomUUID());
  const [clientRef, setClientRef] = useState(createOpaqueClientReference);
  const resetDiagnosis = () => {
    if (diagnosisLocked) return;
    setDiagnosisLocked(false);
    setDiagnosis(createEmptyDiagnosis());
    setDiagnosisId(crypto.randomUUID());
  };
  return <div className="app-shell">
    <aside className={menuOpen?"sidebar sidebar-open":"sidebar"}>
      <div className="brand-lockup"><div className="brand-symbol">C<span>.</span></div><div><strong>COLORIST</strong><small>PROFESSIONAL COLOR STUDIO</small></div></div>
      <div className="salon-label">مساحة العمل <span>●</span></div>
      <nav aria-label="التنقل الرئيسي">{navigation.map(item=><button key={item.id} className={active===item.id?"nav-item active":"nav-item"} onClick={()=>{
        if (item.id === "consultation") {
          if (diagnosisLocked) return;
          resetDiagnosis();
          setClientRef(createOpaqueClientReference());
        }
        setActive(item.id);
        setMenuOpen(false);
      }}><span className="nav-icon">{item.icon}</span><span>{item.label}</span>{item.id==="learning"&&<i>جديد</i>}</button>)}</nav>
      <div className="sidebar-footer"><span className="status-dot"/> النسخة التأسيسية <small>v0.2 · PWA</small></div>
    </aside>
    <main className="main-area">
      <header className="topbar"><button className="menu-button" onClick={()=>setMenuOpen(!menuOpen)} aria-label="فتح القائمة">☰</button><div><span className="eyebrow">COLORIST / WORKSPACE</span><h1>{sectionTitles[active]}</h1></div><div className="topbar-side">
        {user.memberships.length > 1 && <label className="tenant-switcher"><span>الصالون</span><select aria-label="اختيار الصالون" value={tenant.tenantId} disabled={diagnosisLocked} onChange={(event) => {
          setDiagnosis(createEmptyDiagnosis());
          setDiagnosisId(crypto.randomUUID());
          setClientRef(createOpaqueClientReference());
          setDiagnosisLocked(false);
          setActive("home");
          onTenantChange(event.target.value);
        }}>{user.memberships.map((item) => <option key={item.tenantId} value={item.tenantId}>{item.tenantName}</option>)}</select></label>}
        <span className="online-indicator"><i/> مساحة محمية</span><button className="workspace-signout" onClick={onSignOut}>خروج</button><div className="avatar">{tenant.tenantName.slice(0,1)}</div>
      </div></header>
      <div className="page-content">
        {active === "home" && <HomeView onNavigate={setActive} onStartNewConsultation={() => {
          if (diagnosisLocked) return;
          resetDiagnosis();
          setClientRef(createOpaqueClientReference());
          setActive("consultation");
        }} />}
        {active === "learning" && <LearningView />}
        <fieldset hidden={active !== "consultation"} disabled={diagnosisLocked} style={{ border: 0, margin: 0, minWidth: 0, padding: 0 }}>
          <ConsultationView diagnosis={diagnosis} onDiagnosisChange={setDiagnosis} onReset={resetDiagnosis} />
        </fieldset>
        <div hidden={active !== "services"}>
          <ServiceOutcomeView key={diagnosisId} diagnosis={diagnosis} diagnosisId={diagnosisId} api={api} tenant={tenant} clientRef={clientRef} submissionEnabled={submissionEnabled} onSubmissionLockChange={setDiagnosisLocked} />
        </div>
        {active === "history" && <ServiceHistoryView key={tenant.tenantId} api={api} tenant={tenant} />}
        {active === "clients" && <ClientDirectoryView key={tenant.tenantId} api={api} tenant={tenant} onSelectClient={(selectedRef) => {
          if (diagnosisLocked) return;
          resetDiagnosis();
          setClientRef(selectedRef);
          setActive("consultation");
        }} />}
      </div>
      <footer className="app-footer"><span>COLORIST</span><span>أداة مساعدة للمختصة · القرار المهني دائماً بيدك</span></footer>
    </main>
  </div>;
}
