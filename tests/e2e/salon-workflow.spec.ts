import { expect, test, type Page, type Route } from "@playwright/test";

const tenantId = "11111111-1111-4111-8111-111111111111";
const caseId = "22222222-2222-4222-8222-222222222222";
const createdAt = "2026-11-30T10:00:00.000Z";

type CaseRecord = {
  id: string;
  tenantId: string;
  clientRef: string;
  serviceKey: string;
  schemaVersion: number;
  caseVersion: number;
  diagnosis: Record<string, unknown>;
  plannedSnapshot: Record<string, unknown>;
  actualWork: Record<string, unknown>;
  observedResult: Record<string, unknown>;
  createdAt: string;
  consents: Array<{ scope: string; decision: string; policyVersion: string; decidedAt: string }>;
};

async function installApiFixture(page: Page, failFirstCreate = false) {
  let createdCase: CaseRecord | null = null;
  let createAttempts = 0;
  const createRequests: Array<{ key: string | null; body: unknown }> = [];

  await page.route("**/v1/tenants/**", async (route: Route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    if (request.method() === "POST" && path === `/v1/tenants/${tenantId}/cases`) {
      createAttempts += 1;
      createRequests.push({
        key: request.headers()["idempotency-key"] ?? null,
        body: request.postDataJSON()
      });
      if (failFirstCreate && createAttempts === 1) {
        await route.fulfill({ status: 503, json: { error: "temporary_failure" } });
        return;
      }
      const input = request.postDataJSON() as Record<string, unknown>;
      const consents = (input.consents as Array<{ scope: string; decision: string }>).map((consent) => ({
        ...consent,
        policyVersion: "e2e-policy-v1",
        decidedAt: createdAt
      }));
      createdCase = {
        id: caseId,
        tenantId,
        clientRef: String(input.clientRef),
        serviceKey: String(input.serviceKey),
        schemaVersion: Number(input.schemaVersion),
        caseVersion: 1,
        diagnosis: input.diagnosis as Record<string, unknown>,
        plannedSnapshot: input.plannedSnapshot as Record<string, unknown>,
        actualWork: input.actualWork as Record<string, unknown>,
        observedResult: input.observedResult as Record<string, unknown>,
        createdAt,
        consents
      };
      await route.fulfill({ status: 201, json: { case: createdCase } });
      return;
    }

    const clientPath = path.match(new RegExp(`^/v1/tenants/${tenantId}/clients(?:/([^/]+)/cases(?:/([^/]+))?)?$`));
    if (request.method() === "GET" && clientPath && !clientPath[1]) {
      await route.fulfill({
        status: 200,
        json: {
          clients: createdCase ? [{
            clientRef: createdCase.clientRef,
            serviceCount: 1,
            firstRecordedAt: createdAt,
            lastRecordedAt: createdAt
          }] : [],
          nextCursor: null
        }
      });
      return;
    }
    if (request.method() === "GET" && clientPath?.[1] && !clientPath[2]) {
      const summaries = createdCase && createdCase.clientRef === clientPath[1] ? [{
        id: createdCase.id,
        tenantId: createdCase.tenantId,
        clientRef: createdCase.clientRef,
        serviceKey: createdCase.serviceKey,
        caseVersion: createdCase.caseVersion,
        createdAt: createdCase.createdAt,
        consents: createdCase.consents
      }] : [];
      await route.fulfill({ status: 200, json: { cases: summaries, nextCursor: null } });
      return;
    }
    if (request.method() === "GET" && clientPath?.[1] && clientPath[2]) {
      if (!createdCase || createdCase.clientRef !== clientPath[1] || createdCase.id !== clientPath[2]) {
        await route.fulfill({ status: 404, json: { error: "not_found" } });
        return;
      }
      await route.fulfill({ status: 200, json: { case: createdCase } });
      return;
    }
    await route.fulfill({ status: 404, json: { error: "not_found" } });
  });

  return { createRequests };
}

