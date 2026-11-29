import { useState, type FormEvent } from "react";
import type { ColoristAuthClient } from "./client.js";
import "./auth.css";

type AuthMode = "sign-in" | "sign-up";

export default function AuthScreen({ client }: { client: ColoristAuthClient }) {
  const [mode, setMode] = useState<AuthMode>("sign-in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");

    try {
      if (mode === "sign-up") {
        await client.signUp.email({ name: name.trim(), email: email.trim(), password });
        setNotice("تم إنشاء الحساب. افحص بريدك لإكمال التحقق، ثم ارجع إلى التطبيق. إذا لم يتم تسجيل الدخول تلقائياً، سجّل الدخول.");
        setMode("sign-in");
        setPassword("");
      } else {
        await client.signIn.email({ email: email.trim(), password });
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تعذّر إكمال الطلب. حاول مرة أخرى.");
    } finally {
      setBusy(false);
    }
  }

  return <main className="auth-page" dir="rtl">
    <section className="auth-card">
      <div className="auth-brand"><span>C.</span><div><strong>COLORIST</strong><small>PROFESSIONAL COLOR INTELLIGENCE</small></div></div>
      <span className="auth-eyebrow">مساحة العمل المهنية</span>
      <h1>{mode === "sign-in" ? "مرحباً بعودتك" : "إنشاء حساب Colorist"}</h1>
      <p className="auth-description">سجّل الدخول للوصول إلى مساحة العمل المرتبطة بصالونك.</p>
      <form onSubmit={submit} className="auth-form">
        {mode === "sign-up" && <label>الاسم
          <input autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} required maxLength={100} />
        </label>}
        <label>البريد الإلكتروني
          <input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required maxLength={254} />
        </label>
        <label>كلمة المرور
          <input type="password" autoComplete={mode === "sign-in" ? "current-password" : "new-password"} value={password} onChange={(event) => setPassword(event.target.value)} required minLength={8} maxLength={128} />
        </label>
        {notice && <p className="auth-notice" role="status">{notice}</p>}
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button className="auth-submit" type="submit" disabled={busy}>{busy ? "يرجى الانتظار…" : mode === "sign-in" ? "تسجيل الدخول" : "إنشاء الحساب"}</button>
      </form>
      <button className="auth-switch" type="button" disabled={busy} onClick={() => { setMode(mode === "sign-in" ? "sign-up" : "sign-in"); setError(""); setNotice(""); }}>
        {mode === "sign-in" ? "ليس لديك حساب؟ أنشئ حساباً" : "لديك حساب؟ سجّل الدخول"}
      </button>
      <p className="auth-footnote">يتطلب إنشاء الحساب التحقق من البريد الإلكتروني. إنشاء الحساب لا يمنح تلقائياً عضوية في أي صالون.</p>
    </section>
  </main>;
}
