import { useEffect, useState } from "react";
import type { ServiceCasePage, StoredServiceCase, TenantMembership, createColoristApiClient } from "../lib/api/client.js";
import { ApiClientError } from "../lib/api/client.js";
import ServiceCaseDetail from "./ServiceCaseDetail.js";

type ClientHistoryApi = Pick<ReturnType<typeof createColoristApiClient>,
  "getClientServiceCaseHistory" | "getClientServiceCase">;

export default function ClientServiceHistoryView({
  api, tenant, clientRef, onBack
}: {
  api: ClientHistoryApi;
  tenant: TenantMembership;
  clientRef: string;
  onBack: () => void;
}) {
  const [page, setPage] = useState<ServiceCasePage>({ cases: [], nextCursor: null });
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(null);
  const [selectedCase, setSelectedCase] = useState<StoredServiceCase | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [detailRefreshVersion, setDetailRefreshVersion] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    setPage({ cases: [], nextCursor: null });
    setSelectedCaseId(null);
    setSelectedCase(null);
    void api.getClientServiceCaseHistory(tenant.tenantId, clientRef).then((result) => {
      if (active) setPage(result);
    }).catch((cause: unknown) => {
      if (active) setError(readableError(cause));
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [api, tenant.tenantId, clientRef, refreshVersion]);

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
    void api.getClientServiceCase(tenant.tenantId, clientRef, selectedCaseId).then((record) => {
      if (active) setSelectedCase(record);
    }).catch((cause: unknown) => {
      if (active) setDetailError(readableError(cause));
    }).finally(() => {
      if (active) setDetailLoading(false);
    });
    return () => { active = false; };
  }, [api, tenant.tenantId, clientRef, selectedCaseId, detailRefreshVersion]);

  const loadMore = async () => {
    if (!page.nextCursor || loadingMore) return;
    setLoadingMore(true);
    setError(null);
    try {
      const next = await api.getClientServiceCaseHistory(tenant.tenantId, clientRef, 20, page.nextCursor);
      setPage((current) => ({ cases: [...current.cases, ...next.cases], nextCursor: next.nextCursor }));
    } catch (cause) {
      setError(readableError(cause));
    } finally {
      setLoadingMore(false);
    }
  };

  return <section className="client-service-history">
    <button type="button" className="text-button" onClick={onBack}>← العودة إلى ملفات الزبائن</button>
    <div className="consultation-intro">
      <span className="eyebrow">سجل خدمات مستعار</span>
      <h2>سجل هذا الملف</h2>
      <p>المرجع: {clientRef} · الصالون: {tenant.tenantName}. لا تُحمّل التفاصيل إلا عند فتح الحالة.</p>
    </div>
    {loading && <div className="history-state" role="status">جارٍ تحميل سجل هذا الملف…</div>}
    {!loading && error && <div className="history-state history-error" role="alert"><p>{error}</p><button type="button" className="secondary-button" onClick={() => setRefreshVersion((value) => value + 1)}>إعادة المحاولة</button></div>}
    {!loading && !error && page.cases.length === 0 && <div className="history-state">لا توجد خدمات محفوظة لهذا المرجع.</div>}
    {!loading && !error && page.cases.map((item) => <article className="history-card" key={item.id}>
      <div className="history-card-head">
        <div><span className="eyebrow">{item.serviceKey}</span><h3>خدمة موثّقة</h3></div>
        <time dateTime={item.createdAt}>{new Intl.DateTimeFormat("ar", { dateStyle: "medium", timeStyle: "short" }).format(new Date(item.createdAt))}</time>
      </div>
      <p>إصدار السجل: {item.caseVersion} · موافقة الحفظ: {item.consents.find((entry) => entry.scope === "salon_record")?.decision ?? "غير متاحة"}</p>
      <button type="button" className="secondary-button" onClick={() => setSelectedCaseId(item.id)} disabled={detailLoading && selectedCaseId === item.id}>عرض تفاصيل الخدمة</button>
      {selectedCaseId === item.id && detailLoading && <p role="status">جارٍ تحميل التفاصيل…</p>}
      {selectedCaseId === item.id && detailError && <div className="history-state history-error" role="alert"><p>{detailError}</p><button type="button" className="secondary-button" onClick={() => setDetailRefreshVersion((value) => value + 1)}>إعادة تحميل التفاصيل</button></div>}
      {selectedCaseId === item.id && selectedCase && <ServiceCaseDetail record={selectedCase} onClose={() => setSelectedCaseId(null)} />}
    </article>)}
    {page.nextCursor && <button className="primary-button history-more" disabled={loadingMore} onClick={() => void loadMore()}>{loadingMore ? "جارٍ تحميل المزيد…" : "تحميل خدمات أقدم"}</button>}
  </section>;
}

function readableError(cause: unknown): string {
  if (cause instanceof ApiClientError) {
    if (cause.code === "case_storage_disabled") return "تخزين سجلات الصالون مغلق حالياً على الخادم.";
    if (cause.status === 401) return "انتهت جلسة الدخول أو لم يعد التوكن صالحاً.";
    if (cause.status === 404) return "السجل غير موجود أو غير متاح ضمن ملف هذا الصالون.";
  }
  return "الخادم غير متاح حالياً. لم يتم تغيير أي بيانات؛ حاولي مجدداً لاحقاً.";
}
