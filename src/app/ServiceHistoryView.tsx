import { useEffect, useState } from "react";
import { ApiClientError, type ServiceCasePage, type StoredServiceCase } from "../lib/api/client.js";
import ServiceCaseDetail from "./ServiceCaseDetail.js";
import type { TenantMembership } from "../lib/api/client.js";

type Api = ReturnType<typeof import("../lib/api/client.js").createColoristApiClient>;

export default function ServiceHistoryView({
  api,
  tenant
}: {
  api: Api;
  tenant: TenantMembership;
}) {
  const [page, setPage] = useState<ServiceCasePage>({ cases: [], nextCursor: null });
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(null);
  const [selectedCase, setSelectedCase] = useState<StoredServiceCase | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [detailRefreshVersion, setDetailRefreshVersion] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    setPage({ cases: [], nextCursor: null });
    setSelectedCaseId(null);
    setSelectedCase(null);
    setDetailError(null);
    void api.getServiceCaseHistory(tenant.tenantId).then((result) => {
      if (active) setPage(result);
    }).catch((cause: unknown) => {
      if (active) setError(readableError(cause));
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [api, tenant.tenantId, refreshVersion]);

  useEffect(() => {
    let active = true;
    if (!selectedCaseId) {
      setSelectedCase(null);
      setDetailError(null);
      setDetailLoading(false);
      return () => { active = false; };
    }
    setDetailLoading(true);
    setDetailError(null);
    setSelectedCase(null);
    void api.getServiceCase(tenant.tenantId, selectedCaseId).then((record) => {
      if (active) setSelectedCase(record);
    }).catch((cause: unknown) => {
      if (active) setDetailError(readableError(cause));
    }).finally(() => {
      if (active) setDetailLoading(false);
    });
    return () => { active = false; };
  }, [api, tenant.tenantId, selectedCaseId, detailRefreshVersion]);

  const loadMore = async () => {
    if (!page.nextCursor || loadingMore) return;
    setLoadingMore(true);
    setError(null);
    try {
      const next = await api.getServiceCaseHistory(tenant.tenantId, 20, page.nextCursor);
      setPage((current) => ({
        cases: [...current.cases, ...next.cases],
        nextCursor: next.nextCursor
      }));
    } catch (cause) {
      setError(readableError(cause));
    } finally {
      setLoadingMore(false);
    }
  };

  return <section className="history-page">
    <div className="consultation-intro">
      <span className="eyebrow">سجل الصالون · بيانات الخادم</span>
      <h2>تاريخ الخدمات والنتائج</h2>
      <p>السجل تابع لمساحة الصالون المحددة، ويُحمّل على صفحات صغيرة دون تخزين محلي.</p>
      <span className="temporary-note">الصالون الحالي: {tenant.tenantName} · لا يتم تحميل بيانات صالون آخر.</span>
    </div>

    {loading && <div className="history-state" role="status">جارٍ تحميل سجل الخدمات…</div>}
    {!loading && error && <div className="history-state history-error" role="alert">
      <strong>تعذّر تحميل سجل الخدمات</strong><p>{error}</p>
      <button className="secondary-button" onClick={() => setRefreshVersion((value) => value + 1)}>إعادة المحاولة</button>
    </div>}
    {!loading && !error && page.cases.length === 0 && <div className="history-state">
      <strong>لا توجد خدمات محفوظة لهذا الصالون</strong>
      <p>قد لا يكون تخزين الخدمات مفعّلاً بعد. لن نعرض بيانات تجريبية على أنها سجلات حقيقية.</p>
      <button className="secondary-button" onClick={() => setRefreshVersion((value) => value + 1)}>تحديث السجل</button>
    </div>}
    {!loading && page.cases.length > 0 && <>
      <div className="history-summary"><strong>{page.cases.length}</strong><span>خدمة محمّلة</span></div>
      <div className="history-list">{page.cases.map((item) => <article className="history-card" key={item.id}>
        <div className="history-card-head">
          <div><span className="eyebrow">{item.serviceKey}</span><h3>خدمة موثّقة</h3></div>
          <time dateTime={item.createdAt}>{new Intl.DateTimeFormat("ar", { dateStyle: "medium", timeStyle: "short" }).format(new Date(item.createdAt))}</time>
        </div>
        <dl>
          <div><dt>مرجع الحالة المستعار</dt><dd>{item.clientRef}</dd></div>
          <div><dt>إصدار السجل</dt><dd>{item.caseVersion}</dd></div>
          <div><dt>موافقة حفظ السجل</dt><dd>{consentLabel(item.consents.find((consent) => consent.scope === "salon_record")?.decision)}</dd></div>
          <div><dt>موافقة التعلّم</dt><dd>{consentLabel(item.consents.find((consent) => consent.scope === "secondary_learning")?.decision)}</dd></div>
        </dl>
        <button type="button" className="secondary-button" onClick={() => setSelectedCaseId(item.id)} disabled={detailLoading && selectedCaseId === item.id} aria-expanded={selectedCaseId === item.id}>
          {selectedCaseId === item.id && detailLoading ? "جارٍ تحميل التفاصيل…" : "عرض تفاصيل الخدمة"}
        </button>
        {selectedCaseId === item.id && detailLoading && <p role="status">جارٍ تحميل التفاصيل من الخادم…</p>}
        {selectedCaseId === item.id && detailError && <div className="history-state history-error" role="alert">
          <p>{detailError}</p>
          <button type="button" className="secondary-button" onClick={() => setDetailRefreshVersion((value) => value + 1)}>إعادة تحميل التفاصيل</button>
        </div>}
        {selectedCaseId === item.id && selectedCase && <ServiceCaseDetail record={selectedCase} onClose={() => setSelectedCaseId(null)} />}
      </article>)}</div>
      {page.nextCursor && <button className="primary-button history-more" disabled={loadingMore} onClick={() => void loadMore()}>
        {loadingMore ? "جارٍ تحميل المزيد…" : "تحميل خدمات أقدم"}
      </button>}
    </>}
  </section>;
}

function consentLabel(value: string | undefined): string {
  if (value === "granted") return "ممنوحة";
  if (value === "denied") return "مرفوضة";
  if (value === "revoked") return "مسحوبة";
  return "غير متاحة";
}

function readableError(cause: unknown): string {
  if (cause instanceof ApiClientError) {
    if (cause.code === "case_storage_disabled") return "الحفظ الدائم مغلق حالياً بقرار أمان. لم يتم حفظ أو عرض بيانات الزبائن.";
    if (cause.status === 401) return "انتهت جلسة الدخول أو لم يعد التوكن صالحاً. أعيدي تسجيل الدخول.";
    if (cause.code === "case_not_found") return "السجل غير موجود أو غير متاح ضمن مساحة هذا الصالون.";
    if (cause.status === 404) return "واجهة سجل الخدمات غير موجودة على نسخة الخادم الحالية. يلزم نشر إصدار API المطابق.";
  }
  return "الخادم غير متاح حالياً. لم يتم تغيير أي بيانات؛ حاولي مجدداً لاحقاً.";
}