async function completeDiagnosisAndValidateOutcome(page: Page) {
  await page.getByRole("button", { name: "تشخيص جديد" }).click();
  await page.locator(".consultation-page").getByLabel("نوع الخدمة").selectOption("fullColor");
  await page.getByLabel("اللون الحالي الأقرب").selectOption({ index: 1 });
  await page.getByLabel("اللون المستهدف").selectOption({ index: 2 });
  await page.getByLabel("طول الشعر").selectOption("medium");
  await page.getByLabel("كثافة الشعر").selectOption("medium");

  for (let index = 0; index < 3; index += 1) {
    await page.getByLabel("المستوى الطبيعي").nth(index).selectOption("5");
    await page.getByLabel("نسبة الشيب %").nth(index).fill("0");
    await page.locator(".consultation-page").getByLabel("المسامية").nth(index).selectOption("medium");
    await page.locator(".consultation-page").getByLabel("حالة الشعر").nth(index).selectOption("healthy");
    await page.getByLabel("الصبغة الأساسية الظاهرة").nth(index).selectOption("orange");
    await page.getByLabel("شدة الصبغة الظاهرة").nth(index).selectOption("moderate");
  }
  await page.getByLabel("التاريخ الكيميائي").selectOption("none");
  await page.getByLabel("اختبار الخصلة").selectOption("passed");
  await page.getByLabel("اختبار تنبيه الحساسية").selectOption("noReaction");
  await page.getByLabel("تاريخ إجراء الاختبار").fill("2026-11-30");
  await page.getByLabel("تاريخ اكتمال المراقبة وتسجيل النتيجة").fill("2026-11-30");
  await page.getByLabel("المنتج المحدد الذي أُجري عليه الاختبار").fill("ELGON-SYNTHETIC-TEST-1");
  await page.getByLabel("مرجع تعليمات الشركة الحالية للمنتج والسوق").fill("synthetic-e2e-instruction-reference-v1");
  await page.getByLabel(/أؤكد إجراء الاختبار واستكمال فترة المراقبة/).check();
  await page.getByLabel("حالة فروة الرأس").selectOption("normal");
  await page.getByLabel("إضاءة تقييم اللون").selectOption("standardized");
  await expect(page.getByRole("heading", { name: "مكتمل للمراجعة المهنية" })).toBeVisible();

  await page.getByRole("button", { name: "توثيق الخدمة" }).click();
  await page.getByLabel("مرجع الموظفة المستعار").fill("staff-11111111-1111-4111-8111-111111111111");
  await page.getByLabel("معرّف الخطة").fill("plan-11111111-1111-4111-8111-111111111111");
  await page.getByLabel("إصدار الخطة").fill("plan-v1");
  for (let index = 0; index < 3; index += 1) {
    await page.getByLabel("كود المنتج الفعلي").nth(index).fill("ELGON-TEST-1");
    await page.getByLabel("الكمية الفعلية بالغرام").nth(index).fill("20");
  }
  await page.getByLabel("تقييم المختصة").selectOption("metTarget");
  await page.getByLabel("رضا الزبونة").selectOption("satisfied");
  await page.getByLabel("الاحتفاظ بسجل الخدمة داخل مساحة الصالون").selectOption("yes");
  await page.getByLabel("استخدام الحالة في التعلّم المجمّع (موافقة منفصلة)").selectOption("no");
  await page.getByRole("button", { name: "تحقّق من اكتمال سجل الخدمة" }).click();
  await expect(page.getByRole("heading", { name: "مراجعة نهائية قبل الحفظ" })).toBeVisible();
}

test("salon journey: diagnosis, save, client directory, history and on-demand details", async ({ page }) => {
  await installApiFixture(page);
  await page.goto("/tests/e2e/workflow-harness.html");
  await completeDiagnosisAndValidateOutcome(page);
  await page.getByRole("button", { name: "حفظ سجل الخدمة" }).click();
  await expect(page.getByText("تم حفظ سجل الخدمة في مساحة الصالون")).toBeVisible();

  await page.getByRole("button", { name: "الزبائن" }).click();
  await expect(page.locator(".client-directory-card .eyebrow")).toHaveText("مرجع الزبون المستعار");
  await page.getByRole("button", { name: "عرض سجل الخدمات" }).click();
  await expect(page.getByRole("heading", { name: "سجل هذا الملف" })).toBeVisible();
  await page.getByRole("button", { name: "عرض تفاصيل الخدمة" }).click();
  await expect(page.getByRole("heading", { name: "تفاصيل الخدمة المحفوظة" })).toBeVisible();
  await expect(page.getByText(/المنتج: ELGON-TEST-1/).first()).toBeVisible();
});

