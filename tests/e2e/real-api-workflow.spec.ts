import { expect, test } from "@playwright/test";

const tenantId = "11111111-1111-4111-8111-111111111111";

test.skip(
  !process.env.COLORIST_E2E_API_URL || !process.env.COLORIST_E2E_ACCESS_TOKEN,
  "requires the disposable real-API integration harness"
);

async function completeDiagnosisAndValidateOutcome(page: import("@playwright/test").Page) {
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
  await page.getByLabel("تاريخ إجراء الاختبار").fill("2026-06-02");
  await page.getByLabel("تاريخ اكتمال المراقبة وتسجيل النتيجة").fill("2026-06-04");
  await page.getByLabel("المنتج المحدد الذي أُجري عليه الاختبار").fill("ELGON-CI-TEST-1");
  await page.getByLabel("مرجع تعليمات الشركة الحالية للمنتج والسوق").fill("ELGON-CI-INSTRUCTIONS-REF");
  await page.getByLabel("أؤكد إجراء الاختبار واستكمال فترة المراقبة وفق تعليمات الشركة الحالية للمنتج والسوق").check();
  await page.getByLabel("حالة فروة الرأس").selectOption("normal");
  await page.getByLabel("إضاءة تقييم اللون").selectOption("standardized");
  await expect(page.getByRole("heading", { name: "مكتمل للمراجعة المهنية" })).toBeVisible();

  await page.getByRole("button", { name: "توثيق الخدمة" }).click();
  await page.getByLabel("مرجع الموظفة المستعار").fill("staff-11111111-1111-4111-8111-111111111111");
  await page.getByLabel("معرّف الخطة").fill("plan-11111111-1111-4111-8111-111111111111");
  await page.getByLabel("إصدار الخطة").fill("plan-v1");
  for (let index = 0; index < 3; index += 1) {
    await page.getByLabel("كود المنتج الفعلي").nth(index).fill("ELGON-CI-TEST-1");
    await page.getByLabel("الكمية الفعلية بالغرام").nth(index).fill("20");
  }
  await page.getByLabel("تقييم المختصة").selectOption("metTarget");
  await page.getByLabel("رضا الزبونة").selectOption("satisfied");
  await page.getByLabel("الاحتفاظ بسجل الخدمة داخل مساحة الصالون").selectOption("yes");
  await page.getByLabel("استخدام الحالة في التعلّم المجمّع (موافقة منفصلة)").selectOption("no");
  await page.getByRole("button", { name: "تحقّق من اكتمال سجل الخدمة" }).click();
  await expect(page.getByRole("heading", { name: "مراجعة نهائية قبل الحفظ" })).toBeVisible();
}

test("real browser saves a salon case through the authenticated API and reads it back", async ({ page }) => {
  const apiBaseUrl = process.env.COLORIST_E2E_API_URL;
  const accessToken = process.env.COLORIST_E2E_ACCESS_TOKEN;
  expect(apiBaseUrl, "CI must provide the disposable API URL").toBeTruthy();
  expect(accessToken, "CI must provide a short-lived test token").toBeTruthy();

  await page.addInitScript((config) => {
    window.__COLORIST_E2E__ = config;
  }, { apiBaseUrl: apiBaseUrl!, accessToken: accessToken! });

  await page.goto("/tests/e2e/workflow-harness.html");
  await completeDiagnosisAndValidateOutcome(page);

  const createResponsePromise = page.waitForResponse((response) =>
    response.url().includes(`/v1/tenants/${tenantId}/cases`) &&
    response.request().method() === "POST"
  );
  await page.getByRole("button", { name: "حفظ سجل الخدمة" }).click();
  const createResponse = await createResponsePromise;
  expect(createResponse.status()).toBe(201);
  await expect(page.getByText("تم حفظ سجل الخدمة في مساحة الصالون")).toBeVisible();

  const directoryResponsePromise = page.waitForResponse((response) =>
    response.url().includes(`/v1/tenants/${tenantId}/clients`) &&
    response.request().method() === "GET"
  );
  await page.getByRole("button", { name: "الزبائن" }).click();
  expect((await directoryResponsePromise).status()).toBe(200);
  await expect(page.locator(".client-directory-card .eyebrow")).toHaveText("مرجع الزبون المستعار");

  const historyResponsePromise = page.waitForResponse((response) =>
    response.url().includes("/cases?") && response.url().includes("/clients/") &&
    response.request().method() === "GET"
  );
  await page.getByRole("button", { name: "عرض سجل الخدمات" }).click();
  expect((await historyResponsePromise).status()).toBe(200);
  await expect(page.getByRole("heading", { name: "سجل هذا الملف" })).toBeVisible();

  const detailResponsePromise = page.waitForResponse((response) =>
    response.url().includes("/cases/") && !response.url().includes("/cases?") &&
    response.request().method() === "GET"
  );
  await page.getByRole("button", { name: "عرض تفاصيل الخدمة" }).click();
  expect((await detailResponsePromise).status()).toBe(200);
  await expect(page.getByRole("heading", { name: "تفاصيل الخدمة المحفوظة" })).toBeVisible();
  await expect(page.getByText(/المنتج: ELGON-CI-TEST-1/).first()).toBeVisible();
});
