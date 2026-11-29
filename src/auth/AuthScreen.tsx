import { useState, type FormEvent } from "react";
import type { ColoristAuthClient } from "./client.js";
import "./auth.css";

type AuthMode = "sign-in" | "sign-up" | "verify-email";

export default function AuthScreen({ client }: { client: ColoristAuthClient }) {
  const [mode, setMode] = useState<AuthMode>("sign-in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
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
        setMode("verify-email");
        setNotice("أرسلنا رمز تحقق إلى بريدك الإلكتروني. أدخله لإكمال إنشاء الحساب.");
      } else if (mode === "verify-email") {
        const result = await client.emailOtp.verifyEmail({ email: email.trim(), otp: otp.trim() });
        if (result.error) throw result.error;
        setMode("sign-in");
        setOtp("");
        setPassword("");
        setNotice("تم تأكيد البريد الإلكتروني. إذا لم يتم تسجيل الدخول تلقائياً، سجّل الدخول.");
      } else {
        await client.signIn.email({ email: email.trim(), password });
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تعذّر إكمال الطلب. حاول مرة أخرى.");
    } finally {
      setBusy(false);
    }
  }

  async function resendCode() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await client.emailOtp.sendVerificationOtp({
        email: email.trim(),
        type: "email-verification"
      });
      if (result.error) throw result.error;
      setNotice("تم إرسال رمز تحقق جديد إلى بريدك الإلكتروني.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تعذّر إرسال رمز جديد. حاول لاحقاً.");
    } finally {
      setBusy(false);
    }
  }

  const isVerification = mode === "verify-email";
  const isSignUp = mode === "sign-up";

  return <main className="auth-page" dir="rtl">
    <section className="auth-card">
      <div className="auth-brand"><span>C.</span><div><strong>COLORIST</strong><small>PROFESSIONAL COLOR INTELLIGENCE</small></div></div>
      <span className="auth-eyebrow">مساحة العمل المهنية</span>
      <h1>{isVerification ? "تأكيد البريد الإلكتروني" : isSignUp ? "إنشاء حساب Colorist" : "مرحباً بعودتك"}</h1>
      <p className="auth-description">{isVerification ? "أدخل رمز التحقق المرسل إلى بريدك الإلكتروني." : "سجّل الدخول للوصول إلى مساحة العمل المرتبطة بصالونك."}</p>
      <form onSubmit={submit} className="auth-form">
        {isSignUp && <label>الاسم
          <input autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} required maxLength={100} />
        </label>}
        <label>البريد الإلكتروني
          <input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required maxLength={254} readOnly={isVerification} />
        </label>
        {isVerification
          ? <label>رمز التحقق
              <input inputMode="numeric" autoComplete="one-time-code" value={otp} onChange={(event) => setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))} required minLength={6} maxLength={6} />
            </label>
          : <label>كلمة المرور
              <input type="password" autoComplete={isSignUp ? "new-password" : "current-password"} value={password} onChange={(event) => setPassword(event.target.value)} required minLength={8} maxLength={128} />
            </label>}
        {notice && <p className="auth-notice" role="status">{notice}</p>}
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button className="auth-submit" type="submit" disabled={busy}>{busy ? "يرجى الانتظار…" : isVerification ? "تأكيد البريد" : isSignUp ? "إنشاء الحساب" : "تسجيل الدخول"}</button>
      </form>
      {isVerification && <button className="auth-switch" type="button" disabled={busy} onClick={() => void resendCode()}>إعادة إرسال رمز التحقق</button>}
      <button className="auth-switch" type="button" disabled={busy} onClick={() => { setMode(isVerification || isSignUp ? "sign-in" : "sign-up"); setError(""); setNotice(""); }}>
        {isVerification || isSignUp ? "العودة إلى تسجيل الدخول" : "ليس لديك حساب؟ أنشئ حساباً"}
      </button>
      <p className="auth-footnote">يتطلب إنشاء الحساب تأكيد البريد الإلكتروني. إنشاء الحساب لا يمنح تلقائياً عضوية في أي صالون.</p>
    </section>
  </main>;
}