test("uncertain save retry reuses the exact idempotency key and payload", async ({ page }) => {
  const fixture = await installApiFixture(page, true);
  await page.goto("/tests/e2e/workflow-harness.html");
  await completeDiagnosisAndValidateOutcome(page);
  await page.getByRole("button", { name: "حفظ سجل الخدمة" }).click();
  await expect(page.getByText("تعذّر تأكيد حفظ السجل")).toBeVisible();
  await page.getByRole("button", { name: "إعادة المحاولة بنفس الطلب" }).click();
  await expect(page.getByText("تم حفظ سجل الخدمة في مساحة الصالون")).toBeVisible();

  expect(fixture.createRequests).toHaveLength(2);
  expect(fixture.createRequests[0]?.key).toBeTruthy();
  expect(fixture.createRequests[1]?.key).toBe(fixture.createRequests[0]?.key);
  expect(fixture.createRequests[1]?.body).toEqual(fixture.createRequests[0]?.body);
});

test("disabled submission gate never sends a create request", async ({ page }) => {
  const fixture = await installApiFixture(page);
  await page.goto("/tests/e2e/workflow-harness.html?submission=off");
  await completeDiagnosisAndValidateOutcome(page);
  await expect(page.getByRole("button", { name: "حفظ سجل الخدمة" })).toBeDisabled();
  expect(fixture.createRequests).toHaveLength(0);
});

test("switching salons discards the previous in-memory consultation", async ({ page }) => {
  await page.goto("/tests/e2e/workflow-harness.html");
  await page.getByRole("button", { name: "تشخيص جديد" }).click();
  await page.locator(".consultation-page").getByLabel("نوع الخدمة").selectOption("fullColor");
  await page.getByLabel("اختيار الصالون").selectOption("33333333-3333-4333-8333-333333333333");
  await expect(page.getByRole("heading", { name: "مساحة العمل" })).toBeVisible();
  await page.getByRole("button", { name: "تشخيص جديد" }).click();
  await expect(page.locator(".consultation-page").getByLabel("نوع الخدمة")).toHaveValue("");
});


test("learning view explains the closed case-storage release gate accurately", async ({ page }) => {
  await page.route("**/v1/learning/insights", (route) =>
    route.fulfill({ status: 503, json: { error: "learning_insights_disabled" } })
  );
  await page.goto("/tests/e2e/workflow-harness.html");
  await page.getByRole("button", { name: "تعلّم Colorist" }).click();
  await expect(page.getByText(/قراءة المؤشرات العالمية مغلقة افتراضياً/)).toBeVisible();
  await expect(page.getByText(/تسجيل الدخول والتحقق من عضوية الصالون مرتبطان بالخادم/)).toBeVisible();
  await expect(page.getByText(/حفظ سجلات الصالون ما زال مغلقاً افتراضياً/)).toBeVisible();
  await expect(page.getByText(/لا توجد حالياً قاعدة بيانات متصلة/)).toHaveCount(0);
});

test("learning view renders safe aggregate insights and hidden rare distributions", async ({ page }) => {
  await page.route("**/v1/learning/insights", (route) =>
    route.fulfill({
      status: 200,
      json: {
        evidenceType: "descriptive_only",
        minimumCohortSize: 20,
        qualityStatus: "accepted_contributions_only",
        uncertainty: "not_estimated_in_v1",
        limitations: ["Descriptive only"],
        insights: [{
          jurisdiction_code: "JO",
          service_key: "fullColor",
          catalog_version: "elgon-catalog-v1",
          starting_level_band: "4-6",
          first_observed_month: "2026-01",
          last_observed_month: "2026-11",
          sample_size: 40,
          target_result_distribution: { metTarget: 20, partiallyMetTarget: 20 },
          target_result_suppressed: false,
          evenness_distribution: null,
          evenness_suppressed: true
        }]
      }
    })
  );
  await page.goto("/tests/e2e/workflow-harness.html");
  await page.getByRole("button", { name: "تعلّم Colorist" }).click();
  await expect(page.getByText("JO · صبغة كاملة")).toBeVisible();
  await expect(page.getByText("Descriptive only")).toBeVisible();
  await expect(page.getByText("40 حالة")).toBeVisible();
  await expect(page.getByText("التوزيع مخفي لحماية الفئات الصغيرة أو البيانات غير المكتملة.")).toBeVisible();
});
