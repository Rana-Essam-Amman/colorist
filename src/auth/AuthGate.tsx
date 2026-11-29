import { useEffect, useMemo, useState } from "react";
import { ApiClientError, createColoristApiClient, type CurrentUser } from "../lib/api/client.js";
import { resolveFrontendAuthConfig } from "./config.js";
import { createColoristAuthClient } from "./client.js";
import AuthScreen from "./AuthScreen.js";
import App from "../app/App.js";
import type { createColoristApiClient } from "../lib/api/client.js";
type ColoristApi = ReturnType<typeof createColoristApiClient>;
import "./auth.css";

type GateState =
  | { status: "loading" }
  | { status: "ready"; user: CurrentUser }
  | { status: "error"; message: string };

export default function AuthGate() {
  const result = resolveFrontendAuthConfig(
    import.meta.env.VITE_NEON_AUTH_URL,
    import.meta.env.VITE_COLORIST_API_URL
  );

  if (!result.ok) {
    return <GateMessage title="يلزم إعداد اتصال Colorist" detail={[
      result.missing.length ? `متغيرات الإعداد الناقصة: ${result.missing.join("، ")}.` : "",
      result.invalid.length ? `تحقق من عناوين الاتصال: ${result.invalid.join("، ")}.` : "",
      "راجع docs/FRONTEND_AUTHENTICATION.md. لا توجد أسرار مطلوبة داخل واجهة المتصفح."
    ].filter(Boolean).join(" ")} />;
  }

  return <ConfiguredAuthGate authUrl={result.config.authUrl} apiUrl={result.config.apiUrl} />;
}

function ConfiguredAuthGate({ authUrl, apiUrl }: { authUrl: string; apiUrl: string }) {
  const neonAuth = useMemo(() => createColoristAuthClient(authUrl), [authUrl]);
  const client = neonAuth.adapter;
  const { data: session, isPending, error: sessionError } = client.useSession();
  const api = useMemo(() => createColoristApiClient(apiUrl, () => neonAuth.getJWTToken()), [apiUrl, neonAuth]);
  const [gate, setGate] = useState<GateState>({ status: "loading" });

  useEffect(() => {
    let active = true;
    if (isPending) return () => { active = false; };
    if (!session) {
      setGate({ status: "loading" });
      return () => { active = false; };
    }

    setGate({ status: "loading" });
    void api.getCurrentUser().then((user) => {
      if (active) setGate({ status: "ready", user });
    }).catch((cause: unknown) => {
      if (!active) return;
      const message = cause instanceof ApiClientError && cause.status === 401
        ? "انتهت صلاحية جلسة الدخول أو رُفض التوكن. سجّل الخروج ثم ادخل مجدداً."
        : "تعذّر التحقق من عضوية الصالون. لم يتم فتح مساحة العمل.";
      setGate({ status: "error", message });
    });

    return () => { active = false; };
  }, [api, isPending, session?.user.id]);

  if (isPending) return <GateMessage title="جارٍ استعادة الجلسة" detail="نتحقق من حالة تسجيل الدخول بأمان." />;
  if (sessionError) return <GateMessage title="تعذّر التحقق من الجلسة" detail="أعد تحميل الصفحة أو حاول تسجيل الدخول مجدداً." />;
  if (!session) return <AuthScreen client={client} />;
  if (gate.status === "loading") return <GateMessage title="جارٍ التحقق من الصلاحيات" detail="يتم التحقق من عضوية الصالون من الخادم." />;
  if (gate.status === "error") return <GateMessage title="الوصول غير متاح" detail={gate.message} onSignOut={() => void client.signOut()} />;
  if (gate.user.memberships.length === 0) {
    return <GateMessage title="الحساب غير مرتبط بصالون" detail="تم التحقق من الهوية، لكن لا توجد عضوية صالون مفعّلة لهذا الحساب. اطلب دعوة من مسؤول الصالون." onSignOut={() => void client.signOut()} />;
  }

  return <TenantWorkspace user={gate.user} api={api} onSignOut={() => void client.signOut()} />;
}

function TenantWorkspace({ user, api, onSignOut }: {
  user: CurrentUser;
  api: ColoristApi;
  onSignOut: () => void;
}) {
  const [selectedTenantId, setSelectedTenantId] = useState(
    user.memberships.length === 1 ? user.memberships[0]?.tenantId ?? "" : ""
  );
  const selectedTenant = user.memberships.find((item) => item.tenantId === selectedTenantId);

  if (!selectedTenant) {
    return <main className="auth-page" dir="rtl"><section className="auth-card auth-status">
      <div className="auth-brand"><span>C.</span><div><strong>COLORIST</strong><small>PROFESSIONAL COLOR INTELLIGENCE</small></div></div>
      <span className="auth-eyebrow">تم التحقق من الهوية والعضويات</span>
      <h1>اختاري مساحة الصالون</h1>
      <p className="auth-description">كل مساحة عمل معزولة عن الأخرى. اختاري الصالون الذي تعملين ضمنه لهذه الجلسة.</p>
      <div className="tenant-choice-list">{user.memberships.map((membership) => <button key={membership.tenantId} onClick={() => setSelectedTenantId(membership.tenantId)}>
        <strong>{membership.tenantName}</strong><span>{roleLabel(membership.role)}</span>
      </button>)}</div>
      <button className="auth-submit" onClick={onSignOut}>تسجيل الخروج</button>
    </section></main>;
  }

  return <App user={user} tenant={selectedTenant} api={api} onTenantChange={setSelectedTenantId} />;
}

function roleLabel(role: string): string {
  const labels: Record<string, string> = {
    owner: "مالك", admin: "مدير", colorist: "مختص ألوان",
    assistant: "مساعد", viewer: "مشاهد"
  };
  return labels[role] ?? role;
}

function GateMessage({ title, detail, onSignOut }: { title: string; detail: string; onSignOut?: () => void }) {
  return <main className="auth-page" dir="rtl"><section className="auth-card auth-status">
    <div className="auth-brand"><span>C.</span><div><strong>COLORIST</strong><small>PROFESSIONAL COLOR INTELLIGENCE</small></div></div>
    <h1>{title}</h1><p className="auth-description">{detail}</p>
    {onSignOut && <button className="auth-submit" onClick={onSignOut}>تسجيل الخروج</button>}
  </section></main>;
}

function MembershipNotice({ user, onSignOut }: { user: CurrentUser; onSignOut: () => void }) {
  const roles: Record<string, string> = { owner: "مالك", admin: "مدير", colorist: "مختص ألوان", assistant: "مساعد", viewer: "مشاهد" };
  return <main className="auth-page" dir="rtl"><section className="auth-card auth-status">
    <div className="auth-brand"><span>C.</span><div><strong>COLORIST</strong><small>PROFESSIONAL COLOR INTELLIGENCE</small></div></div>
    <span className="auth-eyebrow">تم التحقق من الهوية والعضوية</span><h1>أهلاً بك في Colorist</h1>
    <p className="auth-description">تم التحقق من عضويتك. مساحة العمل ستُفتح بعد اكتمال ربط العمليات بسياق الصالون والتحقق من صلاحيات البيانات على الخادم.</p>
    <div className="membership-list">{user.memberships.map((membership) => <div key={membership.tenantId}><strong>{membership.tenantName}</strong><span>{roles[membership.role] ?? membership.role}</span></div>)}</div>
    <p className="auth-footnote">حمايةً لبيانات الصالون، لا يمكن حالياً إدخال أو عرض بيانات الزبائن من هذه المرحلة.</p>
    <button className="auth-submit" onClick={onSignOut}>تسجيل الخروج</button>
  </section></main>;
}
