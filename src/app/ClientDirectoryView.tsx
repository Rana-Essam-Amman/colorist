import { useEffect, useState } from "react";
import ClientServiceHistoryView from "./ClientServiceHistoryView.js";
import {
  ApiClientError,
  type ClientDirectoryPage,
  type TenantMembership,
  type createColoristApiClient
} from "../lib/api/client.js";

type DirectoryApi = Pick<ReturnType<typeof createColoristApiClient>,
  "getClientDirectory" | "getClientServiceCaseHistory" | "getClientServiceCase">;

export default function ClientDirectoryView({
  api,
  tenant,
  onSelectClient
}: {
  api: DirectoryApi;
  tenant: TenantMembership;
  onSelectClient?: (clientRef: string) => void;
}) {
  const [page, setPage] = useState<ClientDirectoryPage>({ clients: [], nextCursor: null });
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [selectedClientRef, setSelectedClientRef] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    setPage({ clients: [], nextCursor: null });
    void api.getClientDirectory(tenant.tenantId).then((result) => {
      if (active) setPage(result);
    }).catch((cause: unknown) => {
      if (active) setError(readableError(cause));
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [api, tenant.tenantId, refreshVersion]);

  const loadMore = async () => {
    if (!page.nextCursor || loadingMore) return;
    setLoadingMore(true);
    setError(null);
    try {
      const next = await api.getClientDirectory(tenant.tenantId, 20, page.nextCursor);
      setPage((current) => ({
        clients: [...current.clients, ...next.clients],
        nextCursor: next.nextCursor
      }));
    } catch (cause) {
      setError(readableError(cause));
    } finally {
      setLoadingMore(false);
    }
  };

  return <section className="client-directory">
    <div className="consultation-intro">
      <span className="eyebrow">ملفات الصالون · فهرس مستعار</span>
      <h2>ملفات الزبائن المرتبطة بالخدمات المحفوظة</h2>
      <p>يعرض هذا الفهرس مراجع مستعارة وإحصاءات الخدمة فقط، دون أسماء أو أرقام أو صور أو ملاحظات شخصية.</p>
      <span className="temporary-note">الصالون الحالي: {tenant.tenantName} · لا يتم تحميل بيانات صالون آخر.</span>
    </div>

    {selectedClientRef ? <ClientServiceHistoryView
      api={api} tenant={tenant} clientRef={selectedClientRef} onBack={() => setSelectedClientRef(null)}
    /> : <>
    {loading && <div className="history-state" role="status">جارٍ تحميل ملفات الزبائن…</div>}
    {!loading && error && <div className="history-state history-error" role="alert">
      <strong>تعذّر تحميل ملفات الزبائن</strong><p>{error}</p>
      <button className="secondary-button" onClick={() => setRefreshVersion((value) => value + 1)}>إعادة المحاولة</button>
    </div>}
    {!loading && !error && page.clients.length === 0 && <div className="history-state">
      <strong>لا توجد ملفات زبائن محفوظة لهذا الصالون</strong>
      <p>الفهرس مشتق من سجلات الخدمات المسموح بالاحتفاظ بها. لا نعرض بيانات تجريبية على أنها ملفات حقيقية.</p>
      <button className="secondary-button" onClick={() => setRefreshVersion((value) => value + 1)}>تحديث الفهرس</button>
    </div>}
    {!loading && page.clients.length > 0 && <>
      <div className="history-summary"><strong>{page.clients.length}</strong><span>ملفاً محمّلاً</span></div>
      <div className="client-directory-list">{page.clients.map((client) => <article className="client-directory-card" key={client.clientRef}>
        <div><span className="eyebrow">مرجع الزبون المستعار</span><h3>{client.clientRef}</h3></div>
        <dl>
          <div><dt>عدد الخدمات</dt><dd>{client.serviceCount}</dd></div>
          <div><dt>أول سجل</dt><dd>{formatDate(client.firstRecordedAt)}</dd></div>
          <div><dt>آخر سجل</dt><dd>{formatDate(client.lastRecordedAt)}</dd></div>
        </dl>
        <button type="button" className="secondary-button" onClick={() => setSelectedClientRef(client.clientRef)}>
          عرض سجل الخدمات
        </button>
        {onSelectClient && <button type="button" className="secondary-button" onClick={() => onSelectClient(client.clientRef)}>
          بدء استشارة لهذا الملف
        </button>}
      </article>)}</div>
      {page.nextCursor && <button className="primary-button history-more" disabled={loadingMore} onClick={() => void loadMore()}>
        {loadingMore ? "جارٍ تحميل المزيد…" : "تحميل ملفات أقدم"}
      </button>}
    </>}
    <p className="client-directory-privacy">هذا الملف مرجع مستعار مرتبط بسجل الخدمات المحفوظ فقط؛ لا توجد حقول لإضافة أسماء أو بيانات اتصال. إدارة بيانات تعريفية أو صور أو تعديل الملف تحتاج مرحلة مستقلة للموافقة والخصوصية.</p>
    </>}
  </section>;
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("ar", { dateStyle: "medium" }).format(new Date(value));
}

function readableError(cause: unknown): string {
  if (cause instanceof ApiClientError) {
    if (cause.code === "case_storage_disabled") return "تخزين سجلات الصالون مغلق حالياً على الخادم.";
    if (cause.status === 401) return "انتهت جلسة الدخول أو لم يعد التوكن صالحاً. أعيدي تسجيل الدخول.";
    if (cause.status === 404) return "واجهة فهرس الزبائن غير موجودة على نسخة الخادم الحالية.";
  }
  return "الخادم غير متاح حالياً. لم يتم تغيير أي بيانات؛ حاولي مجدداً لاحقاً.";
}
