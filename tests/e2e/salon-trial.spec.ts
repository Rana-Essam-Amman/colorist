import { expect, test } from "@playwright/test";

async function chooseGreyBlendingStrategy(page: import("@playwright/test").Page) {
  const singleStrategy = page.getByLabel("استراتيجية تغطية الشيب", { exact: true });
  if (await singleStrategy.count()) await singleStrategy.selectOption("GREY_BLENDING");
  for (const strategy of await page.locator('select[aria-label^="هدف التعامل مع الشيب"]').all()) {
    await strategy.selectOption("GREY_BLENDING");
  }
}

async function chooseNoUnwantedReflectionForLegacyScenario(page: import("@playwright/test").Page) {
  const service = page.getByLabel("نوع الخدمة؟");
  if (await service.count() === 0 || await service.inputValue() !== "DYE") return;
  const cases = [
    { history: "تاريخ الشعر", diagnosis: "الانعكاس المزعج الموجود" },
    { history: "تاريخ الشعر - الجذور", diagnosis: "الانعكاس المزعج الموجود - الجذور" },
    { history: "تاريخ الشعر - الأطوال", diagnosis: "الانعكاس المزعج الموجود - الأطوال" },
  ];
  for (const item of cases) {
    const history = page.getByLabel(item.history, { exact: true });
    const diagnosis = page.getByLabel(item.diagnosis, { exact: true });
    if (await history.count() === 0 || await diagnosis.count() === 0 || !await diagnosis.isVisible()) continue;
    const historyValue = await history.inputValue();
    if ((historyValue === "PREVIOUSLY_COLORED" || historyValue === "PREVIOUSLY_LIGHTENED") &&
        await diagnosis.inputValue() === "") await diagnosis.selectOption("NONE");
  }
}


test("Salon Trial: derives the 7/3 to fractional 6.5 reflective grey mix, checks at 15 and finishes at 20 minutes", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-16T08:00:00.000Z") });
  await page.goto("/tests/e2e/workflow-harness.html");
  await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await page.getByRole("button", { name: "النموذج الحالي" }).click();

  await page.getByLabel("تاريخ الشعر").selectOption("NATURAL");
  await page.getByLabel("لون الشعر الحالي").selectOption("7/3");
  await page.getByLabel("المستوى الكسري").selectOption("6.5");
  await page.getByLabel("الانعكاس من الكتالوج").selectOption("/85");

  const greySlider = page.getByLabel("نسبة الشيب من صفر إلى مئة بالمئة");
  await greySlider.press("Home");
  for (let step = 0; step < 30; step += 1) await greySlider.press("ArrowUp");

  await page.getByRole("button", { name: "عادية" }).click();
  await page.getByLabel("وزن اللون الكلي قبل الأكسجين بالغرام").fill("60");
  await chooseNoUnwantedReflectionForLegacyScenario(page);
  const greyStrategy = page.getByLabel("استراتيجية تغطية الشيب");
  await greyStrategy.selectOption("GREY_BLENDING");
  await expect(greyStrategy).toHaveValue("GREY_BLENDING");
  await page.getByRole("button", { name: "عرض النتيجة" }).click();

  const result = page.locator(".employee-result");
  await expect(result).toContainText("درجة مشتقة بين مستويين");
  await expect(result.locator(".employee-formula-list li")).toHaveCount(2);
  await expect(result.locator(".employee-formula-list")).toContainText("1/2 · 6/85");
  await expect(result.locator(".employee-formula-list")).toContainText("1/2 · 7/85");
  await expect(result.locator(".employee-formula-list li strong")).toHaveText(["30 غ", "30 غ"]);
  await expect(page.getByText("الأكسجين: 10 Vol، 60 غرام")).toBeVisible();
  // Equal internal bounds [20,20] render once as "20 دقيقة"; the window itself is unchanged.
  await expect(page.getByText("وقت المعالجة: 20 دقيقة")).toBeVisible();
  await expect(result.getByText("غير معتمدة للتنفيذ الكيميائي")).toBeVisible();

  const audit = page.getByTestId("salon-trial-audit");
  await expect(audit.getByText(/الشعر الحالي: 7\/3/)).toBeVisible();
  await expect(audit.getByText(/الهدف: 6\.5/)).toBeVisible();
  await expect(audit.getByText(/الشيب: 30%/)).toBeVisible();
  await expect(audit.getByText(/المسامية: NORMAL/)).toBeVisible();
  await expect(audit.getByText(/الوزن المدخل: 60 غ/)).toBeVisible();
  await expect(audit.getByText("الخلطة المشتقة")).toBeVisible();
  await expect(audit.getByText(/6\/85 1\/2 \+ 7\/85 1\/2/)).toBeVisible();
  await expect(audit.getByText("الغرامات", { exact: true })).toBeVisible();
  await expect(audit.getByText(/6\/85: 30 غ · 7\/85: 30 غ/)).toBeVisible();

  await page.getByRole("button", { name: "تم وضع الصبغة" }).click();
  await expect(audit.getByText(/بدأ المؤقت/)).toBeVisible();
  await expect(page.getByTestId("processing-time")).toHaveText("20:00");

  await page.clock.fastForward(15 * 60 * 1000);
  await expect(page.getByRole("alert").getByText(/Check Please/)).toBeVisible();
  await expect(page.getByTestId("processing-time")).toHaveText("05:00");
  await expect(audit.getByText(/Check Please/)).toBeVisible();

  await page.clock.fastForward(8_000);
  await expect(page.getByTestId("processing-time")).toHaveText("04:52");
  await page.clock.fastForward(5 * 60 * 1000 - 8_000);

  await expect(page.getByRole("alert").getByText("خلص الوقت - اشطفي")).toBeVisible();
  await expect(page.getByTestId("processing-time")).toHaveText("00:00");
  await expect(audit.getByText(/انتهى المؤقت عند 00:00/)).toBeVisible();
  await expect(audit.getByText(/استؤنف المؤقت بعد Check Please/)).toBeVisible();
});



test("Salon Trial: whole-level reflections follow the selected catalog level and clear stale choices", async ({ page }) => {
  await page.goto("/tests/e2e/workflow-harness.html");
  await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await page.getByRole("button", { name: "النموذج الحالي" }).click();

  await page.getByLabel("تاريخ الشعر").selectOption("NATURAL");
  await page.getByLabel("لون الشعر الحالي").selectOption("9/3");
  const levelSelect = page.getByLabel("المستوى الكسري");
  const reflectionSelect = page.getByLabel("الانعكاس من الكتالوج");
  await expect(levelSelect.locator('option[value="2"]')).toHaveCount(0);

  await levelSelect.selectOption("7");
  await expect(reflectionSelect.locator('option[value="/85"]')).toHaveCount(1);
  await reflectionSelect.selectOption("/85");

  await levelSelect.selectOption("10");
  await expect(reflectionSelect).toHaveValue("");
  await expect(reflectionSelect.locator('option[value="/17"]')).toHaveCount(1);
  await expect(reflectionSelect.locator('option[value="/1"]')).toHaveCount(0);

  await reflectionSelect.selectOption("/17");
  const greySlider = page.getByLabel("نسبة الشيب من صفر إلى مئة بالمئة");
  await greySlider.press("ArrowUp");
  await greySlider.press("Home");
  await page.getByRole("button", { name: "عادية" }).click();
  await page.getByLabel("وزن اللون الكلي قبل الأكسجين بالغرام").fill("60");
  await chooseGreyBlendingStrategy(page);
  await chooseNoUnwantedReflectionForLegacyScenario(page);
  await page.getByRole("button", { name: "عرض النتيجة" }).click();

  const result = page.locator(".employee-result");
  await expect(result).toContainText("مطابقة مباشرة");
  await expect(result.locator(".employee-formula-list li")).toHaveCount(1);
  await expect(result.locator(".employee-formula-list")).toContainText("10/17");
  await expect(result.locator(".employee-formula-list li strong")).toHaveText("60 غ");
  await expect(page.getByText("الأكسجين: 10 Vol، 60 غرام")).toBeVisible();
  await expect(page.getByText("وقت المعالجة: 20 دقيقة")).toBeVisible();
  await expect(result.getByText("غير معتمدة للتنفيذ الكيميائي")).toBeVisible();
});

test("blocked employee result does not display oxidant weight", async ({ page }) => {
  await page.goto("/tests/e2e/workflow-harness.html");
  await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await page.getByRole("button", { name: "النموذج الحالي" }).click();

  await page.getByLabel("تاريخ الشعر").selectOption("NATURAL");
  await page.getByLabel("لون الشعر الحالي").selectOption("7/3");
  await page.getByLabel("المستوى الكسري").selectOption("6.5");
  await page.getByLabel("الانعكاس من الكتالوج").selectOption("/55");

  const greySlider = page.getByLabel("نسبة الشيب من صفر إلى مئة بالمئة");
  await greySlider.press("Home");
  for (let step = 0; step < 41; step += 1) await greySlider.press("ArrowUp");

  await page.getByRole("button", { name: "عالية" }).click();
  await page.getByLabel("وزن اللون الكلي قبل الأكسجين بالغرام").fill("60");
  await chooseGreyBlendingStrategy(page);
  await chooseNoUnwantedReflectionForLegacyScenario(page);
  await page.getByRole("button", { name: "عرض النتيجة" }).click();

  const result = page.locator(".employee-result");
  await expect(result.getByText("الخلطة محجوبة — أكملي التشخيص", { exact: true })).toBeVisible();
  await expect(result.locator(".employee-oxidant-weight")).toHaveCount(0);
});


test("Salon Trial: hair history is required and a colored lift blocks formula, oxidant, and timer", async ({ page }) => {
  await page.goto("/tests/e2e/workflow-harness.html");
  await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await page.getByRole("button", { name: "النموذج الحالي" }).click();

  const greySlider = page.getByLabel("نسبة الشيب من صفر إلى مئة بالمئة");
  await expect(page.getByText("نسبة الشيب: غير محددة", { exact: true })).toBeVisible();
  await expect(page.getByText("حرّكي المؤشر لتأكيد النسبة، حتى لو كانت 0%.", { exact: true })).toBeVisible();
  await expect(greySlider).toHaveValue("0");
  await expect(page.getByLabel("تاريخ الشعر")).toHaveValue("");
  await page.getByLabel("لون الشعر الحالي").selectOption("7/3");
  await page.getByLabel("المستوى الكسري").selectOption("7.25");
  await page.getByLabel("الانعكاس من الكتالوج").selectOption("/3");
  await greySlider.press("ArrowUp");
  await greySlider.press("Home");
  await expect(page.getByText("نسبة الشيب: 0%", { exact: true })).toBeVisible();
  await expect(page.getByText("حرّكي المؤشر لتأكيد النسبة، حتى لو كانت 0%.", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "عادية" }).click();
  await page.getByLabel("وزن اللون الكلي قبل الأكسجين بالغرام").fill("60");
  await chooseGreyBlendingStrategy(page);
  await chooseNoUnwantedReflectionForLegacyScenario(page);
  await page.getByRole("button", { name: "عرض النتيجة" }).click();

  const result = page.locator(".employee-result");
  await expect(result.getByText("الخلطة محجوبة — أكملي التشخيص")).toBeVisible();
  await expect(result.getByText("اختيار تاريخ الشعر مطلوب قبل اشتقاق التركيبة.")).toBeVisible();

  await page.getByLabel("تاريخ الشعر").selectOption("PREVIOUSLY_COLORED");
  await chooseGreyBlendingStrategy(page);
  await chooseNoUnwantedReflectionForLegacyScenario(page);
  await page.getByRole("button", { name: "عرض النتيجة" }).click();
  await expect(result.getByText("يلزم تقييم التفتيح")).toBeVisible();
  await expect(result.getByText("الصبغة ما بتفتح لون موجود. بدها تقييم تفتيح قبل التركيبة.")).toBeVisible();
  await expect(result.locator(".employee-formula-list")).toHaveCount(0);
  await expect(result.locator(".employee-oxidant-weight")).toHaveCount(0);
  await expect(page.getByTestId("processing-timer")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "تم وضع الصبغة" })).toHaveCount(0);
});


test("Salon Trial: natural three-level lift selects 30 Vol and checks at 40 minutes", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-16T08:00:00.000Z") });
  await page.goto("/tests/e2e/workflow-harness.html");
  await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await page.getByRole("button", { name: "النموذج الحالي" }).click();
  await page.getByLabel("تاريخ الشعر").selectOption("NATURAL");
  await page.getByLabel("لون الشعر الحالي").selectOption("4/3");
  await page.getByLabel("المستوى الكسري").selectOption("7");
  await page.getByLabel("الانعكاس من الكتالوج").selectOption("/85");
  const greySlider = page.getByLabel("نسبة الشيب من صفر إلى مئة بالمئة");
  await greySlider.press("ArrowUp");
  await greySlider.press("Home");
  await page.getByRole("button", { name: "عادية" }).click();
  await page.getByLabel("وزن اللون الكلي قبل الأكسجين بالغرام").fill("60");
  await chooseGreyBlendingStrategy(page);
  await chooseNoUnwantedReflectionForLegacyScenario(page);
  await page.getByRole("button", { name: "عرض النتيجة" }).click();

  await expect(page.getByText("الأكسجين: 30 Vol، 60 غرام")).toBeVisible();
  await expect(page.getByText("وقت المعالجة: 40-45 دقيقة")).toBeVisible();
  await page.getByRole("button", { name: "تم وضع الصبغة" }).click();
  await expect(page.getByTestId("processing-time")).toHaveText("45:00");
  await page.clock.fastForward(39 * 60 * 1000);
  await expect(page.getByRole("alert").getByText(/Check Please/)).toHaveCount(0);
  await expect(page.getByTestId("processing-time")).toHaveText("06:00");
  await page.clock.fastForward(1 * 60 * 1000);
  await expect(page.getByRole("alert").getByText(/Check Please/)).toBeVisible();
  await expect(page.getByTestId("processing-time")).toHaveText("05:00");
  await page.clock.fastForward(8_000);
  await expect(page.getByRole("alert").getByText(/Check Please/)).toHaveCount(0);
  await expect(page.getByTestId("processing-time")).toHaveText("04:52");
  await page.clock.fastForward(5 * 60 * 1000 - 8_000);
  await expect(page.getByRole("alert").getByText("خلص الوقت - اشطفي")).toBeVisible();
  await expect(page.getByTestId("processing-time")).toHaveText("00:00");
});

test("Salon Trial: repigmentation assessment hides oxidant, processing time, and timer", async ({ page }) => {
  await page.goto("/tests/e2e/workflow-harness.html");
  await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await page.getByRole("button", { name: "النموذج الحالي" }).click();
  await page.getByLabel("تاريخ الشعر").selectOption("NATURAL");
  await page.getByLabel("لون الشعر الحالي").selectOption("9");
  await page.getByLabel("المستوى الكسري").selectOption("6");
  await page.getByLabel("الانعكاس من الكتالوج").selectOption("/85");
  const greySlider = page.getByLabel("نسبة الشيب من صفر إلى مئة بالمئة");
  await greySlider.press("ArrowUp");
  await greySlider.press("Home");
  await page.getByRole("button", { name: "عادية" }).click();
  await page.getByLabel("وزن اللون الكلي قبل الأكسجين بالغرام").fill("60");
  await chooseGreyBlendingStrategy(page);
  await chooseNoUnwantedReflectionForLegacyScenario(page);
  await page.getByRole("button", { name: "عرض النتيجة" }).click();

  await expect(page.locator(".employee-result").getByText("يلزم تقييم إعادة التصبغ")).toBeVisible();
  await expect(page.locator(".employee-oxidant-weight")).toHaveCount(0);
  await expect(page.locator(".employee-processing-time")).toHaveCount(0);
  await expect(page.getByTestId("processing-timer")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "تم وضع الصبغة" })).toHaveCount(0);
});


test("Salon Trial: roots and lengths have separate formulas, staggered timers, and area-specific checks", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-16T08:00:00.000Z") });
  await page.goto("/tests/e2e/workflow-harness.html");
  await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await page.getByRole("button", { name: "النموذج الحالي" }).click();
  await expect(page.getByLabel("وضع الشغل")).toHaveValue("SINGLE");
  await page.getByLabel("وضع الشغل").selectOption("ROOTS_LENGTHS");
  await expect(page.locator(".employee-target-field")).toContainText("اللون المطلوب للمنطقتين");
  await expect(page.locator(".employee-target-field")).toContainText("المستوى المطلوب للمنطقتين");
  await expect(page.locator(".employee-target-field")).toContainText("الانعكاس المطلوب للمنطقتين");
  await page.getByLabel("المستوى المطلوب للمنطقتين").selectOption("6.5");
  await page.getByLabel("الانعكاس المطلوب للمنطقتين").selectOption("/85");

  await page.getByLabel("تاريخ الشعر - الجذور").selectOption("NATURAL");
  await page.getByLabel("لون الشعر الحالي - الجذور").selectOption("5/3");
  const rg=page.getByLabel("نسبة الشيب - الجذور"); await rg.press("Home");
  for(let i=0;i<50;i++) await rg.press("ArrowUp");
  await page.getByLabel("هدف التعامل مع الشيب - الجذور").selectOption("GREY_BLENDING");
  await page.getByRole("button",{name:"المسامية - الجذور: عادية"}).click();
  await page.getByLabel("وزن صبغة الجذور (غ)").fill("30");

  await page.getByLabel("تاريخ الشعر - الأطوال").selectOption("PREVIOUSLY_COLORED");
  await page.getByLabel("لون الشعر الحالي - الأطوال").selectOption("7/3");
  await page.getByLabel("الانعكاس المزعج الموجود - الأطوال").selectOption("NONE");
  const lg=page.getByLabel("نسبة الشيب - الأطوال"); await lg.press("ArrowUp"); await lg.press("Home");
  await page.getByRole("button",{name:"المسامية - الأطوال: عادية"}).click();
  await page.getByLabel("وزن صبغة الأطوال (غ)").fill("60");
  await page.getByRole("button",{name:"عرض النتيجة"}).click();

  const roots=page.getByRole("region",{name:"خلطة الجذور"});
  const lengths=page.getByRole("region",{name:"خلطة الأطوال"});
  await expect(roots).toContainText("20 Vol، 30 غرام");
  await expect(roots).toContainText("35-40 دقيقة");
  await expect(roots.locator(".employee-formula-list")).toContainText("6/85");
  await expect(roots.locator(".employee-formula-list")).toContainText("7/85");
  await expect(lengths).toContainText("10 Vol، 60 غرام");
  await expect(lengths).toContainText("20 دقيقة");
  await expect(lengths.locator(".employee-formula-list")).toContainText("6/85");
  await expect(lengths.locator(".employee-formula-list")).toContainText("7/85");
  await expect(page.getByText("مجموع وزن الصبغة: 90 غرام")).toBeVisible();
  await expect(page.getByText("مجموع وزن الأكسجين: 90 غرام")).toBeVisible();
  await expect(page.getByText("كل خلطة تنخلط بوعاء لحالها.")).toBeVisible();
  const applicationPlan = page.getByRole("region", { name: "خطة التطبيق" });
  await expect(applicationPlan).toContainText("بلشي بالجذور، وبعد 20 دقيقة حطي الأطوال، حتى توصلوا لنقطة الفحص مع بعض.");
  const salonAudit = page.getByRole("region", { name: "سجل تجربة الصالون" });
  await expect(salonAudit).toContainText("بلشي بالجذور، وبعد 20 دقيقة حطي الأطوال، حتى توصلوا لنقطة الفحص مع بعض.");

  const rootsTimer = page.getByRole("region", { name: "مؤقت الجذور" });
  await expect(rootsTimer).toContainText("نقطة الفحص: 35 دقيقة · الحد الأقصى: 40 دقيقة.");
  const lengthsTimer = page.getByRole("region", { name: "مؤقت الأطوال" });
  await rootsTimer.getByRole("button", { name: "تم وضع الصبغة - الجذور" }).click();
  await expect(rootsTimer.getByTestId("processing-time")).toHaveText("40:00");
  await page.clock.fastForward(20*60*1000);
  await expect(rootsTimer.getByRole("alert").filter({hasText:"Check Please"})).toHaveCount(0);
  await expect(lengthsTimer.getByRole("alert").filter({hasText:"Check Please"})).toHaveCount(0);
  await lengthsTimer.getByRole("button", { name: "تم وضع الصبغة - الأطوال" }).click();
  await expect(lengthsTimer.getByTestId("processing-time")).toHaveText("20:00");
  await page.clock.fastForward(15*60*1000);
  await expect(rootsTimer.getByRole("alert").filter({hasText:"Check Please"}).filter({hasText:"الجذور"})).toBeVisible();
  await expect(lengthsTimer.getByRole("alert").filter({hasText:"Check Please"}).filter({hasText:"الأطوال"})).toBeVisible();
  await expect(rootsTimer.getByTestId("processing-time")).toHaveText("05:00");
  await page.clock.fastForward(8_000);
  await expect(rootsTimer.getByTestId("processing-time")).toHaveText("04:52");
  await page.clock.fastForward(5*60*1000);
  await expect(rootsTimer.getByRole("alert").getByText("خلص الوقت - اشطفي")).toBeVisible();
});



test("Salon Trial: switching a single diagnosis to two zones clears the old diagnosis and resets lengths to editable defaults", async ({ page }) => {
  await page.goto("/tests/e2e/workflow-harness.html");
  await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await page.getByRole("button", { name: "النموذج الحالي" }).click();
  await page.getByLabel("تاريخ الشعر").selectOption("PREVIOUSLY_COLORED");
  await page.getByLabel("تقييم سلامة الشعر").selectOption("CLEARLY_DAMAGED");
  await page.getByLabel("لون الشعر الحالي").selectOption("7/3");
  await page.getByLabel("الانعكاس المزعج الموجود").selectOption("ORANGE");
  await page.getByLabel("قديش واضح؟").selectOption("MEDIUM");
  await page.getByLabel("وضع الشغل").selectOption("ROOTS_LENGTHS");

  const roots = page.getByRole("group", { name: "مدخلات الجذور" });
  const lengths = page.getByRole("group", { name: "مدخلات الأطوال" });
  await expect(roots.getByLabel("تاريخ الشعر - الجذور")).toHaveValue("PREVIOUSLY_COLORED");
  await expect(roots.getByLabel("لون الشعر الحالي - الجذور")).toHaveValue("7/3");
  await expect(roots.getByLabel("تقييم سلامة الشعر - الجذور")).toHaveValue("CLEARLY_DAMAGED");
  await expect(roots.getByLabel("الانعكاس المزعج الموجود - الجذور")).toHaveValue("");
  await expect(roots.getByLabel("قديش واضح؟ - الجذور")).toHaveCount(0);
  await expect(lengths.getByLabel("تاريخ الشعر - الأطوال")).toHaveValue("");
  await expect(lengths.getByLabel("لون الشعر الحالي - الأطوال")).toHaveValue("");
  await expect(lengths.getByLabel("تقييم سلامة الشعر - الأطوال")).toHaveValue("HEALTHY");
  await expect(lengths.getByLabel("الانعكاس المزعج الموجود - الأطوال")).toHaveValue("");
});

test("Salon Trial: damaged stubborn-grey roots start 20 minutes before healthy lengths with area-scoped timers", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-18T08:00:00.000Z") });
  await page.goto("/tests/e2e/workflow-harness.html");
  await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await page.getByRole("button", { name: "النموذج الحالي" }).click();
  await page.getByLabel("وضع الشغل").selectOption("ROOTS_LENGTHS");
  await page.getByLabel("المستوى المطلوب للمنطقتين").selectOption("6.5");
  await page.getByLabel("الانعكاس المطلوب للمنطقتين").selectOption("/85");

  const roots = page.getByRole("group", { name: "مدخلات الجذور" });
  const lengths = page.getByRole("group", { name: "مدخلات الأطوال" });
  await expect(roots.getByLabel("تقييم سلامة الشعر - الجذور")).toHaveValue("HEALTHY");
  await expect(lengths.getByLabel("تقييم سلامة الشعر - الأطوال")).toHaveValue("HEALTHY");
  await roots.getByLabel("تاريخ الشعر - الجذور").selectOption("NATURAL");
  await roots.getByLabel("لون الشعر الحالي - الجذور").selectOption("7/3");
  const rootsGrey = roots.getByLabel("نسبة الشيب - الجذور");
  await rootsGrey.press("Home");
  for (let i = 0; i < 50; i += 1) await rootsGrey.press("ArrowUp");
  await roots.getByLabel("الشيب عنيد - الجذور").check();
  await roots.getByLabel("تقييم سلامة الشعر - الجذور").selectOption("CLEARLY_DAMAGED");
  await roots.getByRole("button", { name: "المسامية - الجذور: عادية" }).click();
  await roots.getByLabel("وزن صبغة الجذور (غ)").fill("30");

  await lengths.getByLabel("تاريخ الشعر - الأطوال").selectOption("PREVIOUSLY_COLORED");
  await lengths.getByLabel("لون الشعر الحالي - الأطوال").selectOption("7/3");
  const lengthsGrey = lengths.getByLabel("نسبة الشيب - الأطوال");
  await lengthsGrey.press("ArrowUp"); await lengthsGrey.press("Home");
  await lengths.getByLabel("تقييم سلامة الشعر - الأطوال").selectOption("HEALTHY");
  await lengths.getByRole("button", { name: "المسامية - الأطوال: عادية" }).click();
  await lengths.getByLabel("وزن صبغة الأطوال (غ)").fill("60");
  await chooseGreyBlendingStrategy(page);
  await chooseNoUnwantedReflectionForLegacyScenario(page);
  await page.getByRole("button", { name: "عرض النتيجة" }).click();

  const rootsResult = page.getByRole("region", { name: "خلطة الجذور" });
  const lengthsResult = page.getByRole("region", { name: "خلطة الأطوال" });
  await expect(rootsResult.locator(".employee-formula-list li")).toHaveCount(4);
  await expect(rootsResult.locator(".employee-formula-list")).toContainText("6/85");
  await expect(rootsResult.locator(".employee-formula-list")).toContainText("6");
  await expect(rootsResult.locator(".employee-formula-list")).toContainText("7/85");
  await expect(rootsResult.locator(".employee-formula-list")).toContainText("7");
  await expect(rootsResult.locator(".employee-formula-list li strong")).toHaveText(["11.25 غ", "3.75 غ", "11.25 غ", "3.75 غ"]);
  await expect(rootsResult).toContainText("20 Vol، 30 غرام");
  await expect(rootsResult).toContainText("35-40 دقيقة");
  await expect(rootsResult).toContainText("افحصي عند 35 دقيقة");
  await expect(rootsResult).toContainText("إذا الشيب ما تغطى والشعر متحمل كمّلي للحد الأعلى");
  await expect(rootsResult).toContainText("الشعر تالف بوضوح");

  await expect(lengthsResult.locator(".employee-formula-list li")).toHaveCount(2);
  await expect(lengthsResult.locator(".employee-formula-list li strong")).toHaveText(["30 غ", "30 غ"]);
  await expect(lengthsResult).toContainText("10 Vol، 60 غرام");
  await expect(lengthsResult).toContainText("20 دقيقة");
  await expect(lengthsResult).toContainText("افحصي عند 15 دقيقة");
  const plan = page.getByRole("region", { name: "خطة التطبيق" });
  await expect(plan).toContainText("بلشي بالجذور، وبعد 20 دقيقة حطي الأطوال، حتى توصلوا لنقطة الفحص مع بعض.");

  const rootsTimer = page.getByRole("region", { name: "مؤقت الجذور" });
  const lengthsTimer = page.getByRole("region", { name: "مؤقت الأطوال" });
  await rootsTimer.getByRole("button", { name: "تم وضع الصبغة - الجذور" }).click();
  await expect(rootsTimer.getByTestId("processing-time")).toHaveText("40:00");
  await page.clock.fastForward(20 * 60 * 1000);
  await expect(rootsTimer.getByRole("alert").filter({hasText:"Check Please"})).toHaveCount(0);
  await expect(lengthsTimer.getByRole("alert").filter({hasText:"Check Please"})).toHaveCount(0);
  await lengthsTimer.getByRole("button", { name: "تم وضع الصبغة - الأطوال" }).click();
  await expect(lengthsTimer.getByTestId("processing-time")).toHaveText("20:00");
  await page.clock.fastForward(15 * 60 * 1000);
  await expect(rootsTimer.getByRole("alert").filter({ hasText: "Check Please" }).filter({ hasText: "الجذور" })).toBeVisible();
  await expect(lengthsTimer.getByRole("alert").filter({ hasText: "Check Please" }).filter({ hasText: "الأطوال" })).toBeVisible();
  await expect(rootsTimer.getByTestId("processing-time")).toHaveText("05:00");
  await page.clock.fastForward(8_000);
  await expect(rootsTimer.getByTestId("processing-time")).toHaveText("04:52");
  await page.clock.fastForward(5 * 60 * 1000);
  await expect(rootsTimer.getByRole("alert").getByText("خلص الوقت - اشطفي")).toBeVisible();
});

test("Salon Trial: a blocked lengths region hides every split execution detail", async ({ page }) => {
  await page.goto("/tests/e2e/workflow-harness.html");
  await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await page.getByRole("button", { name: "النموذج الحالي" }).click();
  await page.getByLabel("وضع الشغل").selectOption("ROOTS_LENGTHS");
  await page.getByLabel("المستوى المطلوب للمنطقتين").selectOption("6.5");
  await page.getByLabel("الانعكاس المطلوب للمنطقتين").selectOption("/85");

  await page.getByLabel("تاريخ الشعر - الجذور").selectOption("NATURAL");
  await page.getByLabel("لون الشعر الحالي - الجذور").selectOption("5/3");
  const rootsGrey = page.getByLabel("نسبة الشيب - الجذور");
  await rootsGrey.press("ArrowUp"); await rootsGrey.press("Home");
  for (let i = 0; i < 30; i++) await rootsGrey.press("ArrowUp");
  await page.getByRole("button", { name: "المسامية - الجذور: عادية" }).click();
  await page.getByLabel("وزن صبغة الجذور (غ)").fill("30");

  await page.getByLabel("تاريخ الشعر - الأطوال").selectOption("PREVIOUSLY_COLORED");
  await page.getByLabel("لون الشعر الحالي - الأطوال").selectOption("6/3");
  const lengthsGrey = page.getByLabel("نسبة الشيب - الأطوال");
  await lengthsGrey.press("ArrowUp"); await lengthsGrey.press("Home");
  await page.getByRole("button", { name: "المسامية - الأطوال: عادية" }).click();
  await page.getByLabel("وزن صبغة الأطوال (غ)").fill("60");
  await chooseGreyBlendingStrategy(page);
  await chooseNoUnwantedReflectionForLegacyScenario(page);
  await page.getByRole("button", { name: "عرض النتيجة" }).click();

  const outcome = page.getByRole("region", { name: "نتيجة المنطقتين" });
  const blocked = outcome.locator(".employee-zones-blocked");
  await expect(blocked).toContainText("المشكلة بالأطوال: يلزم تقييم التفتيح");
  await expect(blocked).toContainText("الصبغة ما بتفتح لون موجود");
  await expect(outcome.locator(".employee-zone-result-card")).toHaveCount(0);
  await expect(outcome.locator(".employee-result")).toHaveCount(0);
  await expect(outcome.locator(".employee-oxidant-weight")).toHaveCount(0);
  await expect(outcome.locator(".employee-processing-time")).toHaveCount(0);
  await expect(outcome.locator(".employee-zone-totals")).toHaveCount(0);
  await expect(outcome.locator(".employee-zone-application-plan")).toHaveCount(0);
  await expect(outcome.locator(".employee-zone-timers")).toHaveCount(0);
  await expect(outcome.getByText(/Vol/)).toHaveCount(0);
  await expect(outcome.getByRole("button", { name: /تم وضع الصبغة/ })).toHaveCount(0);
});

test("Salon Trial: a blocked roots region hides the valid lengths result and all execution controls", async ({ page }) => {
  await page.goto("/tests/e2e/workflow-harness.html");
  await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await page.getByRole("button", { name: "النموذج الحالي" }).click();
  await page.getByLabel("وضع الشغل").selectOption("ROOTS_LENGTHS");
  await page.getByLabel("المستوى المطلوب للمنطقتين").selectOption("6");
  await page.getByLabel("الانعكاس المطلوب للمنطقتين").selectOption("/85");

  await page.getByLabel("تاريخ الشعر - الجذور").selectOption("PREVIOUSLY_COLORED");
  await page.getByLabel("لون الشعر الحالي - الجذور").selectOption("9/3");
  const rootsGrey = page.getByLabel("نسبة الشيب - الجذور");
  await rootsGrey.press("ArrowUp"); await rootsGrey.press("Home");
  await page.getByRole("button", { name: "المسامية - الجذور: عادية" }).click();
  await page.getByLabel("وزن صبغة الجذور (غ)").fill("30");

  await page.getByLabel("تاريخ الشعر - الأطوال").selectOption("NATURAL");
  await page.getByLabel("لون الشعر الحالي - الأطوال").selectOption("7/3");
  const lengthsGrey = page.getByLabel("نسبة الشيب - الأطوال");
  await lengthsGrey.press("ArrowUp"); await lengthsGrey.press("Home");
  await page.getByRole("button", { name: "المسامية - الأطوال: عادية" }).click();
  await page.getByLabel("وزن صبغة الأطوال (غ)").fill("60");
  await chooseGreyBlendingStrategy(page);
  await chooseNoUnwantedReflectionForLegacyScenario(page);
  await page.getByRole("button", { name: "عرض النتيجة" }).click();

  const outcome = page.getByRole("region", { name: "نتيجة المنطقتين" });
  const blocked = outcome.locator(".employee-zones-blocked");
  await expect(blocked).toContainText("المشكلة بالجذور: يلزم تقييم إعادة التصبغ");
  await expect(outcome.locator(".employee-zone-result-card")).toHaveCount(0);
  await expect(outcome.locator(".employee-result")).toHaveCount(0);
  await expect(outcome.locator(".employee-oxidant-weight")).toHaveCount(0);
  await expect(outcome.locator(".employee-processing-time")).toHaveCount(0);
  await expect(outcome.locator(".employee-zone-totals")).toHaveCount(0);
  await expect(outcome.locator(".employee-zone-application-plan")).toHaveCount(0);
  await expect(outcome.locator(".employee-zone-timers")).toHaveCount(0);
  await expect(outcome.getByText(/Vol/)).toHaveCount(0);
  await expect(outcome.getByRole("button", { name: /تم وضع الصبغة/ })).toHaveCount(0);
});


test("Salon Trial: stubborn-grey roots and ordinary lengths reach their shared checkpoint together", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-18T08:00:00.000Z") });
  await page.goto("/tests/e2e/workflow-harness.html");
  await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await page.getByRole("button", { name: "النموذج الحالي" }).click();
  await page.getByLabel("وضع الشغل").selectOption("ROOTS_LENGTHS");
  await page.getByLabel("المستوى المطلوب للمنطقتين").selectOption("6.5");
  await page.getByLabel("الانعكاس المطلوب للمنطقتين").selectOption("/85");

  await page.getByLabel("تاريخ الشعر - الجذور").selectOption("NATURAL");
  await page.getByLabel("لون الشعر الحالي - الجذور").selectOption("5/3");
  const rootsGrey = page.getByLabel("نسبة الشيب - الجذور");
  await rootsGrey.press("Home");
  for (let i = 0; i < 50; i += 1) await rootsGrey.press("ArrowUp");
  await page.getByLabel("الشيب عنيد - الجذور").check();
  await page.getByRole("button", { name: "المسامية - الجذور: عادية" }).click();
  await page.getByLabel("وزن صبغة الجذور (غ)").fill("30");

  await page.getByLabel("تاريخ الشعر - الأطوال").selectOption("PREVIOUSLY_COLORED");
  await page.getByLabel("لون الشعر الحالي - الأطوال").selectOption("7/3");
  const lengthsGrey = page.getByLabel("نسبة الشيب - الأطوال");
  await lengthsGrey.press("ArrowUp");
  await lengthsGrey.press("Home");
  await page.getByLabel("الشيب عنيد - الأطوال").uncheck();
  await page.getByRole("button", { name: "المسامية - الأطوال: عادية" }).click();
  await page.getByLabel("وزن صبغة الأطوال (غ)").fill("60");
  await chooseGreyBlendingStrategy(page);
  await chooseNoUnwantedReflectionForLegacyScenario(page);
  await page.getByRole("button", { name: "عرض النتيجة" }).click();

  const roots = page.getByRole("region", { name: "خلطة الجذور" });
  const lengths = page.getByRole("region", { name: "خلطة الأطوال" });
  await expect(roots).toContainText("20 Vol، 30 غرام");
  await expect(roots).toContainText("35-40 دقيقة");
  await expect(roots).toContainText("افحصي عند 35 دقيقة");
  await expect(roots.locator(".employee-formula-list")).toContainText("6");
  await expect(roots.locator(".employee-formula-list")).toContainText("7");
  await expect(roots.locator(".employee-formula-list")).not.toContainText("/00");
  await expect(lengths).toContainText("10 Vol، 60 غرام");
  await expect(lengths).toContainText("20 دقيقة");
  await expect(lengths).toContainText("افحصي عند 15 دقيقة");
  const plan = page.getByRole("region", { name: "خطة التطبيق" });
  await expect(plan).toContainText("بلشي بالجذور، وبعد 20 دقيقة حطي الأطوال، حتى توصلوا لنقطة الفحص مع بعض.");

  const rootsTimer = page.getByRole("region", { name: "مؤقت الجذور" });
  const lengthsTimer = page.getByRole("region", { name: "مؤقت الأطوال" });
  await rootsTimer.getByRole("button", { name: "تم وضع الصبغة - الجذور" }).click();
  await expect(rootsTimer.getByTestId("processing-time")).toHaveText("40:00");
  await page.clock.fastForward(20 * 60 * 1000);
  await expect(rootsTimer.getByRole("alert").filter({ hasText: "Check Please" })).toHaveCount(0);
  await expect(lengthsTimer.getByRole("alert").filter({ hasText: "Check Please" })).toHaveCount(0);

  await lengthsTimer.getByRole("button", { name: "تم وضع الصبغة - الأطوال" }).click();
  await expect(lengthsTimer.getByTestId("processing-time")).toHaveText("20:00");
  await page.clock.fastForward(15 * 60 * 1000);
  await expect(rootsTimer.getByRole("alert").filter({ hasText: "Check Please" }).filter({ hasText: "الجذور" })).toBeVisible();
  await expect(lengthsTimer.getByRole("alert").filter({ hasText: "Check Please" }).filter({ hasText: "الأطوال" })).toBeVisible();
});

test("Salon Trial: previously lightened darkening over two levels shows repigmentation assessment only", async ({ page }) => {
  await page.goto("/tests/e2e/workflow-harness.html");
  await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await page.getByRole("button", { name: "النموذج الحالي" }).click();
  await page.getByLabel("تاريخ الشعر").selectOption("PREVIOUSLY_LIGHTENED");
  await page.getByLabel("لون الشعر الحالي").selectOption("9/3");
  await page.getByLabel("المستوى الكسري").selectOption("6.5");
  await page.getByLabel("الانعكاس من الكتالوج").selectOption("/85");
  const grey = page.getByLabel("نسبة الشيب من صفر إلى مئة بالمئة"); await grey.press("ArrowUp"); await grey.press("ArrowUp"); await grey.press("Home");
  await page.getByRole("button", { name: "عادية" }).click();
  await page.getByLabel("وزن اللون الكلي قبل الأكسجين بالغرام").fill("60");
  await chooseGreyBlendingStrategy(page);
  await chooseNoUnwantedReflectionForLegacyScenario(page);
  await page.getByRole("button", { name: "عرض النتيجة" }).click();
  const result = page.locator(".employee-result");
  await expect(result).toContainText("النزول أكثر من درجتين على شعر مفتّح بده تقييم إعادة تصبغ قبل أي خلطة.");
  for (const selector of [".employee-formula-list", ".employee-oxidant-weight", ".employee-processing-time", ".employee-timer-panel", ".employee-zone-totals", ".employee-zone-application-plan"]) await expect(page.locator(selector)).toHaveCount(0);
});
test("Salon Trial: a repigmentation assessment in one zone suppresses the complete mixed-zone plan", async ({ page }) => {
  await page.goto("/tests/e2e/workflow-harness.html"); await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await page.getByRole("button", { name: "النموذج الحالي" }).click();
  await page.getByLabel("وضع الشغل").selectOption("ROOTS_LENGTHS");
  await page.getByLabel("المستوى المطلوب للمنطقتين").selectOption("6.5");
  await page.getByLabel("الانعكاس المطلوب للمنطقتين").selectOption("/85");
  const roots = page.getByRole("group", { name: "مدخلات الجذور" }); const lengths = page.getByRole("group", { name: "مدخلات الأطوال" });
  await roots.getByLabel("تاريخ الشعر - الجذور").selectOption("NATURAL");
  await roots.getByLabel("لون الشعر الحالي - الجذور").selectOption("7/3");
  const rootsGrey = roots.getByLabel("نسبة الشيب - الجذور"); await rootsGrey.press("Home");
  for (let i = 0; i < 50; i += 1) await rootsGrey.press("ArrowUp");
  await roots.getByLabel("الشيب عنيد - الجذور").check();
  await roots.getByRole("button", { name: "المسامية - الجذور: عادية" }).click();
  await roots.getByLabel("وزن صبغة الجذور (غ)").fill("30");
  await lengths.getByLabel("تاريخ الشعر - الأطوال").selectOption("PREVIOUSLY_LIGHTENED");
  await lengths.getByLabel("لون الشعر الحالي - الأطوال").selectOption("9/3");
  const lengthsGrey = lengths.getByLabel("نسبة الشيب - الأطوال"); await lengthsGrey.press("ArrowUp"); await lengthsGrey.press("Home");
  await lengths.getByRole("button", { name: "المسامية - الأطوال: عادية" }).click();
  await lengths.getByLabel("وزن صبغة الأطوال (غ)").fill("60");
  await chooseGreyBlendingStrategy(page);
  await chooseNoUnwantedReflectionForLegacyScenario(page);
  await page.getByRole("button", { name: "عرض النتيجة" }).click();
  const zoneOutcome = page.locator(".employee-zones-outcome");
  await expect(zoneOutcome).toContainText("النزول أكثر من درجتين على شعر مفتّح بده تقييم إعادة تصبغ قبل أي خلطة.");
  for (const selector of [".employee-formula-list", ".employee-oxidant-weight", ".employee-processing-time", ".employee-timer-panel", ".employee-zone-totals", ".employee-zone-application-plan"]) await expect(page.locator(selector)).toHaveCount(0);
});
test("Salon Trial: level 12 Ultra Blonde 12/17 checks at 45 minutes with extension note and safety warning", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-18T08:00:00.000Z") });
  await page.goto("/tests/e2e/workflow-harness.html");
  await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await page.getByRole("button", { name: "النموذج الحالي" }).click();

  await page.getByLabel("تاريخ الشعر").selectOption("NATURAL");
  await page.getByLabel("لون الشعر الحالي").selectOption("7/3");
  await page.getByLabel("المستوى الكسري").selectOption("12");
  await page.getByLabel("الانعكاس من الكتالوج").selectOption("/17");
  const grey = page.getByLabel("نسبة الشيب من صفر إلى مئة بالمئة");
  await grey.press("ArrowUp");
  await grey.press("ArrowUp"); await grey.press("Home");
  await page.getByRole("button", { name: "عادية" }).click();
  await page.getByLabel("وزن اللون الكلي قبل الأكسجين بالغرام").fill("60");
  await chooseGreyBlendingStrategy(page);
  await chooseNoUnwantedReflectionForLegacyScenario(page);
  await page.getByRole("button", { name: "عرض النتيجة" }).click();

  const result = page.locator(".employee-result");
  await expect(result.getByText("مطابقة مباشرة")).toBeVisible();
  await expect(result.locator(".employee-formula-list li")).toHaveCount(1);
  await expect(result.locator(".employee-formula-list")).toContainText("1/1 · 12/17");
  await expect(result.locator(".employee-formula-list li strong")).toHaveText("60 غ");
  await expect(result.locator(".employee-result-explanations")).not.toContainText(/OFFICIAL_ELGON_CATALOG|INTERNAL_ENGINEERING_DECISION|ADOPTED_INTERNAL_RULE|CROSS_BRAND_CONSENSUS/);
  await expect(page.locator(".employee-oxidant-weight")).toContainText("40 Vol، 120 غرام (نسبة 1:2)");
  const processing = page.locator(".employee-processing-time");
  await expect(processing).toContainText("45-60 دقيقة");
  await expect(processing).toContainText("افحصي عند 45 دقيقة");
  await expect(page.locator(".employee-timer-panel")).toContainText("المؤقت يبدأ من 60:00؛ افحصي عند 45 دقيقة، والحد الأقصى 60 دقيقة وفق تحمّل الشعر وفروة الرأس.");
  await expect(processing).toContainText("إذا التفتيح ما وصل والشعر وفروة الراس متحملين كمّلي ل60");
  await expect(page.locator(".employee-condition-warning")).toContainText("إذا صار حرقان شديد اشطفي فوراً.");

  const timer = page.getByTestId("processing-timer");
  await timer.getByRole("button", { name: "تم وضع الصبغة" }).click();
  await expect(timer.getByTestId("processing-time")).toHaveText("60:00");
  await page.clock.fastForward(45 * 60 * 1000);
  await expect(timer.getByRole("alert").filter({ hasText: "Check Please" })
    .filter({ hasText: "المنطقة" })).toBeVisible();
  await expect(timer.getByTestId("processing-time")).toHaveText("15:00");
  await page.clock.fastForward(8_000);
  await expect(timer.getByTestId("processing-time")).toHaveText("14:52");
  await page.clock.fastForward(15 * 60 * 1000);
  await expect(timer.getByRole("alert").getByText("خلص الوقت - اشطفي")).toBeVisible();
});


test("Salon Trial: Level 12 blocks dry or slightly damaged hair without execution details", async ({ page }) => {
  await page.goto("/tests/e2e/workflow-harness.html"); await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await page.getByRole("button", { name: "النموذج الحالي" }).click();
  await page.getByLabel("تاريخ الشعر").selectOption("NATURAL");
  await page.getByLabel("لون الشعر الحالي").selectOption("7/3");
  await page.getByLabel("المستوى الكسري").selectOption("12");
  await page.getByLabel("الانعكاس من الكتالوج").selectOption("/17");
  await page.getByLabel("تقييم سلامة الشعر").selectOption("DRY_OR_SLIGHTLY_DAMAGED");
  await page.getByLabel("نسبة الشيب من صفر إلى مئة بالمئة").press("ArrowUp"); await page.getByLabel("نسبة الشيب من صفر إلى مئة بالمئة").press("ArrowUp"); await page.getByLabel("نسبة الشيب من صفر إلى مئة بالمئة").press("ArrowUp"); await page.getByLabel("نسبة الشيب من صفر إلى مئة بالمئة").press("ArrowUp"); await page.getByLabel("نسبة الشيب من صفر إلى مئة بالمئة").press("ArrowUp"); await page.getByLabel("نسبة الشيب من صفر إلى مئة بالمئة").press("ArrowUp"); await page.getByLabel("نسبة الشيب من صفر إلى مئة بالمئة").press("Home");
  await page.getByRole("button", { name: "عادية" }).click();
  await page.getByLabel("وزن اللون الكلي قبل الأكسجين بالغرام").fill("60");
  await chooseGreyBlendingStrategy(page);
  await chooseNoUnwantedReflectionForLegacyScenario(page);
  await page.getByRole("button", { name: "عرض النتيجة" }).click();
  const result = page.locator(".employee-result");
  await expect(result).toContainText("شعر جاف أو متضرر شوي ما بنفع لمستوى 12. وقفي وراجعي المسؤولة.");
  for (const selector of [".employee-formula-list", ".employee-oxidant-weight", ".employee-processing-time", ".employee-timer-panel"]) await expect(page.locator(selector)).toHaveCount(0);
});
test("Salon Trial: toner defaults to 1:1, caps at 20 minutes and checks at NORMAL 10 minutes", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-18T08:00:00.000Z") });
  await page.goto("/tests/e2e/workflow-harness.html");
  await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await page.getByRole("button", { name: "النموذج الحالي" }).click();
  await page.getByLabel("نوع الخدمة؟").selectOption("TONER");
  await page.getByLabel("تاريخ الشعر").selectOption("PREVIOUSLY_LIGHTENED");
  await page.getByLabel("لون الشعر الحالي").selectOption("10/38");
  await page.getByLabel("كود التونر الهدف").selectOption("/18");
  const grey = page.getByLabel("نسبة الشيب من صفر إلى مئة بالمئة");
  await grey.press("ArrowUp");
  await grey.press("ArrowUp"); await grey.press("Home");
  await page.getByRole("button", { name: "عادية" }).click();
  await expect(page.getByLabel("شعر طويل وبدنا نخفف التونر 1:2؟")).not.toBeChecked();
  await page.getByLabel("وزن التونر الكلي قبل الأكسجين بالغرام").fill("60");
  const tonerOptions = await page.getByLabel("كود التونر الهدف").locator("option").evaluateAll((options) =>
    options.map((option) => ({ value: (option.getAttribute("value") ?? ""), label: option.textContent?.trim() ?? "" })),
  );
  expect(tonerOptions).toEqual([
    { value: "", label: "اختاري كود التونر" },
    { value: "/105", label: "10/105" },
    { value: "/107", label: "10/107" },
    { value: "/011", label: "10/011" },
    { value: "/112", label: "10/112" },
    { value: "/18", label: "10/18" },
    { value: "/71", label: "10/71" },
  ]);
  await chooseGreyBlendingStrategy(page);
  await chooseNoUnwantedReflectionForLegacyScenario(page);
  await page.getByRole("button", { name: "عرض النتيجة" }).click();
  const result = page.locator(".employee-result");
  await expect(result.getByText("مطابقة مباشرة")).toBeVisible();
  await expect(result.locator(".employee-formula-list li")).toHaveCount(1);
  await expect(result.locator(".employee-formula-list")).toContainText("10/18");
  await expect(result.locator(".employee-formula-list li strong")).toHaveText("60 غ");
  await expect(page.locator(".employee-oxidant-weight")).toContainText("10 Vol، 60 غرام");
  const processing = page.locator(".employee-processing-time");
  await expect(processing).toContainText("20 دقيقة");
  await expect(processing).not.toContainText("10-20 دقيقة");
  await expect(processing).toContainText("افحصي عند 10 دقيقة");
  await expect(result.locator(".employee-result-explanations")).not.toContainText(/OFFICIAL_ELGON_CATALOG|INTERNAL_ENGINEERING_DECISION|ADOPTED_INTERNAL_RULE|CROSS_BRAND_CONSENSUS/);
  await expect(result.locator(".employee-result-explanations")).toContainText("بروتوكول Nude: ترسيب فقط على شعر مفتّح سابقاً");
  const timerRegion = page.locator(".employee-timer-panel");
  await expect(timerRegion).toContainText("نقطة الفحص: 10 دقيقة · الحد الأقصى: 20 دقيقة.");
  const timer = timerRegion.getByTestId("processing-timer");
  await timer.getByRole("button", { name: "انحط التونر" }).click();
  await expect(timer.getByTestId("processing-time")).toHaveText("20:00");
  await page.clock.fastForward(10 * 60 * 1000);
  await expect(timerRegion.getByRole("alert").filter({ hasText: "Check Please" })).toBeVisible();
  await expect(timer.getByTestId("processing-time")).toHaveText("10:00");
  await page.clock.fastForward(8_000);
  await expect(timer.getByTestId("processing-time")).toHaveText("09:52");
  await page.clock.fastForward(10 * 60 * 1000);
  await expect(timerRegion.getByRole("alert").getByText("خلص الوقت - اشطفي")).toBeVisible();
});

test("Salon Trial: explicit long-hair toner option changes oxidant weight to 1:2", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-18T08:00:00.000Z") });
  await page.goto("/tests/e2e/workflow-harness.html");
  await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await page.getByRole("button", { name: "النموذج الحالي" }).click();
  await page.getByLabel("نوع الخدمة؟").selectOption("TONER");
  await page.getByLabel("تاريخ الشعر").selectOption("PREVIOUSLY_LIGHTENED");
  await page.getByLabel("لون الشعر الحالي").selectOption("10/38");
  await page.getByLabel("كود التونر الهدف").selectOption("/18");
  const grey = page.getByLabel("نسبة الشيب من صفر إلى مئة بالمئة");
  await grey.press("ArrowUp");
  await grey.press("ArrowUp"); await grey.press("Home");
  await page.getByRole("button", { name: "عادية" }).click();
  await page.getByLabel("شعر طويل وبدنا نخفف التونر 1:2؟").check();
  await page.getByLabel("وزن التونر الكلي قبل الأكسجين بالغرام").fill("60");
  await chooseGreyBlendingStrategy(page);
  await chooseNoUnwantedReflectionForLegacyScenario(page);
  await page.getByRole("button", { name: "عرض النتيجة" }).click();
  await expect(page.locator(".employee-oxidant-weight")).toContainText("10 Vol، 120 غرام (نسبة 1:2)");
  await expect(page.locator(".employee-input-view .employee-processing-time").filter({ hasText: "وقت المعالجة:" })).toContainText("20 دقيقة");
  const timerRegion = page.locator(".employee-timer-panel");
  await expect(timerRegion).toContainText("نقطة الفحص: 10 دقيقة · الحد الأقصى: 20 دقيقة.");
  await expect(timerRegion).toContainText("المؤقت يبدأ من الحد الأقصى، وبيظهر تنبيه الفحص عند النقطة المحددة حسب المسامية وحالة الشعر.");
  const timer = timerRegion.getByTestId("processing-timer");
  await timer.getByRole("button", { name: "انحط التونر" }).click();
  await expect(timer.getByTestId("processing-time")).toHaveText("20:00");
  await page.clock.fastForward(10 * 60 * 1000);
  await expect(timer.getByRole("alert").filter({ hasText: "Check Please" })).toBeVisible();
  await expect(timer.getByTestId("processing-time")).toHaveText("10:00");
  await page.clock.fastForward(8_000);
  await expect(timer.getByTestId("processing-time")).toHaveText("09:52");
  await page.clock.fastForward(10 * 60 * 1000);
  await expect(timer.getByRole("alert").getByText("خلص الوقت - اشطفي")).toBeVisible();
});


test("Salon Trial: Chroma service exposes only 901/977 and checks its 10-minute checkpoint", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-18T08:00:00.000Z") });
  await page.goto("/tests/e2e/workflow-harness.html");
  await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await page.getByRole("button", { name: "النموذج الحالي" }).click();

  await page.getByLabel("نوع الخدمة؟").selectOption("CHROMA");
  await expect(page.getByLabel("كود الكروما الهدف")).toBeVisible();
  await expect(page.getByLabel("شعر طويل وبدنا نخفف التونر 1:2؟")).toHaveCount(0);
  await page.getByLabel("تاريخ الشعر").selectOption("PREVIOUSLY_LIGHTENED");
  await page.getByLabel("لون الشعر الحالي").selectOption("10/38");
  const target = page.getByLabel("كود الكروما الهدف");
  const targetOptions = await target.locator("option").evaluateAll((options) =>
    options.map((option) => ({ value: option.getAttribute("value") ?? "", label: option.textContent?.trim() ?? "" })),
  );
  expect(targetOptions).toEqual([
    { value: "", label: "اختاري كود الكروما" },
    { value: "901", label: "901" },
    { value: "977", label: "977" },
  ]);
  await target.selectOption("901");
  const grey = page.getByLabel("نسبة الشيب من صفر إلى مئة بالمئة");
  await grey.press("End");
  await grey.press("ArrowUp"); await grey.press("Home");
  await page.getByRole("button", { name: "عادية" }).click();
  await page.getByLabel("وزن الكروما الكلي قبل الأكسجين بالغرام").fill("60");
  await chooseGreyBlendingStrategy(page);
  await chooseNoUnwantedReflectionForLegacyScenario(page);
  await page.getByRole("button", { name: "عرض النتيجة" }).click();

  const result = page.locator(".employee-result");
  await expect(result).toContainText("مطابقة مباشرة");
  await expect(result.locator(".employee-formula-list li")).toHaveCount(1);
  await expect(result.locator(".employee-formula-list")).toContainText("901");
  await expect(result.locator(".employee-formula-list li strong")).toHaveText("60 غ");
  await expect(page.locator(".employee-oxidant-weight")).toContainText("10 Vol، 60 غرام");
  await expect(page.locator(".employee-processing-time").filter({ hasText: "5-20 دقيقة" })).toContainText("5-20 دقيقة");
  await expect(page.locator(".employee-processing-time").filter({ hasText: "5-20 دقيقة" })).toContainText("افحصي عند 10 دقيقة");
  await expect(result.locator(".employee-result-explanations")).not.toContainText(/OFFICIAL_ELGON_CATALOG|INTERNAL_ENGINEERING_DECISION|ADOPTED_INTERNAL_RULE|CROSS_BRAND_CONSENSUS/);
  await expect(result.locator(".employee-result-explanations")).toContainText("بروتوكول Chroma: على شعر مفتّح سابقاً");
  await expect(page.getByText("الكروما لحالها، ما بتنخلط مع درجة ثانية.")).toBeVisible();

  const timerRegion = page.locator(".employee-timer-panel");
  await expect(timerRegion).toContainText("نقطة الفحص: 10 دقيقة · الحد الأقصى: 20 دقيقة.");
  const timer = timerRegion.getByTestId("processing-timer");
  await timer.getByRole("button", { name: "انحطت الكروما" }).click();
  await expect(timer.getByTestId("processing-time")).toHaveText("20:00");
  await page.clock.fastForward(10 * 60 * 1000);
  await expect(timerRegion.getByRole("alert").filter({ hasText: "Check Please" })).toBeVisible();
  await expect(timer.getByTestId("processing-time")).toHaveText("10:00");
  await page.clock.fastForward(8_000);
  await expect(timer.getByTestId("processing-time")).toHaveText("09:52");
  await page.clock.fastForward(10 * 60 * 1000);
  await expect(timerRegion.getByRole("alert").getByText("خلص الوقت - اشطفي")).toBeVisible();
});


test("Salon Trial: Chroma cases that require 5 Vol show assessment only", async ({ page }) => {
  await page.goto("/tests/e2e/workflow-harness.html"); await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await page.getByRole("button", { name: "النموذج الحالي" }).click();
  await page.getByLabel("نوع الخدمة؟").selectOption("CHROMA");
  await page.getByLabel("تاريخ الشعر").selectOption("PREVIOUSLY_LIGHTENED");
  await page.getByLabel("لون الشعر الحالي").selectOption("9");
  await page.getByLabel("كود الكروما الهدف").selectOption("901");
  await page.getByLabel("نسبة الشيب من صفر إلى مئة بالمئة").press("ArrowUp"); await page.getByLabel("نسبة الشيب من صفر إلى مئة بالمئة").press("ArrowUp"); await page.getByLabel("نسبة الشيب من صفر إلى مئة بالمئة").press("Home");
  await page.getByRole("button", { name: "عادية" }).click();
  await page.getByLabel("وزن الكروما الكلي قبل الأكسجين بالغرام").fill("60");
  await chooseGreyBlendingStrategy(page);
  await chooseNoUnwantedReflectionForLegacyScenario(page);
  await page.getByRole("button", { name: "عرض النتيجة" }).click();
  const result = page.locator(".employee-result");
  await expect(result).toContainText("هاي الخدمة بدها أكسجين 5، وهو مش متوفر عنا حالياً. وقفي وراجعي المسؤولة قبل ما تكملي.");
  for (const selector of [".employee-formula-list", ".employee-oxidant-weight", ".employee-processing-time", ".employee-timer-panel"]) await expect(page.locator(selector)).toHaveCount(0);
});
test("Salon Trial: natural 5 to 7 adds catalog BLUE corrector and preserves 1:1 oxidant", async ({ page }) => {
  await page.goto("/tests/e2e/workflow-harness.html");
  await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await page.getByRole("button", { name: "النموذج الحالي" }).click();
  await page.getByLabel("تاريخ الشعر").selectOption("NATURAL");
  await page.getByLabel("لون الشعر الحالي").selectOption("5");
  await page.getByLabel("المستوى الكسري").selectOption("7");
  await page.getByLabel("الانعكاس من الكتالوج").selectOption("NATURAL");
  const grey = page.getByLabel("نسبة الشيب من صفر إلى مئة بالمئة");
  await grey.press("ArrowUp");
  await grey.press("ArrowUp"); await grey.press("Home");
  await page.getByRole("button", { name: "عادية" }).click();
  await page.getByLabel("وزن اللون الكلي قبل الأكسجين بالغرام").fill("60");
  await chooseGreyBlendingStrategy(page);
  await chooseNoUnwantedReflectionForLegacyScenario(page);
  await page.getByRole("button", { name: "عرض النتيجة" }).click();

  const result = page.locator(".employee-result");
  await expect(result.getByText("مطابقة مباشرة")).toBeVisible();
  await expect(result.locator(".employee-formula-list")).toContainText("BLUE");
  await expect(result.locator(".employee-formula-list li strong")).toHaveText(["56.4 غ", "3.6 غ"]);
  await expect(result.locator(".employee-result-explanations")).toContainText("ضفنا مصحح أزرق ضد البرتقالي.");
  await expect(result.locator(".employee-formula-list")).not.toContainText("قاعدة المصحح الداخلية");
  await expect(page.locator(".employee-oxidant-weight")).toContainText("20 Vol، 60 غرام");
  await expect(result.getByText("غير معتمدة للتنفيذ الكيميائي")).toBeVisible();
});


test("Salon Trial: copper target with light reinforcement uses the unified level-based ORANGE dose", async ({ page }) => {
  await page.goto("/tests/e2e/workflow-harness.html");
  await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await page.getByRole("button", { name: "النموذج الحالي" }).click();
  await page.getByLabel("تاريخ الشعر").selectOption("NATURAL");
  await page.getByLabel("لون الشعر الحالي").selectOption("7");
  await page.getByLabel("المستوى الكسري").selectOption("7");
  await page.getByLabel("الانعكاس من الكتالوج").selectOption("/44");
  const grey = page.getByLabel("نسبة الشيب من صفر إلى مئة بالمئة");
  await grey.press("ArrowUp");
  await grey.press("ArrowUp"); await grey.press("Home");
  await page.getByRole("button", { name: "عادية" }).click();
  await expect(page.getByLabel("بدنا نقوّي الانعكاس؟")).toBeVisible();
  const reinforcementOptions = await page.getByLabel("بدنا نقوّي الانعكاس؟").locator("option").evaluateAll((options) =>
    options.map((option) => ({ value: option.getAttribute("value") ?? "", label: option.textContent?.trim() ?? "" })),
  );
  expect(reinforcementOptions).toEqual([
    { value: "NONE", label: "لا" },
    { value: "LIGHT", label: "تقوية خفيفة" },
    { value: "STRONG", label: "تقوية قوية" },
  ]);
  await page.getByLabel("بدنا نقوّي الانعكاس؟").selectOption("LIGHT");
  await page.getByLabel("وزن اللون الكلي قبل الأكسجين بالغرام").fill("60");
  await chooseGreyBlendingStrategy(page);
  await chooseNoUnwantedReflectionForLegacyScenario(page);
  await page.getByRole("button", { name: "عرض النتيجة" }).click();

  const result = page.locator(".employee-result");
  await expect(result.getByText("مطابقة مباشرة")).toBeVisible();
  await expect(result.locator(".employee-formula-list")).toContainText("ORANGE");
  await expect(result.locator(".employee-formula-list li strong")).toHaveText(["59 غ", "1 غ"]);
  await expect(page.locator(".employee-oxidant-weight")).toContainText("10 Vol، 60 غرام");
  await expect(result.locator(".employee-result-explanations")).toContainText("قوّينا الانعكاس بـORANGE");
  await expect(result.getByText("غير معتمدة للتنفيذ الكيميائي")).toBeVisible();
});


test("Salon Trial: reinforcement choice stays hidden for toner and Chroma after a previous dye selection", async ({ page }) => {
  await page.goto("/tests/e2e/workflow-harness.html");
  await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await page.getByRole("button", { name: "النموذج الحالي" }).click();
  await expect(page.getByLabel("بدنا نقوّي الانعكاس؟")).toBeVisible();
  await page.getByLabel("بدنا نقوّي الانعكاس؟").selectOption("LIGHT");
  await page.getByLabel("نوع الخدمة؟").selectOption("TONER");
  await expect(page.getByLabel("بدنا نقوّي الانعكاس؟")).toHaveCount(0);
  await page.getByLabel("نوع الخدمة؟").selectOption("CHROMA");
  await expect(page.getByLabel("بدنا نقوّي الانعكاس؟")).toHaveCount(0);
});

test("Salon Trial: two-zone reinforcement displays per-product totals and blocks the full job for elastic lengths", async ({ page }) => {
  await page.goto("/tests/e2e/workflow-harness.html");
  await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await page.getByRole("button", { name: "النموذج الحالي" }).click();
  await page.getByLabel("وضع الشغل").selectOption("ROOTS_LENGTHS");
  await page.getByLabel("المستوى المطلوب للمنطقتين").selectOption("7");
  await page.getByLabel("الانعكاس المطلوب للمنطقتين").selectOption("/44");
  await page.getByLabel("بدنا نقوّي الانعكاس؟").selectOption("LIGHT");

  const roots = page.getByRole("group", { name: "مدخلات الجذور" });
  const lengths = page.getByRole("group", { name: "مدخلات الأطوال" });
  const regions: Array<[typeof roots, string]> = [[roots, "30"], [lengths, "60"]];
  for (const [region, weight] of regions) {
    await region.getByLabel(/تاريخ الشعر/).selectOption("NATURAL");
    await region.getByLabel(/لون الشعر الحالي/).selectOption("7");
    const grey = region.getByLabel(/نسبة الشيب/);
    await grey.press("ArrowUp");
    await grey.press("ArrowUp"); await grey.press("Home");
    await region.getByRole("button", { name: /المسامية.*عادية/ }).click();
    await region.getByLabel(/وزن صبغة/).fill(weight);
  }
  await chooseGreyBlendingStrategy(page);
  await chooseNoUnwantedReflectionForLegacyScenario(page);
  await page.getByRole("button", { name: "عرض النتيجة" }).click();
  await expect(page.getByRole("region", { name: "خلطة الجذور" }).locator(".employee-formula-list")).toContainText("ORANGE");
  await expect(page.getByRole("region", { name: "خلطة الأطوال" }).locator(".employee-formula-list")).toContainText("ORANGE");
  await expect(page.locator(".employee-zone-totals")).toContainText("7/44: 88.5 غ");
  await expect(page.locator(".employee-zone-totals")).toContainText("ORANGE: 1.5 غ");
  await expect(page.locator(".employee-zone-totals")).toContainText("مجموع وزن الأكسجين: 90 غرام");

  await lengths.getByLabel("تقييم سلامة الشعر - الأطوال").selectOption("ELASTIC_OR_BREAKING");
  await chooseGreyBlendingStrategy(page);
  await chooseNoUnwantedReflectionForLegacyScenario(page);
  await page.getByRole("button", { name: "عرض النتيجة" }).click();
  await expect(page.getByText("الشغل كله واقف")).toBeVisible();
  await expect(page.locator(".employee-zone-results")).toHaveCount(0);
  await expect(page.locator(".employee-zone-timers")).toHaveCount(0);
});


test("Salon Trial: roots and lengths keep independent explicit grey strategies", async ({ page }) => {
  await page.goto("/tests/e2e/workflow-harness.html");
  await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await page.getByRole("button", { name: "النموذج الحالي" }).click();
  await page.getByLabel("وضع الشغل").selectOption("ROOTS_LENGTHS");
  await page.getByLabel("المستوى المطلوب للمنطقتين").selectOption("6.5");
  await page.getByLabel("الانعكاس المطلوب للمنطقتين").selectOption("/85");

  await page.getByLabel("تاريخ الشعر - الجذور").selectOption("NATURAL");
  await page.getByLabel("لون الشعر الحالي - الجذور").selectOption("5/3");
  const rootsGrey = page.getByLabel("نسبة الشيب - الجذور");
  await rootsGrey.press("Home");
  for (let i = 0; i < 30; i += 1) await rootsGrey.press("ArrowUp");
  await page.getByLabel("هدف التعامل مع الشيب - الجذور").selectOption("GREY_BLENDING");
  await page.getByRole("button", { name: "المسامية - الجذور: عادية" }).click();
  await page.getByLabel("وزن صبغة الجذور (غ)").fill("30");

  await page.getByLabel("تاريخ الشعر - الأطوال").selectOption("PREVIOUSLY_COLORED");
  await page.getByLabel("لون الشعر الحالي - الأطوال").selectOption("7/3");
  const lengthsGrey = page.getByLabel("نسبة الشيب - الأطوال");
  await lengthsGrey.press("Home");
  for (let i = 0; i < 30; i += 1) await lengthsGrey.press("ArrowUp");
  await page.getByLabel("هدف التعامل مع الشيب - الأطوال").selectOption("FULL_COVERAGE");
  await page.getByRole("button", { name: "المسامية - الأطوال: عادية" }).click();
  await page.getByLabel("وزن صبغة الأطوال (غ)").fill("60");
  await chooseNoUnwantedReflectionForLegacyScenario(page);
  await page.getByRole("button", { name: "عرض النتيجة" }).click();

  const roots = page.getByRole("region", { name: "خلطة الجذور" });
  const lengths = page.getByRole("region", { name: "خلطة الأطوال" });
  await expect(roots.locator(".employee-formula-list")).toContainText("6/85");
  await expect(roots.locator(".employee-formula-list")).toContainText("7/85");
  await expect(roots.locator(".employee-formula-list li strong")).toHaveText(["15 غ", "15 غ"]);
  await expect(roots.locator(".employee-formula-list")).not.toContainText("7.5 غ");
  await expect(lengths.locator(".employee-formula-list")).toContainText("6/85");
  await expect(lengths.locator(".employee-formula-list")).toContainText("7/85");
  await expect(lengths.locator(".employee-formula-list li strong")).toHaveText(["30 غ", "30 غ"]);
  await expect(lengths.locator(".employee-formula-list")).not.toContainText("7.5 غ");
});

test("Salon Trial: mixed dye roots and toner lengths use separate zone targets and oxygen strengths", async ({ page }) => {
  await page.goto("/tests/e2e/workflow-harness.html");
  await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await page.getByRole("button", { name: "النموذج الحالي" }).click();
  await page.getByLabel("وضع الشغل").selectOption("ROOTS_LENGTHS");
  await expect(page.getByLabel("خدمة الأطوال")).toBeVisible();
  await expect(page.getByLabel("خدمة الأطوال").locator("option")).toHaveText(["صبغة", "تونر", "Chroma"]);
  await page.getByLabel("خدمة الأطوال").selectOption("TONER");
  await expect(page.locator(".employee-target-field")).toContainText("اللون المطلوب للجذور");
  await expect(page.locator(".employee-target-field")).toContainText("المستوى المطلوب للجذور");
  await expect(page.locator(".employee-target-field")).toContainText("الانعكاس المطلوب للجذور");
  await page.getByLabel("تاريخ الشعر - الجذور").selectOption("NATURAL");
  await page.getByLabel("لون الشعر الحالي - الجذور").selectOption("6");
  await page.getByLabel("المستوى المطلوب للجذور").selectOption("7");
  await page.getByLabel("الانعكاس المطلوب للجذور").selectOption("/85");
  const rootGrey = page.getByLabel("نسبة الشيب - الجذور");
  await rootGrey.press("Home");
  for (let i = 0; i < 30; i += 1) await rootGrey.press("ArrowUp");
  await page.getByLabel("هدف التعامل مع الشيب - الجذور").selectOption("FULL_COVERAGE");
  await page.getByRole("button", { name: "المسامية - الجذور: عادية" }).click();
  await page.getByLabel("وزن صبغة الجذور (غ)").fill("30");
  await page.getByLabel("تاريخ الشعر - الأطوال").selectOption("PREVIOUSLY_LIGHTENED");
  await page.getByLabel("لون الشعر الحالي - الأطوال").selectOption("9");
  await page.getByLabel("كود التونر للأطوال").selectOption("/18");
  await page.getByLabel("نسبة الشيب - الأطوال").press("ArrowUp");
  await page.getByLabel("نسبة الشيب - الأطوال").press("ArrowUp");
  await page.getByLabel("نسبة الشيب - الأطوال").press("Home");
  await page.getByRole("button", { name: "المسامية - الأطوال: عادية" }).click();
  await page.getByLabel("وزن التونر للأطوال (غ)").fill("60");
  await chooseNoUnwantedReflectionForLegacyScenario(page);
  await page.getByRole("button", { name: "عرض النتيجة" }).click();
  const outcome = page.getByRole("region", { name: "نتيجة المنطقتين" });
  await expect(outcome.getByRole("region", { name: "خلطة الجذور" })).toContainText("7/85");
  await expect(outcome.getByRole("region", { name: "خلطة الجذور" })).not.toContainText("7/00");
  await expect(outcome.getByRole("region", { name: "خلطة الجذور" }).locator(".employee-formula-list li")).toHaveCount(1);
  await expect(outcome.getByRole("region", { name: "خلطة الجذور" }).locator(".employee-formula-list li strong")).toHaveText(["30 غ"]);
  await expect(outcome.getByRole("region", { name: "خلطة الجذور" }).locator(".employee-formula-list")).not.toContainText("7/00");
  await expect(outcome.getByRole("region", { name: "خلطة الأطوال" })).toContainText("10/18");
  await expect(outcome.getByRole("region", { name: "خلطة الأطوال" })).not.toContainText("هدف التعامل مع الشيب");
  await expect(outcome).toContainText("الأكسجين للجذور: 20 Vol، 30 غرام");
  await expect(outcome).toContainText("الأكسجين للأطوال: 10 Vol، 60 غرام");
  await expect(outcome).toContainText("20 Vol: 30 غ");
  await expect(outcome).toContainText("10 Vol: 60 غ");
  await expect(outcome.getByRole("region", { name: "خطة التطبيق" })).toContainText("بلشي بالجذور، وبعد 25 دقيقة حطي الأطوال");
  await page.getByLabel("نوع الخدمة؟").selectOption("TONER");
  await expect(page.getByLabel("خدمة الأطوال")).toHaveCount(0);
  await page.getByLabel("نوع الخدمة؟").selectOption("CHROMA");
  await expect(page.getByLabel("خدمة الأطوال")).toHaveCount(0);
});

test("Salon Trial: mixed toner with elastic lengths blocks all visible formulas, totals, plans and timers", async ({ page }) => {
  await page.goto("/tests/e2e/workflow-harness.html");
  await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await page.getByRole("button", { name: "النموذج الحالي" }).click();
  await page.getByLabel("وضع الشغل").selectOption("ROOTS_LENGTHS");
  await page.getByLabel("خدمة الأطوال").selectOption("TONER");

  await page.getByLabel("تاريخ الشعر - الجذور").selectOption("NATURAL");
  await page.getByLabel("لون الشعر الحالي - الجذور").selectOption("6");
  await page.getByLabel("المستوى المطلوب للجذور").selectOption("7");
  await page.getByLabel("الانعكاس المطلوب للجذور").selectOption("NATURAL");
  await page.getByLabel("نسبة الشيب - الجذور").press("ArrowUp");
  await page.getByLabel("نسبة الشيب - الجذور").press("ArrowUp");
  await page.getByLabel("نسبة الشيب - الجذور").press("Home");
  await page.getByRole("button", { name: "المسامية - الجذور: عادية" }).click();
  await page.getByLabel("وزن صبغة الجذور (غ)").fill("30");

  await page.getByLabel("تاريخ الشعر - الأطوال").selectOption("PREVIOUSLY_LIGHTENED");
  await page.getByLabel("لون الشعر الحالي - الأطوال").selectOption("9");
  await page.getByLabel("كود التونر للأطوال").selectOption("/18");
  await page.getByLabel("نسبة الشيب - الأطوال").press("ArrowUp");
  await page.getByLabel("نسبة الشيب - الأطوال").press("Home");
  await page.getByRole("button", { name: "المسامية - الأطوال: عادية" }).click();
  await page.getByLabel("وزن التونر للأطوال (غ)").fill("60");
  await page.getByLabel("تقييم سلامة الشعر - الأطوال").selectOption("ELASTIC_OR_BREAKING");

  await chooseGreyBlendingStrategy(page);
  await chooseNoUnwantedReflectionForLegacyScenario(page);
  await page.getByRole("button", { name: "عرض النتيجة" }).click();
  const outcome = page.getByRole("region", { name: "نتيجة المنطقتين" });
  await expect(outcome.getByText("الشغل كله واقف")).toBeVisible();
  await expect(outcome).toContainText("الشعر مطاطي أو بيقطع");
  await expect(outcome.locator(".employee-zone-results")).toHaveCount(0);
  await expect(outcome.locator(".employee-zone-totals")).toHaveCount(0);
  await expect(outcome.locator(".employee-zone-application-plan")).toHaveCount(0);
  await expect(outcome.locator(".employee-zone-timers")).toHaveCount(0);
  await expect(outcome.getByRole("region", { name: "خلطة الجذور" })).toHaveCount(0);
  await expect(outcome.getByRole("region", { name: "خلطة الأطوال" })).toHaveCount(0);
});


test("Salon Trial: dye exposes all five 0/0 choices and strong dilution shows the exact 30g allocation", async ({ page }) => {
  await page.goto("/tests/e2e/workflow-harness.html");
  await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await page.getByRole("button", { name: "النموذج الحالي" }).click();
  const zeroZero = page.getByLabel("استعمال 0/0");
  await expect(zeroZero).toBeVisible();
  await expect(zeroZero.locator("option")).toHaveText(["بدون", "تخفيف خفيف", "تخفيف قوي", "مساعدة شيب عنيد", "تقوية تفتيح"]);
  const enhancementDescription = page.getByText("0/0 لتقوية التفتيح وتخفيف الدفء غير المرغوب");
  await expect(enhancementDescription).toHaveCount(0);
  await zeroZero.selectOption("LIGHTENING_ENHANCEMENT");
  await expect(enhancementDescription).toBeVisible();
  await zeroZero.selectOption("STRONG_DILUTION");
  await expect(enhancementDescription).toHaveCount(0);
  await page.getByLabel("تاريخ الشعر").selectOption("NATURAL");
  await page.getByLabel("لون الشعر الحالي").selectOption("7");
  await page.getByLabel("المستوى الكسري").selectOption("7");
  await page.getByLabel("الانعكاس من الكتالوج").selectOption("/38");
  const grey = page.getByLabel("نسبة الشيب من صفر إلى مئة بالمئة");
  await grey.press("ArrowUp");
  await grey.press("ArrowDown");
  await expect(page.locator("output[for='employee-grey-percentage']")).toHaveText("نسبة الشيب: 0%");
  await page.getByRole("button", { name: "عادية" }).click();
  await zeroZero.selectOption("STRONG_DILUTION");
  await page.getByLabel("وزن اللون الكلي قبل الأكسجين بالغرام").fill("60");
  await expect(zeroZero).toHaveValue("STRONG_DILUTION");
  await chooseGreyBlendingStrategy(page);
  await chooseNoUnwantedReflectionForLegacyScenario(page);
  await page.getByRole("button", { name: "عرض النتيجة" }).click();
  const result = page.locator(".employee-result");
  await expect(result.locator(".employee-formula-list")).toContainText("0/0");
  await expect(result.locator(".employee-formula-list")).toContainText("30 غ");
  await expect(page.locator(".employee-oxidant-weight")).toContainText("10 Vol");
  await expect(page.locator(".employee-processing-time").filter({ hasText: "وقت المعالجة:" })).toContainText("20 دقيقة");
  await expect(result).toContainText("أخف وأفتح");
});


test("Salon Trial: 4/0 to 7/0 lightening enhancement retains automatic BLUE and uses 70g 30 Vol oxidant", async ({ page }) => {
  await page.goto("/tests/e2e/workflow-harness.html");
  await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await page.getByRole("button", { name: "النموذج الحالي" }).click();
  await page.getByLabel("تاريخ الشعر").selectOption("NATURAL");
  await page.getByLabel("لون الشعر الحالي").selectOption("4");
  await page.getByLabel("المستوى الكسري").selectOption("7");
  await page.getByLabel("الانعكاس من الكتالوج").selectOption("NATURAL");
  const grey = page.getByLabel("نسبة الشيب من صفر إلى مئة بالمئة");
  await grey.press("ArrowUp");
  await grey.press("ArrowUp"); await grey.press("Home");
  await page.getByRole("button", { name: "عادية" }).click();
  const zeroZero = page.getByLabel("استعمال 0/0");
  await expect(page.getByText("0/0 لتقوية التفتيح وتخفيف الدفء غير المرغوب")).toHaveCount(0);
  await zeroZero.selectOption("LIGHTENING_ENHANCEMENT");
  await expect(zeroZero).toHaveValue("LIGHTENING_ENHANCEMENT");
  await expect(page.getByText("0/0 لتقوية التفتيح وتخفيف الدفء غير المرغوب")).toBeVisible();
  await page.getByLabel("وزن اللون الكلي قبل الأكسجين بالغرام").fill("60");
  await chooseGreyBlendingStrategy(page);
  await chooseNoUnwantedReflectionForLegacyScenario(page);
  await page.getByRole("button", { name: "عرض النتيجة" }).click();
  const result = page.locator(".employee-result");
  await expect(result.getByText("مطابقة مباشرة")).toBeVisible();
  await expect(result.locator(".employee-formula-list")).toContainText("BLUE");
  await expect(result.locator(".employee-formula-list")).toContainText("47 غ");
  await expect(result.locator(".employee-formula-list")).toContainText("0/0");
  await expect(result.locator(".employee-formula-list")).toContainText("10 غ");
  await expect(result.locator(".employee-result-explanations")).toContainText("0/0 لتقوية التفتيح وتخفيف الدفء غير المرغوب");
  await expect(page.locator(".employee-oxidant-weight").filter({ hasText: "الأكسجين: 30 Vol، 70 غرام" })).toContainText("30 Vol، 70 غرام");
  await expect(page.locator(".employee-oxidant-weight").filter({ hasText: "تفصيل الأكسجين" })).toContainText("للخلطة الأصلية 50 غ (1:1) + لـ0/0 20 غ (1:2) = 70 غ");
  await expect(result.locator(".employee-result-explanations")).toContainText("0/0 لتقوية التفتيح وتخفيف الدفء غير المرغوب");
  await expect(result).toContainText("دون وعد بدرجة إضافية أو نتيجة مضمونة");
});

test("Salon Trial: resistant-grey 0/0 assistance requires the active stubborn-grey control", async ({ page }) => {
  await page.goto("/tests/e2e/workflow-harness.html");
  await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await page.getByRole("button", { name: "النموذج الحالي" }).click();
  await page.getByLabel("تاريخ الشعر").selectOption("NATURAL");
  await page.getByLabel("لون الشعر الحالي").selectOption("4");
  await page.getByLabel("المستوى الكسري").selectOption("7");
  await page.getByLabel("الانعكاس من الكتالوج").selectOption("NATURAL");
  const grey = page.getByLabel("نسبة الشيب من صفر إلى مئة بالمئة");
  await grey.press("ArrowUp"); await grey.press("Home");
  for (let index = 0; index < 50; index += 1) await grey.press("ArrowUp");
  await page.getByRole("button", { name: "عادية" }).click();
  await page.getByLabel("الشيب عنيد؟").check();
  await page.getByLabel("استعمال 0/0").selectOption("RESISTANT_GREY");
  await page.getByLabel("وزن اللون الكلي قبل الأكسجين بالغرام").fill("50");
  await chooseGreyBlendingStrategy(page);
  await chooseNoUnwantedReflectionForLegacyScenario(page);
  await page.getByRole("button", { name: "عرض النتيجة" }).click();
  const result = page.locator(".employee-result");
  await expect(result).toContainText("يلزم تقييم قبل استعمال 0/0");
  await expect(result).toContainText("الخلطة الأصلية تحتوي على مصحح مطلوب؛ ما بنجمعه مع 0/0 بهالخدمة. يلزم تقييم الخلطة.");
  await expect(result.locator(".employee-formula-list")).toHaveCount(0);
  await expect(page.locator(".employee-oxidant-weight")).toHaveCount(0);
  await expect(page.locator(".employee-input-view .employee-processing-time")).toHaveCount(0);
  await expect(page.locator(".employee-zone-totals")).toHaveCount(0);
  await expect(page.locator(".employee-zone-application-plan")).toHaveCount(0);
  await expect(page.locator(".employee-timer-panel")).toHaveCount(0);
});

test("Salon Trial: 0/0 is absent from full toner, full Chroma and level-12 dye", async ({ page }) => {
  await page.goto("/tests/e2e/workflow-harness.html");
  await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await page.getByRole("button", { name: "النموذج الحالي" }).click();
  await expect(page.getByLabel("استعمال 0/0")).toBeVisible();
  await page.getByLabel("نوع الخدمة؟").selectOption("TONER");
  await expect(page.getByLabel("استعمال 0/0")).toHaveCount(0);
  await page.getByLabel("نوع الخدمة؟").selectOption("CHROMA");
  await expect(page.getByLabel("استعمال 0/0")).toHaveCount(0);
  await page.getByLabel("نوع الخدمة؟").selectOption("DYE");
  await page.getByLabel("المستوى الكسري").selectOption("12");
  await expect(page.getByLabel("استعمال 0/0")).toHaveCount(0);

  await page.getByLabel("وضع الشغل").selectOption("ROOTS_LENGTHS");
  await expect(page.getByLabel("استعمال 0/0 - الجذور")).toHaveCount(0);
  await expect(page.getByLabel("استعمال 0/0 - الأطوال")).toHaveCount(0);
  await page.getByLabel("نوع الخدمة؟").selectOption("CHROMA");
  await expect(page.getByLabel("استعمال 0/0 - الجذور")).toHaveCount(0);
  await expect(page.getByLabel("استعمال 0/0 - الأطوال")).toHaveCount(0);
  await page.getByLabel("نوع الخدمة؟").selectOption("TONER");
  await expect(page.getByLabel("استعمال 0/0 - الجذور")).toHaveCount(0);
  await expect(page.getByLabel("استعمال 0/0 - الأطوال")).toHaveCount(0);
});

test("Salon Trial: 0/0 is independent by zone and hidden on mixed toner lengths", async ({ page }) => {
  await page.goto("/tests/e2e/workflow-harness.html");
  await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await page.getByRole("button", { name: "النموذج الحالي" }).click();
  await page.getByLabel("وضع الشغل").selectOption("ROOTS_LENGTHS");
  const rootsZeroZero = page.getByLabel("استعمال 0/0 - الجذور");
  const lengthsZeroZero = page.getByLabel("استعمال 0/0 - الأطوال");
  await expect(rootsZeroZero).toBeVisible();
  await expect(lengthsZeroZero).toBeVisible();
  await expect(rootsZeroZero.locator('option[value="LIGHTENING_ENHANCEMENT"]')).toHaveText("تقوية تفتيح");
  await expect(lengthsZeroZero.locator('option[value="LIGHTENING_ENHANCEMENT"]')).toHaveText("تقوية تفتيح");
  await rootsZeroZero.selectOption("LIGHTENING_ENHANCEMENT");
  await expect(page.getByText("0/0 لتقوية التفتيح وتخفيف الدفء غير المرغوب")).toBeVisible();
  await expect(lengthsZeroZero).toHaveValue("NONE");
  await lengthsZeroZero.selectOption("STRONG_DILUTION");
  await expect(rootsZeroZero).toHaveValue("LIGHTENING_ENHANCEMENT");
  await page.getByLabel("خدمة الأطوال").selectOption("TONER");
  await expect(page.getByLabel("استعمال 0/0 - الجذور")).toBeVisible();
  await expect(page.getByLabel("استعمال 0/0 - الأطوال")).toHaveCount(0);
});


test("Salon Trial: lightening enhancement blocking matrix shows the reason and no execution output in the UI", async ({ page }) => {
  const cases = [
    { name: "previous cosmetic colour", message: "تقوية التفتيح مخصصة للشعر الطبيعي فقط؛ التاريخ التجميلي أو التفتيح السابق يحتاج تقييم قبل أي خلطة.", history: "PREVIOUSLY_COLORED" },
    { name: "previous lightening", message: "تقوية التفتيح مخصصة للشعر الطبيعي فقط؛ التاريخ التجميلي أو التفتيح السابق يحتاج تقييم قبل أي خلطة.", history: "PREVIOUSLY_LIGHTENED" },
    { name: "10 percent grey", message: "تقوية التفتيح غير متاحة مع وجود شيب؛ يلزم اختيار مسار الصبغة المناسب دون 0/0.", grey: 10 },
    { name: "one-level lift", message: "تقوية التفتيح لا تُستخدم لرفع مستوى واحد؛ يلزم فرق مستويين على الأقل.", current: "6" },
    { name: "four-level lift", message: "الهدف يتجاوز نطاق تقوية التفتيح؛ لا تتجاوزي فرق ثلاثة مستويات.", target: "8" },
    { name: "clearly damaged hair", message: "الشعر متضرر بوضوح؛ تقوية التفتيح غير مناسبة ويلزم تقييم حالة الشعر أولاً.", condition: "CLEARLY_DAMAGED" },
    { name: "elastic or breaking hair", message: "الشعر مطاطي أو بيقطع؛ ممنوع تقوية التفتيح ويلزم تقييم وعلاج قبل أي خلطة.", condition: "ELASTIC_OR_BREAKING" },
    { name: "high porosity", message: "المسامية العالية لا تناسب تقوية التفتيح؛ يلزم تقييم الشعر قبل تحديد الخلطة.", porosity: "عالية" },
    { name: "manual reflection reinforcement", message: "ما بنجمع 0/0 مع تقوية الانعكاس اليدوية بنفس المنطقة.", manual: true },
    { name: "stubborn-grey control enabled", message: "أوقفي خيار الشيب العنيد قبل تقوية التفتيح؛ لا يجتمع المساران في المنطقة نفسها.", stubborn: true },
    { name: "repigmentation pathway", message: "النزول أكثر من درجتين على شعر مفتّح بده تقييم إعادة تصبغ قبل أي خلطة.", repigmentation: true },
  ];

  for (const scenario of cases) {
    await page.goto("/tests/e2e/workflow-harness.html");
    await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await page.getByRole("button", { name: "النموذج الحالي" }).click();
    await page.getByLabel("تاريخ الشعر").selectOption("NATURAL");
    await page.getByLabel("لون الشعر الحالي").selectOption("4");
    await page.getByLabel("المستوى الكسري").selectOption("7");
    await page.getByLabel("الانعكاس من الكتالوج").selectOption("NATURAL");
    const grey = page.getByLabel("نسبة الشيب من صفر إلى مئة بالمئة");
    await grey.press("ArrowUp");
    await grey.press("ArrowUp"); await grey.press("Home");
    await page.getByRole("button", { name: "عادية" }).click();
    await page.getByLabel("استعمال 0/0").selectOption("LIGHTENING_ENHANCEMENT");

    if (scenario.history) await page.getByLabel("تاريخ الشعر").selectOption(scenario.history);
    if (scenario.current) await page.getByLabel("لون الشعر الحالي").selectOption(scenario.current);
    if (scenario.target) await page.getByLabel("المستوى الكسري").selectOption(scenario.target);
    if (scenario.condition) await page.getByLabel("تقييم سلامة الشعر").selectOption(scenario.condition);
    if (scenario.porosity) await page.getByRole("button", { name: scenario.porosity }).click();
    if (scenario.manual) await page.getByLabel("بدنا نقوّي الانعكاس؟").selectOption("LIGHT");
    if (scenario.stubborn) await page.getByLabel("الشيب عنيد؟").check();
    if (scenario.grey) {
      await grey.press("ArrowUp"); await grey.press("Home");
      for (let index = 0; index < scenario.grey; index += 1) await grey.press("ArrowUp");
    }
    if (scenario.repigmentation) {
      await page.getByLabel("تاريخ الشعر").selectOption("PREVIOUSLY_LIGHTENED");
      await page.getByLabel("لون الشعر الحالي").selectOption("9");
      await page.getByLabel("المستوى الكسري").selectOption("6");
    }

    await page.getByLabel("وزن اللون الكلي قبل الأكسجين بالغرام").fill("60");
    await chooseGreyBlendingStrategy(page);
  await chooseNoUnwantedReflectionForLegacyScenario(page);
  await page.getByRole("button", { name: "عرض النتيجة" }).click();
    const result = page.locator(".employee-result");
    await expect(result, scenario.name).toContainText(scenario.repigmentation ? "يلزم تقييم إعادة التصبغ" : "يلزم تقييم قبل استعمال 0/0");
    await expect(result, scenario.name).toContainText(scenario.message);
    await expect(result.locator(".employee-formula-list"), scenario.name).toHaveCount(0);
    await expect(result.locator(".employee-oxidant-weight"), scenario.name).toHaveCount(0);
    await expect(result.locator(".employee-processing-time"), scenario.name).toHaveCount(0);
    await expect(page.locator(".employee-zone-totals"), scenario.name).toHaveCount(0);
    await expect(page.locator(".employee-zone-application-plan"), scenario.name).toHaveCount(0);
    await expect(page.locator(".employee-timer-panel"), scenario.name).toHaveCount(0);
  }
});


test("Salon Trial: clear gloss is contained because 5 Vol is unavailable", async ({ page }) => {
  const cases = [
    { history: "NATURAL", current: "6", condition: "HEALTHY", grey: 0 },
    { history: "PREVIOUSLY_LIGHTENED", current: "10", condition: "DRY_OR_SLIGHTLY_DAMAGED", grey: 0 },
    { history: "PREVIOUSLY_COLORED", current: "7/38", condition: "HEALTHY", grey: 50 },
  ];
  for (const scenario of cases) {
    await page.goto("/tests/e2e/workflow-harness.html"); await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await page.getByRole("button", { name: "النموذج الحالي" }).click();
    await page.getByLabel("نوع الخدمة؟").selectOption("CLEAR_GLOSS");
    await page.getByLabel("تاريخ الشعر").selectOption(scenario.history); await page.getByLabel("المستوى الحالي").selectOption(scenario.current);
    await page.getByLabel("تقييم سلامة الشعر").selectOption(scenario.condition);
    const grey = page.getByLabel("نسبة الشيب من صفر إلى مئة بالمئة"); await grey.press("ArrowUp"); await grey.press("ArrowUp"); await grey.press("Home");
    for (let i = 0; i < scenario.grey; i += 1) await grey.press("ArrowUp");
    await page.getByRole("button", { name: "عادية" }).click(); await page.getByLabel("وزن 0/0 بالغرام").fill("60");
    await chooseGreyBlendingStrategy(page);
  await chooseNoUnwantedReflectionForLegacyScenario(page);
  await page.getByRole("button", { name: "عرض النتيجة" }).click();
    const result = page.getByRole("region", { name: "نتيجة الغلوس الشفاف 0/0" });
    await expect(result).toContainText("هاي الخدمة بدها أكسجين 5، وهو مش متوفر عنا حالياً. وقفي وراجعي المسؤولة قبل ما تكملي.");
    for (const selector of [".employee-formula-list", ".employee-oxidant-weight", ".employee-processing-time", ".employee-timer-panel"]) await expect(result.locator(selector)).toHaveCount(0);
  }
});
test("Salon Trial: clear gloss is excluded from mixed zones while dye 0/0 remains unchanged", async ({ page }) => {
  await page.goto("/tests/e2e/workflow-harness.html"); await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await page.getByRole("button", { name: "النموذج الحالي" }).click();
  const service = page.getByLabel("نوع الخدمة؟"); await expect(service.locator('option[value="CLEAR_GLOSS"]')).toHaveText("غلوس شفاف 0/0");
  await service.selectOption("DYE"); await page.getByLabel("وضع الشغل").selectOption("ROOTS_LENGTHS"); await expect(page.getByLabel("خدمة الأطوال")).toBeVisible();
  await expect(page.getByLabel("خدمة الأطوال").locator('option[value="CLEAR_GLOSS"]')).toHaveCount(0);
  await service.selectOption("CLEAR_GLOSS"); await expect(page.getByLabel("وضع الشغل")).toHaveCount(0); await expect(page.getByLabel("خدمة الأطوال")).toHaveCount(0);
});
test("Salon Trial: fantasy pastel 25/75 and 50/50 are blocked without execution output", async ({ page }) => {
  await page.goto("/tests/e2e/workflow-harness.html"); await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await page.getByRole("button", { name: "النموذج الحالي" }).click();
  await page.getByLabel("نوع الخدمة؟").selectOption("FANTASY_PASTEL");
  const shade = page.getByLabel("درجة الفانتازيا"); await shade.selectOption("6/5");
  await page.getByLabel("تاريخ الشعر").selectOption("PREVIOUSLY_LIGHTENED"); await page.getByLabel("المستوى الحالي").selectOption("10");
  await page.getByLabel("قوة الباستيل").selectOption("LIGHT");
  const grey = page.getByLabel("نسبة الشيب من صفر إلى مئة بالمئة"); await grey.press("ArrowUp"); await grey.press("ArrowUp"); await grey.press("Home");
  await page.getByRole("button", { name: "عادية" }).click();
  await page.getByLabel("وزن اللون الكلي قبل الأكسجين بالغرام").fill("60"); await chooseGreyBlendingStrategy(page);
  await chooseNoUnwantedReflectionForLegacyScenario(page);
  await page.getByRole("button", { name: "عرض النتيجة" }).click();
  const result = page.getByRole("region", { name: "نتيجة فانتازيا باستيل 0/0" });
  await expect(result).toContainText("هاي الخدمة بدها أكسجين 5، وهو مش متوفر عنا حالياً. وقفي وراجعي المسؤولة قبل ما تكملي.");
  for (const selector of [".employee-formula-list", ".employee-oxidant-weight", ".employee-processing-time", ".employee-timer-panel"]) await expect(result.locator(selector)).toHaveCount(0);
  await page.getByLabel("قوة الباستيل").selectOption("CLEAR"); await page.getByLabel("المستوى الحالي").selectOption("9");
  await shade.selectOption("7/44"); await page.getByLabel("وزن اللون الكلي قبل الأكسجين بالغرام").fill("50");
  await chooseGreyBlendingStrategy(page);
  await chooseNoUnwantedReflectionForLegacyScenario(page);
  await page.getByRole("button", { name: "عرض النتيجة" }).click();
  await expect(result).toContainText("هاي الخدمة بدها أكسجين 5، وهو مش متوفر عنا حالياً. وقفي وراجعي المسؤولة قبل ما تكملي.");
  for (const selector of [".employee-formula-list", ".employee-oxidant-weight", ".employee-processing-time", ".employee-timer-panel"]) await expect(result.locator(selector)).toHaveCount(0);
});
test("Salon Trial: fantasy pastel current level choices are only catalog levels 9 and 10", async ({ page }) => {
  await page.goto("/tests/e2e/workflow-harness.html"); await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await page.getByRole("button", { name: "النموذج الحالي" }).click();
  await page.getByLabel("نوع الخدمة؟").selectOption("FANTASY_PASTEL");
  const level = page.getByLabel("المستوى الحالي");
  await expect(level.locator("option")).toHaveCount(3);
  await expect(level.locator('option[value="9"]')).toHaveCount(1);
  await expect(level.locator('option[value="10"]')).toHaveCount(1);
  await expect(level.locator('option[value="8"]')).toHaveCount(0);
  await expect(level.locator('option[value="12/0"]')).toHaveCount(0);
});
test("Salon Trial: fantasy pastel is excluded from mixed root and length choices", async ({ page }) => {
  await page.goto("/tests/e2e/workflow-harness.html"); await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await page.getByRole("button", { name: "النموذج الحالي" }).click();
  const service = page.getByLabel("نوع الخدمة؟");
  await service.selectOption("DYE"); await page.getByLabel("وضع الشغل").selectOption("ROOTS_LENGTHS");
  await expect(page.getByLabel("خدمة الأطوال").locator('option[value="FANTASY_PASTEL"]')).toHaveCount(0);
  await service.selectOption("FANTASY_PASTEL");
  await expect(page.getByLabel("وضع الشغل")).toHaveCount(0);
  await expect(page.getByLabel("خدمة الأطوال")).toHaveCount(0);
});

test("Salon Trial: tone-on-tone 0/0 strands derives all three accepted examples and the 20/30 minute timing", async ({ page }) => {
  await page.goto("/tests/e2e/workflow-harness.html"); await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await page.getByRole("button", { name: "النموذج الحالي" }).click();
  await page.getByLabel("نوع الخدمة؟").selectOption("TONE_ON_TONE_STRANDS");
  await expect(page.getByLabel("وضع الشغل")).toHaveCount(0);
  await expect(page.getByLabel("وزن اللون الكلي قبل الأكسجين بالغرام")).toBeVisible();
  for (const label of ["بدنا نقوّي الانعكاس؟", "استعمال 0/0", "الشيب عنيد؟"]) await expect(page.getByLabel(label)).toHaveCount(0);
  await page.getByLabel("تاريخ الشعر").selectOption("NATURAL"); await page.getByLabel("لون الشعر الحالي").selectOption("6");
  let shades = page.getByLabel("درجة الخصل");
  await expect(shades.locator('option[value="6/5"]')).toHaveCount(1);
  await expect(shades.locator('option[value="7/38"]')).toHaveCount(0);
  await expect(shades.locator('option[value="4/3"]')).toHaveCount(0);
  await expect(shades.locator('option[value="12/0"]')).toHaveCount(0);
  await expect(shades.locator('option[value="0/0"]')).toHaveCount(0);
  await shades.selectOption("6/5"); await page.getByLabel("قوة الخصل").selectOption("SOFT");
  await page.getByLabel("نسبة الشيب من صفر إلى مئة بالمئة").press("ArrowUp"); await page.getByLabel("نسبة الشيب من صفر إلى مئة بالمئة").press("ArrowUp"); await page.getByLabel("نسبة الشيب من صفر إلى مئة بالمئة").press("Home"); await page.getByRole("button", { name: "عادية" }).click();
  await page.getByLabel("وزن اللون الكلي قبل الأكسجين بالغرام").fill("60"); await chooseGreyBlendingStrategy(page);
  await chooseNoUnwantedReflectionForLegacyScenario(page);
  await page.getByRole("button", { name: "عرض النتيجة" }).click();
  let result = page.getByRole("region", { name: "نتيجة خصل tone-on-tone 0/0" });
  await expect(result.locator(".employee-formula-list li strong")).toHaveText(["30 غ", "30 غ"]);
  await expect(result).toContainText("الأكسجين: 10 Vol، 60 غرام");
  await expect(result).toContainText("نقطة الفحص: 20 دقيقة · الحد الأقصى: 30 دقيقة");
  await expect(result).toContainText("النتيجة بُعد لوني بنفس المستوى تقريباً؛ مش تفتيح ومش تغطية شيب.");
  await expect(result.getByRole("region", { name: "مؤقت خصل tone-on-tone" })).toBeVisible();

  await page.getByLabel("تاريخ الشعر").selectOption("PREVIOUSLY_COLORED"); await page.getByLabel("لون الشعر الحالي").selectOption("7/38");
  shades = page.getByLabel("درجة الخصل"); await expect(shades.locator('option[value="6/7"]')).toHaveCount(1); await shades.selectOption("6/7");
  await page.getByLabel("قوة الخصل").selectOption("DEFINED");
  const grey = page.getByLabel("نسبة الشيب من صفر إلى مئة بالمئة"); await grey.press("ArrowUp"); await grey.press("Home");
  for (let index = 0; index < 30; index += 1) await grey.press("ArrowUp");
  await page.getByLabel("وزن اللون الكلي قبل الأكسجين بالغرام").fill("40"); await chooseGreyBlendingStrategy(page);
  await chooseNoUnwantedReflectionForLegacyScenario(page);
  await page.getByRole("button", { name: "عرض النتيجة" }).click();
  result = page.getByRole("region", { name: "نتيجة خصل tone-on-tone 0/0" });
  await expect(result.locator(".employee-formula-list li strong")).toHaveText(["30 غ", "10 غ"]);
  await expect(result).toContainText("الأكسجين: 10 Vol، 40 غرام"); await expect(result).toContainText("مش تغطية شيب");

  await page.getByLabel("تاريخ الشعر").selectOption("PREVIOUSLY_LIGHTENED"); await page.getByLabel("لون الشعر الحالي").selectOption("9");
  await page.getByLabel("تقييم سلامة الشعر").selectOption("DRY_OR_SLIGHTLY_DAMAGED");
  shades = page.getByLabel("درجة الخصل"); await expect(shades.locator('option[value="8/34"]')).toHaveCount(1); await shades.selectOption("8/34");
  await page.getByLabel("قوة الخصل").selectOption("SOFT"); await grey.press("ArrowUp"); await grey.press("Home"); await page.getByRole("button", { name: "منخفضة" }).click();
  await page.getByLabel("وزن اللون الكلي قبل الأكسجين بالغرام").fill("50"); await chooseGreyBlendingStrategy(page);
  await chooseNoUnwantedReflectionForLegacyScenario(page);
  await page.getByRole("button", { name: "عرض النتيجة" }).click();
  result = page.getByRole("region", { name: "نتيجة خصل tone-on-tone 0/0" });
  await expect(result.locator(".employee-formula-list li strong")).toHaveText(["25 غ", "25 غ"]);
  await expect(result).toContainText("الأكسجين: 10 Vol، 50 غرام");
});

test("Salon Trial: tone-on-tone shade selector follows current level and hides stale out-of-range targets", async ({ page }) => {
  await page.goto("/tests/e2e/workflow-harness.html"); await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await page.getByRole("button", { name: "النموذج الحالي" }).click();
  await page.getByLabel("نوع الخدمة؟").selectOption("TONE_ON_TONE_STRANDS"); await page.getByLabel("تاريخ الشعر").selectOption("NATURAL");
  await page.getByLabel("لون الشعر الحالي").selectOption("6");
  const target = page.getByLabel("درجة الخصل"); await target.selectOption("5/11");
  await page.getByLabel("لون الشعر الحالي").selectOption("7"); await expect(target).toHaveValue("");
  await expect(target.locator('option[value="5/11"]')).toHaveCount(0);
  await page.getByLabel("قوة الخصل").selectOption("SOFT"); await page.getByLabel("نسبة الشيب من صفر إلى مئة بالمئة").press("ArrowUp"); await page.getByLabel("نسبة الشيب من صفر إلى مئة بالمئة").press("ArrowUp"); await page.getByLabel("نسبة الشيب من صفر إلى مئة بالمئة").press("Home");
  await page.getByRole("button", { name: "عادية" }).click(); await page.getByLabel("وزن اللون الكلي قبل الأكسجين بالغرام").fill("60");
  await chooseGreyBlendingStrategy(page);
  await chooseNoUnwantedReflectionForLegacyScenario(page);
  await page.getByRole("button", { name: "عرض النتيجة" }).click();
  const blocked = page.getByRole("region", { name: "نتيجة خصل tone-on-tone 0/0" });
  await expect(blocked).toContainText("الفرق أكبر من درجة وحدة بيطلع خصل غامقة قوية، مش tone-on-tone.");
  for (const selector of [".employee-formula-list", ".employee-oxidant-weight", ".employee-processing-time", ".employee-timer-panel"]) await expect(blocked.locator(selector)).toHaveCount(0);
});

test("Salon Trial: tone-on-tone blocks all selectable ineligible diagnoses without any execution UI", async ({ page }) => {
  const cases = [
    { name: "lighter than current", current: "6", initialCurrent: "7/38", target: "7/38", message: "هاي خصل تفتيح، مش tone-on-tone؛ اختاري درجة بنفس المستوى أو أغمق بدرجة وحدة." },
    { name: "more than one level darker", current: "7", initialCurrent: "6", target: "5/5", message: "الفرق أكبر من درجة وحدة بيطلع خصل غامقة قوية، مش tone-on-tone." },
    { name: "high porosity", current: "6", target: "6/5", porosity: "عالية", message: "المسامية عالية؛ خصل tone-on-tone بدها تقييم قبل التطبيق." },
    { name: "unknown porosity", current: "6", target: "6/5", porosity: null, message: "المسامية غير محددة؛ حدديها منخفضة أو عادية قبل خصل tone-on-tone." },
    { name: "clearly damaged", current: "6", target: "6/5", condition: "CLEARLY_DAMAGED", message: "الشعر متضرر بوضوح؛ ما بنعمل خصل tone-on-tone قبل تقييم حالته." },
    { name: "elastic or breaking", current: "6", target: "6/5", condition: "ELASTIC_OR_BREAKING", message: "الشعر مطاطي أو بيقطع؛ ممنوع خصل tone-on-tone ويلزم تقييم وعلاج قبل أي خلطة." },
  ];
  for (const scenario of cases) {
    await page.goto("/tests/e2e/workflow-harness.html"); await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await page.getByRole("button", { name: "النموذج الحالي" }).click();
    await page.getByLabel("نوع الخدمة؟").selectOption("TONE_ON_TONE_STRANDS"); await page.getByLabel("تاريخ الشعر").selectOption("NATURAL");
    await page.getByLabel("لون الشعر الحالي").selectOption(scenario.initialCurrent ?? scenario.current);
    const target = page.getByLabel("درجة الخصل"); if (scenario.target !== "99/99") await target.selectOption(scenario.target);
    if (scenario.initialCurrent) await page.getByLabel("لون الشعر الحالي").selectOption(scenario.current);
    await page.getByLabel("قوة الخصل").selectOption("SOFT"); await page.getByLabel("نسبة الشيب من صفر إلى مئة بالمئة").press("ArrowUp"); await page.getByLabel("نسبة الشيب من صفر إلى مئة بالمئة").press("ArrowUp"); await page.getByLabel("نسبة الشيب من صفر إلى مئة بالمئة").press("Home");
    if (scenario.porosity !== undefined) { if (scenario.porosity) await page.getByRole("button", { name: scenario.porosity }).click(); }
    else await page.getByRole("button", { name: "عادية" }).click();
    if (scenario.condition) await page.getByLabel("تقييم سلامة الشعر").selectOption(scenario.condition);
    await page.getByLabel("وزن اللون الكلي قبل الأكسجين بالغرام").fill("60"); await chooseGreyBlendingStrategy(page);
  await chooseNoUnwantedReflectionForLegacyScenario(page);
  await page.getByRole("button", { name: "عرض النتيجة" }).click();
    const result = page.getByRole("region", { name: "نتيجة خصل tone-on-tone 0/0" });
    await expect(result, scenario.name).toContainText(scenario.message);
    for (const selector of [".employee-formula-list", ".employee-oxidant-weight", ".employee-processing-time", ".employee-timer-panel"]) await expect(result.locator(selector), scenario.name).toHaveCount(0);
  }
});

test("Salon Trial: tone-on-tone ignores stale hidden options and stays out of dye zones and mixed services", async ({ page }) => {
  await page.goto("/tests/e2e/workflow-harness.html"); await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await page.getByRole("button", { name: "النموذج الحالي" }).click();
  await page.getByLabel("نوع الخدمة؟").selectOption("DYE");
  await page.getByLabel("بدنا نقوّي الانعكاس؟").selectOption("STRONG");
  await page.getByLabel("استعمال 0/0").selectOption("LIGHTENING_ENHANCEMENT"); await page.getByLabel("الشيب عنيد؟").check();
  await page.getByLabel("نوع الخدمة؟").selectOption("TONE_ON_TONE_STRANDS");
  await page.getByLabel("تاريخ الشعر").selectOption("NATURAL"); await page.getByLabel("لون الشعر الحالي").selectOption("6");
  await page.getByLabel("درجة الخصل").selectOption("6/5"); await page.getByLabel("قوة الخصل").selectOption("SOFT");
  await page.getByLabel("نسبة الشيب من صفر إلى مئة بالمئة").press("ArrowUp"); await page.getByLabel("نسبة الشيب من صفر إلى مئة بالمئة").press("ArrowUp"); await page.getByLabel("نسبة الشيب من صفر إلى مئة بالمئة").press("Home"); await page.getByRole("button", { name: "عادية" }).click();
  await page.getByLabel("وزن اللون الكلي قبل الأكسجين بالغرام").fill("60"); await chooseGreyBlendingStrategy(page);
  await chooseNoUnwantedReflectionForLegacyScenario(page);
  await page.getByRole("button", { name: "عرض النتيجة" }).click();
  const result = page.getByRole("region", { name: "نتيجة خصل tone-on-tone 0/0" });
  await expect(result.locator(".employee-formula-list li strong")).toHaveText(["30 غ", "30 غ"]);
  const service = page.getByLabel("نوع الخدمة؟"); await service.selectOption("DYE");
  await page.getByLabel("وضع الشغل").selectOption("ROOTS_LENGTHS");
  await expect(page.getByLabel("خدمة الأطوال").locator('option[value="TONE_ON_TONE_STRANDS"]')).toHaveCount(0);
  await service.selectOption("TONE_ON_TONE_STRANDS");
  await expect(page.getByLabel("وضع الشغل")).toHaveCount(0); await expect(page.getByLabel("خدمة الأطوال")).toHaveCount(0);
});

test("Salon Trial: 0/0 colour removal is a standalone service with guarded light and strong results", async ({ page }) => {
  await page.goto("/tests/e2e/workflow-harness.html"); await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await page.getByRole("button", { name: "النموذج الحالي" }).click();
  const service = page.getByLabel("نوع الخدمة؟");
  await service.selectOption("DYE");
  await page.getByLabel("استعمال 0/0").selectOption("LIGHTENING_ENHANCEMENT");
  await expect(service.locator('option[value="ZERO_ZERO_COLOUR_REMOVAL"]')).toHaveText("إزالة لون 0/0");
  await service.selectOption("ZERO_ZERO_COLOUR_REMOVAL");
  await expect(page.getByLabel("وضع الشغل")).toHaveCount(0); await expect(page.getByLabel("خدمة الأطوال")).toHaveCount(0);
  await expect(page.getByLabel("اللون المطلوب")).toHaveCount(0); await expect(page.getByLabel("استعمال 0/0")).toHaveCount(0);
  await expect(page.getByLabel("الشيب عنيد؟")).toHaveCount(0);
  await page.getByLabel("تاريخ الشعر").selectOption("PREVIOUSLY_COLORED");
  await page.getByLabel("المستوى الحالي").selectOption("6");
  const grey = page.getByLabel("نسبة الشيب من صفر إلى مئة بالمئة"); await grey.press("Home");
  for (let i = 0; i < 20; i++) await grey.press("ArrowUp");
  await page.getByRole("button", { name: "عادية" }).click();
  await page.getByLabel("قوة الإزالة").selectOption("LIGHT"); await page.getByLabel("خصلة الاختبار").selectOption("ACCEPTED");
  await page.getByLabel("وزن 0/0 قبل الأكسجين بالغرام").fill("40");
  await chooseGreyBlendingStrategy(page);
  await chooseNoUnwantedReflectionForLegacyScenario(page);
  await page.getByRole("button", { name: "عرض النتيجة" }).click();
  let result = page.getByRole("region", { name: "نتيجة إزالة لون 0/0" });
  await expect(result.locator(".employee-formula-list li strong")).toHaveText(["40 غ"]);
  await expect(result).toContainText("الأكسجين: 20 Vol، 80 غرام"); await expect(result).toContainText("نسبة الخلط: 1:2");
  await expect(result).toContainText("نقطة الفحص: 15 دقيقة · الحد الأقصى: 25 دقيقة");
  await expect(result.locator(".employee-oxidant-weight")).not.toContainText("تفصيل الأكسجين");
  await expect(result).toContainText("بيخفف اللون الصناعي تدريجياً؛ مش سحب لون ومش مضمون يوصل لدرجة معينة.");
  await page.getByLabel("قوة الإزالة").selectOption("STRONG");
  await page.getByLabel("نسبة الشيب من صفر إلى مئة بالمئة").press("Home");
  await page.getByLabel("وزن 0/0 قبل الأكسجين بالغرام").fill("35");
  await chooseGreyBlendingStrategy(page);
  await chooseNoUnwantedReflectionForLegacyScenario(page);
  await page.getByRole("button", { name: "عرض النتيجة" }).click();
  result = page.getByRole("region", { name: "نتيجة إزالة لون 0/0" });
  await expect(result.locator(".employee-formula-list li strong")).toHaveText(["35 غ"]);
  await expect(result).toContainText("الأكسجين: 30 Vol، 70 غرام");
  await expect(result).toContainText("نقطة الفحص: 10 دقيقة · الحد الأقصى: 20 دقيقة");
});

test("Salon Trial: 0/0 colour removal blocks an unaccepted strand test without execution UI and stays out of mixed services", async ({ page }) => {
  await page.goto("/tests/e2e/workflow-harness.html"); await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await page.getByRole("button", { name: "النموذج الحالي" }).click();
  const service = page.getByLabel("نوع الخدمة؟"); await service.selectOption("ZERO_ZERO_COLOUR_REMOVAL");
  await page.getByLabel("تاريخ الشعر").selectOption("PREVIOUSLY_COLORED"); await page.getByLabel("المستوى الحالي").selectOption("6");
  const grey = page.getByLabel("نسبة الشيب من صفر إلى مئة بالمئة"); await grey.press("ArrowUp"); await grey.press("Home");
  await page.getByRole("button", { name: "منخفضة" }).click();
  await page.getByLabel("خصلة الاختبار").selectOption("NOT_ACCEPTED");
  await page.getByLabel("وزن 0/0 قبل الأكسجين بالغرام").fill("40");
  await chooseGreyBlendingStrategy(page);
  await chooseNoUnwantedReflectionForLegacyScenario(page);
  await page.getByRole("button", { name: "عرض النتيجة" }).click();
  const blocked = page.getByRole("region", { name: "نتيجة إزالة لون 0/0" });
  await expect(blocked).toContainText("اعملي خصلة اختبار أولاً؛ نتيجة إزالة اللون بتختلف حسب تراكم الصبغة.");
  for (const selector of [".employee-formula-list", ".employee-oxidant-weight", ".employee-processing-time", ".employee-timer-panel"]) await expect(blocked.locator(selector)).toHaveCount(0);
  await service.selectOption("DYE"); await page.getByLabel("وضع الشغل").selectOption("ROOTS_LENGTHS");
  await expect(page.getByLabel("خدمة الأطوال").locator('option[value="ZERO_ZERO_COLOUR_REMOVAL"]')).toHaveCount(0);
  await service.selectOption("ZERO_ZERO_COLOUR_REMOVAL"); await expect(page.getByLabel("وضع الشغل")).toHaveCount(0);
});

test("Salon Trial: positive grey blocks execution until an explicit strategy is selected", async ({ page }) => {
  await page.goto("/tests/e2e/workflow-harness.html");
  await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await page.getByRole("button", { name: "النموذج الحالي" }).click();
  await page.getByLabel("نوع الخدمة؟").selectOption("DYE");
  await page.getByLabel("تاريخ الشعر").selectOption("NATURAL");
  await page.getByLabel("لون الشعر الحالي").selectOption("6/3");
  await page.getByLabel("المستوى الكسري").selectOption("6");
  await page.getByLabel("الانعكاس من الكتالوج").selectOption("/85");
  const grey = page.getByLabel("نسبة الشيب من صفر إلى مئة بالمئة");
  await grey.press("Home"); for (let i = 0; i < 30; i += 1) await grey.press("ArrowUp");
  await page.getByRole("button", { name: "عادية" }).click();
  await page.getByLabel("وزن اللون الكلي قبل الأكسجين بالغرام").fill("60");
  await chooseNoUnwantedReflectionForLegacyScenario(page);
  await page.getByRole("button", { name: "عرض النتيجة" }).click();
  const blocked = page.locator(".employee-result");
  await expect(blocked).toContainText("اختاري تغطية كاملة أو دمج الشيب قبل الخلطة.");
  for (const selector of [".employee-formula-list", ".employee-oxidant-weight", ".employee-processing-time", ".employee-timer-panel"]) await expect(page.locator(selector)).toHaveCount(0);
  await page.getByLabel("استراتيجية تغطية الشيب").selectOption("FULL_COVERAGE");
  await chooseNoUnwantedReflectionForLegacyScenario(page);
  await page.getByRole("button", { name: "عرض النتيجة" }).click();
  await expect(page.locator(".employee-formula-list")).toBeVisible();
  await page.getByLabel("استراتيجية تغطية الشيب").selectOption("GREY_BLENDING");
  await chooseNoUnwantedReflectionForLegacyScenario(page);
  await page.getByRole("button", { name: "عرض النتيجة" }).click();
  await expect(page.locator(".employee-formula-list")).toBeVisible();
  await grey.press("Home");
  await expect(page.getByLabel("استراتيجية تغطية الشيب")).toHaveCount(0);
  await chooseNoUnwantedReflectionForLegacyScenario(page);
  await page.getByRole("button", { name: "عرض النتيجة" }).click();
  await expect(page.locator(".employee-formula-list")).toBeVisible();
});

test("Salon Trial: diagnoses and neutralizes an existing copper reflection per selected shade", async ({ page }) => {
  await page.goto("/tests/e2e/workflow-harness.html");
  await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await page.getByRole("button", { name: "النموذج الحالي" }).click();
  await page.getByLabel("نوع الخدمة؟").selectOption("DYE");
  await page.getByLabel("تاريخ الشعر").selectOption("PREVIOUSLY_COLORED");
  await page.getByLabel("لون الشعر الحالي").selectOption("7/44");
  await page.getByLabel("المستوى الكسري").selectOption("7");
  await page.getByLabel("الانعكاس من الكتالوج").selectOption("NATURAL");
  const greySlider = page.getByLabel("نسبة الشيب من صفر إلى مئة بالمئة");
  await greySlider.press("ArrowUp");
  await greySlider.press("Home");
  await page.getByRole("button", { name: "عادية" }).click();
  await page.getByLabel("الانعكاس المزعج الموجود").selectOption("ORANGE");
  await page.getByLabel("قديش واضح؟").selectOption("MEDIUM");
  await page.getByLabel("وزن اللون الكلي قبل الأكسجين بالغرام").fill("60");
  await page.locator(".employee-calculate").click();
  let formula = page.locator(".employee-formula-list li strong");
  await expect(formula).toHaveText(["56.5 غ", "3.5 غ"]);
  await expect(page.locator(".employee-result")).toContainText("BLUE");

  await page.getByLabel("الانعكاس من الكتالوج").selectOption("/1");
  await page.locator(".employee-calculate").click();
  formula = page.locator(".employee-formula-list li strong");
  await expect(formula).toHaveText(["58.25 غ", "1.75 غ"]);
  await expect(page.locator(".employee-result")).toContainText("BLUE");
});

test("Salon Trial: previously coloured dye without reflection diagnosis exposes no execution data", async ({ page }) => {
  await page.goto("/tests/e2e/workflow-harness.html");
  await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await page.getByRole("button", { name: "النموذج الحالي" }).click();
  await page.getByLabel("نوع الخدمة؟").selectOption("DYE");
  await page.getByLabel("تاريخ الشعر").selectOption("PREVIOUSLY_COLORED");
  await page.getByLabel("لون الشعر الحالي").selectOption("7/44");
  await page.getByLabel("المستوى الكسري").selectOption("7");
  await page.getByLabel("الانعكاس من الكتالوج").selectOption("NATURAL");
  const greySlider = page.getByLabel("نسبة الشيب من صفر إلى مئة بالمئة");
  await greySlider.press("ArrowUp");
  await greySlider.press("Home");
  await page.getByRole("button", { name: "عادية" }).click();
  await page.getByLabel("وزن اللون الكلي قبل الأكسجين بالغرام").fill("60");
  await page.locator(".employee-calculate").click();
  const result = page.locator(".employee-result");
  await expect(result).toContainText("حددي الانعكاس المزعج الموجود قبل الخلطة.");
  for (const selector of [".employee-formula-list", ".employee-oxidant-weight", ".employee-processing-time", ".employee-timer-panel"]) {
    await expect(result.locator(selector)).toHaveCount(0);
  }
});


test("Salon Trial: roots and lengths keep different unwanted-reflection diagnoses and correctors independent", async ({ page }) => {
  await page.goto("/tests/e2e/workflow-harness.html");
  await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await page.getByRole("button", { name: "النموذج الحالي" }).click();
  await page.getByLabel("وضع الشغل").selectOption("ROOTS_LENGTHS");
  await page.getByLabel("المستوى المطلوب للمنطقتين").selectOption("7");
  await page.getByLabel("الانعكاس المطلوب للمنطقتين").selectOption("NATURAL");

  await page.getByLabel("تاريخ الشعر - الجذور").selectOption("PREVIOUSLY_COLORED");
  await page.getByLabel("لون الشعر الحالي - الجذور").selectOption("7/44");
  await page.getByLabel("الانعكاس المزعج الموجود - الجذور").selectOption("ORANGE");
  await page.getByLabel("قديش واضح؟ - الجذور").selectOption("MEDIUM");
  const rootsGrey = page.getByLabel("نسبة الشيب - الجذور");
  await rootsGrey.press("ArrowUp"); await rootsGrey.press("Home");
  await page.getByRole("button", { name: "المسامية - الجذور: عادية" }).click();
  await page.getByLabel("وزن صبغة الجذور (غ)").fill("30");

  await page.getByLabel("تاريخ الشعر - الأطوال").selectOption("PREVIOUSLY_COLORED");
  await page.getByLabel("لون الشعر الحالي - الأطوال").selectOption("7/55");
  await page.getByLabel("الانعكاس المزعج الموجود - الأطوال").selectOption("RED");
  await page.getByLabel("قديش واضح؟ - الأطوال").selectOption("MEDIUM");
  const lengthsGrey = page.getByLabel("نسبة الشيب - الأطوال");
  await lengthsGrey.press("ArrowUp"); await lengthsGrey.press("Home");
  await page.getByRole("button", { name: "المسامية - الأطوال: عادية" }).click();
  await page.getByLabel("وزن صبغة الأطوال (غ)").fill("60");

  await page.getByRole("button", { name: "عرض النتيجة" }).click();
  const roots = page.getByRole("region", { name: "خلطة الجذور" });
  const lengths = page.getByRole("region", { name: "خلطة الأطوال" });
  await expect(roots.locator(".employee-formula-list")).toContainText("BLUE");
  await expect(roots.locator(".employee-formula-list")).not.toContainText("ANTI-RED");
  await expect(lengths.locator(".employee-formula-list")).toContainText("ANTI-RED");
  await expect(lengths.locator(".employee-formula-list")).not.toContainText("BLUE");
  await expect(page.getByText("مجموع وزن الصبغة: 90 غرام")).toBeVisible();
  await expect(page.getByText("مجموع وزن الأكسجين: 90 غرام")).toBeVisible();
});



test("Salon Trial: employee UI hides trace and governance internals for direct, blocked, and mixed results", async ({ page }) => {
  const forbidden = [
    "EmployeeInputTrace", "EmployeeInputZoneTrace", "DYE_APPLIED",
    "NEEDS_HIGH_LIFT_ASSESSMENT", "NEEDS_REPIGMENTATION_ASSESSMENT",
    "NEEDS LIGHTENING ASSESSMENT", "NEEDS_CONDITION_ASSESSMENT",
    "UNAVAILABLE_OXIDANT_VOLUME", "COLOUR_REMOVAL_REDIAGNOSIS_REQUIRED",
    "NEEDS_POST_REMOVAL_ASSESSMENT", "APPROVED_FOR_FORMULA_EXECUTION",
    "ANTICIPATED_UNDERTONE", "DIAGNOSED_NEUTRALIZATION", "INTENSIFY",
    "oxygenGroupKey", "OXYGEN_GROUP_KEY", "VOL_10", "VOL_20",
    "schemaVersion", "reasonCode", "chemicalRules", "ignoredInputs",
    "vesselKey", "mixingRatio", "MIXING_RATIO", "startEvent",
    "OFFICIAL_ELGON_CATALOG", "ADOPTED_INTERNAL_RULE",
    "CROSS_BRAND_CONSENSUS", "INTERNAL_ENGINEERING_DECISION",
  ];
  const assertNoInternals = async () => {
    const visibleText = await page.locator("body").innerText();
    for (const token of forbidden) expect(visibleText).not.toContain(token);
  };

  await page.goto("/tests/e2e/workflow-harness.html");
  await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await page.getByRole("button", { name: "النموذج الحالي" }).click();
  await page.getByLabel("تاريخ الشعر").selectOption("NATURAL");
  await page.getByLabel("لون الشعر الحالي").selectOption("5/3");
  await page.getByLabel("المستوى الكسري").selectOption("6.5");
  await page.getByLabel("الانعكاس من الكتالوج").selectOption("/85");
  const grey = page.getByLabel("نسبة الشيب من صفر إلى مئة بالمئة");
  await grey.press("ArrowUp");
  await grey.press("Home");
  await page.getByRole("button", { name: "عادية" }).click();
  await page.getByLabel("وزن اللون الكلي قبل الأكسجين بالغرام").fill("60");
  await chooseGreyBlendingStrategy(page);
  await page.getByRole("button", { name: "عرض النتيجة" }).click();
  await expect(page.locator(".employee-result")).toContainText("درجة مشتقة بين مستويين");
  await expect(page.getByRole("button", { name: "تم وضع الصبغة" })).toBeVisible();
  await assertNoInternals();

  await page.getByLabel("المستوى الكسري").selectOption("12");
  await page.getByLabel("الانعكاس من الكتالوج").selectOption("/17");
  await page.getByRole("button", { name: "عرض النتيجة" }).click();
  await expect(page.locator(".employee-result")).toContainText("يلزم تقييم الهاي لفت");
  await expect(page.getByRole("button", { name: "تم وضع الصبغة" })).toHaveCount(0);
  await expect(page.locator(".employee-timer-panel")).toHaveCount(0);
  await assertNoInternals();

  await page.getByLabel("المستوى الكسري").selectOption("6.5");
  await page.getByLabel("وضع الشغل").selectOption("ROOTS_LENGTHS");
  await page.getByLabel("المستوى المطلوب للمنطقتين").selectOption("6.5");
  await page.getByLabel("الانعكاس المطلوب للمنطقتين").selectOption("/85");
  await page.getByLabel("تاريخ الشعر - الجذور").selectOption("NATURAL");
  await page.getByLabel("لون الشعر الحالي - الجذور").selectOption("5/3");
  await page.getByLabel("نسبة الشيب - الجذور").press("Home");
  await page.getByRole("button", { name: "المسامية - الجذور: عادية" }).click();
  await page.getByLabel("وزن صبغة الجذور (غ)").fill("30");
  await page.getByLabel("تاريخ الشعر - الأطوال").selectOption("NATURAL");
  await page.getByLabel("لون الشعر الحالي - الأطوال").selectOption("5/3");
  await page.getByLabel("تقييم سلامة الشعر - الأطوال").selectOption("ELASTIC_OR_BREAKING");
  await page.getByLabel("نسبة الشيب - الأطوال").press("Home");
  await page.getByRole("button", { name: "المسامية - الأطوال: عادية" }).click();
  await page.getByLabel("وزن صبغة الأطوال (غ)").fill("30");
  await page.getByRole("button", { name: "عرض النتيجة" }).click();
  await expect(page.getByRole("region", { name: "نتيجة المنطقتين" })).toContainText("المشكلة بالأطوال");
  await expect(page.getByRole("region", { name: "نتيجة المنطقتين" })).toContainText("يلزم تقييم سلامة الشعر");
  await expect(page.getByRole("button", { name: /تم وضع الصبغة/ })).toHaveCount(0);
  await expect(page.locator(".employee-timer-panel")).toHaveCount(0);
  await assertNoInternals();
});


test("Salon Trial: full-coverage grey roots and lengths run independent start, checkpoint, and end alerts", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-16T08:00:00.000Z") });
  await page.goto("/tests/e2e/workflow-harness.html");
  await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await page.getByRole("button", { name: "النموذج الحالي" }).click();
  await page.getByLabel("وضع الشغل").selectOption("ROOTS_LENGTHS");
  await page.getByLabel("المستوى المطلوب للمنطقتين").selectOption("6.5");
  await page.getByLabel("الانعكاس المطلوب للمنطقتين").selectOption("/85");

  await page.getByLabel("تاريخ الشعر - الجذور").selectOption("NATURAL");
  await page.getByLabel("لون الشعر الحالي - الجذور").selectOption("5/3");
  const rootsGrey = page.getByLabel("نسبة الشيب - الجذور");
  await rootsGrey.press("ArrowUp");
  await rootsGrey.press("Home");
  for (let i = 0; i < 100; i += 1) await rootsGrey.press("ArrowUp");
  await page.getByLabel("هدف التعامل مع الشيب - الجذور").selectOption("FULL_COVERAGE");
  await page.getByRole("button", { name: "المسامية - الجذور: عادية" }).click();
  await page.getByLabel("وزن صبغة الجذور (غ)").fill("30");

  await page.getByLabel("تاريخ الشعر - الأطوال").selectOption("PREVIOUSLY_COLORED");
  await page.getByLabel("لون الشعر الحالي - الأطوال").selectOption("7/3");
  await page.getByLabel("الانعكاس المزعج الموجود - الأطوال").selectOption("NONE");
  const lengthsGrey = page.getByLabel("نسبة الشيب - الأطوال");
  await lengthsGrey.press("ArrowUp");
  await lengthsGrey.press("Home");
  await page.getByRole("button", { name: "المسامية - الأطوال: عادية" }).click();
  await page.getByLabel("وزن صبغة الأطوال (غ)").fill("60");
  await page.getByRole("button", { name: "عرض النتيجة" }).click();

  const roots = page.getByRole("region", { name: "مؤقت الجذور" });
  const lengths = page.getByRole("region", { name: "مؤقت الأطوال" });
  await expect(roots).toContainText("نقطة الفحص: 35 دقيقة · الحد الأقصى: 40 دقيقة.");
  await expect(lengths).toContainText("نقطة الفحص: 15 دقيقة · الحد الأقصى: 20 دقيقة.");
  await roots.getByRole("button", { name: "تم وضع الصبغة - الجذور" }).click();
  await expect(roots.getByTestId("processing-time")).toBeVisible();
  await expect(lengths.getByRole("button", { name: "تم وضع الصبغة - الأطوال" })).toBeVisible();
  await page.clock.fastForward(20 * 60 * 1000);
  await expect(lengths.getByTestId("processing-time")).toHaveCount(0);
  await expect(lengths.getByRole("button", { name: "تم وضع الصبغة - الأطوال" })).toBeVisible();
  await lengths.getByRole("button", { name: "تم وضع الصبغة - الأطوال" }).click();
  await page.clock.fastForward(15 * 60 * 1000);
  await expect(roots.getByRole("alert").filter({ hasText: "الجذور" })).toBeVisible();
  await expect(lengths.getByRole("alert").filter({ hasText: "الأطوال" })).toBeVisible();
  await expect(roots.getByRole("alert").getByText(/Check Please/)).toBeVisible();
  await expect(lengths.getByRole("alert").getByText(/Check Please/)).toBeVisible();
  await page.clock.fastForward(8_000);
  await page.clock.fastForward(5 * 60 * 1000);
  await expect(roots.getByRole("alert").getByText("خلص الوقت - اشطفي")).toBeVisible();
  await expect(lengths.getByRole("alert").getByText("خلص الوقت - اشطفي")).toBeVisible();
  const visibleText = await page.locator("body").innerText();
  expect(visibleText).not.toContain("DYE_APPLIED");
});



test("Salon Trial: same-zone dye stays blocked after removal until accepted strand test and fresh diagnosis", async ({ page }) => {
  await page.goto("/tests/e2e/workflow-harness.html");
  await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await page.getByRole("button", { name: "النموذج الحالي" }).click();
  const service = page.getByLabel("نوع الخدمة؟");
  await service.selectOption("ZERO_ZERO_COLOUR_REMOVAL");
  await page.getByLabel("تاريخ الشعر").selectOption("PREVIOUSLY_COLORED");
  await page.getByLabel("المستوى الحالي").selectOption("6");
  const removalGrey = page.getByLabel("نسبة الشيب من صفر إلى مئة بالمئة");
  await removalGrey.press("ArrowUp");
  await removalGrey.press("Home");
  await page.getByRole("button", { name: "عادية" }).click();
  await page.getByLabel("قوة الإزالة").selectOption("LIGHT");
  await page.getByLabel("خصلة الاختبار").selectOption("ACCEPTED");
  await page.getByLabel("وزن 0/0 قبل الأكسجين بالغرام").fill("40");
  await page.getByRole("button", { name: "عرض النتيجة" }).click();
  const removal = page.getByRole("region", { name: "نتيجة إزالة لون 0/0" });
  await expect(removal.locator(".employee-formula-list")).toBeVisible();
  await expect(removal.getByRole("button", { name: "انحطت إزالة لون 0/0" })).toBeVisible();

  await service.selectOption("DYE");
  await expect(page.getByLabel("تاريخ الشعر")).toHaveValue("");
  await expect(page.getByLabel("لون الشعر الحالي")).toHaveValue("");
  await page.getByRole("button", { name: "عرض النتيجة" }).click();
  const pending = page.locator(".employee-result");
  await expect(pending).toContainText("يلزم إعادة تشخيص الشعر بعد إزالة اللون");
  await expect(pending).toContainText("افحصي خصلة الاختبار وأعيدي تشخيص المستوى والحالة");
  for (const selector of [".employee-formula-list", ".employee-oxidant-weight", ".employee-processing-time", ".employee-timer-panel"]) {
    await expect(pending.locator(selector)).toHaveCount(0);
  }
  await expect(page.getByRole("button", { name: "تم وضع الصبغة" })).toHaveCount(0);

  await page.getByLabel("تاريخ الشعر").selectOption("PREVIOUSLY_COLORED");
  await page.getByLabel("لون الشعر الحالي").selectOption("7/44");
  await page.getByLabel("المستوى الكسري").selectOption("7");
  await page.getByLabel("الانعكاس من الكتالوج").selectOption("NATURAL");
  const dyeGrey = page.getByLabel("نسبة الشيب من صفر إلى مئة بالمئة");
  await dyeGrey.press("ArrowUp");
  await dyeGrey.press("Home");
  await page.getByRole("button", { name: "عادية" }).click();
  await page.getByLabel("الانعكاس المزعج الموجود").selectOption("ORANGE");
  await page.getByLabel("قديش واضح؟").selectOption("MEDIUM");
  await page.getByLabel("وزن اللون الكلي قبل الأكسجين بالغرام").fill("60");
  await page.getByRole("button", { name: "عرض النتيجة" }).click();
  const reassessed = page.locator(".employee-result");
  await expect(reassessed.locator(".employee-formula-list li strong")).toHaveText(["56.5 غ", "3.5 غ"]);
  await expect(page.getByText("الأكسجين: 10 Vol، 60 غرام")).toBeVisible();
  await expect(page.getByRole("button", { name: "تم وضع الصبغة" })).toBeVisible();
  await expect(reassessed).toContainText("غير معتمدة للتنفيذ الكيميائي");
});


test("Salon Trial: Employee selects Lift/Lowlight for natural hair and sees a provisional solver formula", async ({ page }) => {
  await page.goto("/tests/e2e/workflow-harness.html");
  await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await page.getByRole("button", { name: "النموذج الحالي" }).click();
  await page.getByLabel("نية خدمة الصبغة").selectOption("DYE_LIFT_LOWLIGHT");
  await page.getByLabel("تاريخ الشعر").selectOption("NATURAL");
  await page.getByLabel("لون الشعر الحالي").selectOption("5/3");
  await page.getByLabel("المستوى الكسري").selectOption("6");
  await page.getByLabel("الانعكاس من الكتالوج").selectOption("NATURAL");
  const grey = page.getByLabel("نسبة الشيب من صفر إلى مئة بالمئة");
  await grey.press("ArrowUp");
  await grey.press("Home");
  await page.getByRole("button", { name: "عادية" }).click();
  await page.getByLabel("وزن اللون الكلي قبل الأكسجين بالغرام").fill("60");
  await page.getByRole("button", { name: "عرض النتيجة" }).click();

  const result = page.locator(".employee-result");
  await expect(result).toContainText("مطابقة مباشرة");
  await expect(result.locator(".employee-formula-list li")).toHaveCount(1);
  await expect(result.locator(".employee-formula-list")).toContainText("6");
  await expect(result.getByText("غير معتمدة للتنفيذ الكيميائي")).toBeVisible();
  const visibleText = await page.locator("body").innerText();
  for (const token of ["EmployeeInputTrace", "DYE_APPLIED", "APPROVED_FOR_FORMULA_EXECUTION",
    "chemicalRules", "ignoredInputs", "OFFICIAL_ELGON_CATALOG", "INTERNAL_ENGINEERING_DECISION"]) {
    expect(visibleText).not.toContain(token);
  }
});

test("Salon Trial: Employee selects Lift/Lowlight for previously coloured lighter target and sees consultation only", async ({ page }) => {
  await page.goto("/tests/e2e/workflow-harness.html");
  await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await page.getByRole("button", { name: "النموذج الحالي" }).click();
  await page.getByLabel("نية خدمة الصبغة").selectOption("DYE_LIFT_LOWLIGHT");
  await page.getByLabel("تاريخ الشعر").selectOption("PREVIOUSLY_COLORED");
  await page.getByLabel("لون الشعر الحالي").selectOption("6/3");
  await page.getByLabel("المستوى الكسري").selectOption("7");
  await page.getByLabel("الانعكاس من الكتالوج").selectOption("NATURAL");
  const grey = page.getByLabel("نسبة الشيب من صفر إلى مئة بالمئة");
  await grey.press("ArrowUp");
  await grey.press("Home");
  await page.getByRole("button", { name: "عادية" }).click();
  await page.getByLabel("وزن اللون الكلي قبل الأكسجين بالغرام").fill("60");
  await page.getByRole("button", { name: "عرض النتيجة" }).click();

  const result = page.locator(".employee-result");
  await expect(result).toContainText("يلزم تقييم التفتيح");
  await expect(result).toContainText("الصبغة لا ترفع صبغة سابقة.");
  await expect(result).toContainText("استشيري المختصة لتقييم مسار تفتيح منفصل");
  for (const selector of [".employee-formula-list", ".employee-oxidant-weight",
    ".employee-processing-time", ".employee-timer-panel", ".employee-repigmentation-plan"]) {
    await expect(result.locator(selector)).toHaveCount(0);
  }
  const visibleText = await page.locator("body").innerText();
  expect(visibleText).not.toContain("Developer");
  for (const token of ["EmployeeInputTrace", "DYE_APPLIED", "APPROVED_FOR_FORMULA_EXECUTION",
    "chemicalRules", "ignoredInputs", "OFFICIAL_ELGON_CATALOG", "INTERNAL_ENGINEERING_DECISION"]) {
    expect(visibleText).not.toContain(token);
  }
});


test("Salon Trial: independent roots Lift formula and previously coloured lengths consultation stay isolated", async ({ page }) => {
  await page.goto("/tests/e2e/workflow-harness.html");
  await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await page.getByRole("button", { name: "النموذج الحالي" }).click();
  await page.getByLabel("وضع الشغل").selectOption("ROOTS_LENGTHS");
  await page.getByLabel("المستوى المطلوب للمنطقتين").selectOption("6.5");
  await page.getByLabel("الانعكاس المطلوب للمنطقتين").selectOption("/85");

  await page.getByLabel("نية خدمة الصبغة - الجذور").selectOption("DYE_LIFT_LOWLIGHT");
  await page.getByLabel("تاريخ الشعر - الجذور").selectOption("NATURAL");
  await page.getByLabel("لون الشعر الحالي - الجذور").selectOption("5/3");
  await page.getByLabel("الانعكاس المزعج الموجود - الجذور").selectOption("NONE");
  const rootsGrey = page.getByLabel("نسبة الشيب - الجذور");
  await rootsGrey.press("ArrowUp");
  await rootsGrey.press("Home");
  await page.getByRole("button", { name: "المسامية - الجذور: عادية" }).click();
  await page.getByLabel("وزن صبغة الجذور (غ)").fill("30");

  await page.getByLabel("نية خدمة الصبغة - الأطوال").selectOption("DYE_LIFT_LOWLIGHT");
  await page.getByLabel("تاريخ الشعر - الأطوال").selectOption("PREVIOUSLY_COLORED");
  await page.getByLabel("لون الشعر الحالي - الأطوال").selectOption("6/3");
  await page.getByLabel("الانعكاس المزعج الموجود - الأطوال").selectOption("NONE");
  const lengthsGrey = page.getByLabel("نسبة الشيب - الأطوال");
  await lengthsGrey.press("ArrowUp");
  await lengthsGrey.press("Home");
  await page.getByRole("button", { name: "المسامية - الأطوال: عادية" }).click();
  await page.getByLabel("وزن صبغة الأطوال (غ)").fill("60");

  await page.getByRole("button", { name: "عرض النتيجة" }).click();

  const roots = page.getByRole("region", { name: "نتيجة الجذور" });
  const lengths = page.getByRole("region", { name: "نتيجة منتصف الأطوال" });
  await expect(roots.locator(".employee-formula-list")).toBeVisible();
  await expect(roots.locator(".employee-oxidant-weight")).toContainText("Developer / الأكسجين");
  await expect(roots.locator(".employee-timer-panel")).toHaveCount(1);
  await expect(lengths).toContainText("تحتاج هذه المنطقة إلى استشارة");
  await expect(lengths).toContainText("الصبغة لا ترفع صبغة سابقة.");
  await expect(lengths).toContainText("استشيري");
  for (const selector of [".employee-formula-list", ".employee-oxidant-weight",
    ".employee-processing-time", ".employee-timer-panel", ".employee-repigmentation-plan"]) {
    await expect(lengths.locator(selector)).toHaveCount(0);
  }
  await expect(page.getByText("حالة المجموع: جزئي.")).toBeVisible();
  await expect(page.getByText("تنفيذ التركيبة والتصدير والطباعة ما زال مغلقاً.")).toBeVisible();
  await expect(page.getByRole("button", { name: /تصدير|طباعة/ })).toHaveCount(0);

  const visibleText = await page.locator("body").innerText();
  for (const token of ["EmployeeInputTrace", "EmployeeInputZoneTrace", "DYE_APPLIED",
    "APPROVED_FOR_FORMULA_EXECUTION", "chemicalRules", "ignoredInputs",
    "OFFICIAL_ELGON_CATALOG", "INTERNAL_ENGINEERING_DECISION"]) {
    expect(visibleText).not.toContain(token);
  }
});


test("Salon Trial: four-zone Employee UI keeps independent routing, consultation, assessment, totals and timers", async ({ page }) => {
  await page.goto("/tests/e2e/workflow-harness.html");
  await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await page.getByRole("button", { name: "المناطق الأربع" }).click();

  const rootsToggle = page.getByLabel("تفعيل الجذور");
  const midToggle = page.getByLabel("تفعيل منتصف الأطوال");
  const endsToggle = page.getByLabel("تفعيل الأطراف");
  const faceToggle = page.getByLabel("تفعيل إطار الوجه");
  await expect(rootsToggle).toBeChecked();
  await expect(midToggle).not.toBeChecked();
  await expect(endsToggle).toBeChecked();
  await expect(faceToggle).not.toBeChecked();
  await midToggle.check();
  await faceToggle.check();

  await page.getByLabel("تاريخ الشعر - الجذور").selectOption("NATURAL");
  await page.getByLabel("لون الشعر الحالي - الجذور").selectOption("5/3");
  await page.getByLabel("المستوى الهدف - الجذور").selectOption("6.5");
  await page.getByLabel("انعكاس الهدف - الجذور").selectOption("/85");
  await page.getByLabel("نية خدمة الصبغة - الجذور").selectOption("DYE_LIFT_LOWLIGHT");
  await page.getByLabel("المسامية - الجذور").selectOption("NORMAL");
  await page.getByLabel("وزن صبغة الجذور (غ)").fill("30");
  const rootsGrey = page.getByLabel("نسبة الشيب - الجذور");
  await rootsGrey.press("ArrowUp");
  await rootsGrey.press("Home");

  await page.getByLabel("تاريخ الشعر - منتصف الأطوال").selectOption("PREVIOUSLY_COLORED");
  await page.getByLabel("لون الشعر الحالي - منتصف الأطوال").selectOption("7/3");
  await page.getByLabel("المستوى الهدف - منتصف الأطوال").selectOption("7");
  await page.getByLabel("انعكاس الهدف - منتصف الأطوال").selectOption("/3");
  await page.getByLabel("نية خدمة الصبغة - منتصف الأطوال").selectOption("DYE_LIFT_LOWLIGHT");
  await page.getByLabel("المسامية - منتصف الأطوال").selectOption("NORMAL");
  await page.getByLabel("وزن صبغة منتصف الأطوال (غ)").fill("20");
  const midGrey = page.getByLabel("نسبة الشيب - منتصف الأطوال");
  await midGrey.press("ArrowUp");
  await midGrey.press("Home");

  await page.getByLabel("تاريخ الشعر - الأطراف").selectOption("PREVIOUSLY_COLORED");
  await page.getByLabel("لون الشعر الحالي - الأطراف").selectOption("7/3");
  await page.getByLabel("المستوى الهدف - الأطراف").selectOption("8");
  await page.getByLabel("انعكاس الهدف - الأطراف").selectOption("/3");
  await page.getByLabel("نية خدمة الصبغة - الأطراف").selectOption("DYE_LIFT_LOWLIGHT");
  await page.getByLabel("المسامية - الأطراف").selectOption("NORMAL");
  await page.getByLabel("وزن صبغة الأطراف (غ)").fill("45");
  const endsGrey = page.getByLabel("نسبة الشيب - الأطراف");
  await endsGrey.press("ArrowUp");
  await endsGrey.press("Home");

  await page.getByRole("button", { name: "عرض نتيجة المناطق المفعّلة" }).click();
  const outcome = page.getByRole("region", { name: "نتائج المناطق الأربع" });
  const labels = await outcome.locator(".employee-zone-result-card h3").allTextContents();
  expect(labels).toEqual(["الجذور", "منتصف الأطوال", "الأطراف", "إطار الوجه"]);
  const rootsResult = outcome.getByRole("region", { name: "نتيجة الجذور" });
  const midResult = outcome.getByRole("region", { name: "نتيجة منتصف الأطوال" });
  const endsResult = outcome.getByRole("region", { name: "نتيجة الأطراف" });
  const faceResult = outcome.getByRole("region", { name: "نتيجة إطار الوجه" });
  await expect(rootsResult.locator(".employee-formula-list")).toBeVisible();
  await expect(rootsResult.locator(".employee-timer-panel")).toHaveCount(1);
  await expect(midResult).toContainText("تحتاج هذه المنطقة إلى استكمال التقييم");
  await expect(endsResult).toContainText("تحتاج هذه المنطقة إلى استشارة");
  await expect(endsResult.locator(".employee-formula-list, .employee-oxidant-weight, .employee-timer-panel")).toHaveCount(0);
  await expect(faceResult).toContainText("تحتاج هذه المنطقة إلى استكمال التقييم");
  await expect(faceResult.locator(".employee-formula-list, .employee-oxidant-weight, .employee-timer-panel")).toHaveCount(0);
  await expect(outcome.getByText("حالة المجموع: جزئي.")).toBeVisible();
  await expect(outcome.getByText("تنفيذ التركيبة والتصدير والطباعة ما زال مغلقاً.")).toBeVisible();
  await expect(page.getByRole("button", { name: /تصدير|طباعة/ })).toHaveCount(0);
  const visibleText = await page.locator("body").innerText();
  for (const token of ["EmployeeInputTrace", "EmployeeInputZoneTrace", "DYE_APPLIED",
    "APPROVED_FOR_FORMULA_EXECUTION", "chemicalRules", "ignoredInputs",
    "OFFICIAL_ELGON_CATALOG", "INTERNAL_ENGINEERING_DECISION"]) {
    expect(visibleText).not.toContain(token);
  }
});


test("Salon Trial: disabled four-zone inputs stay private and retain their own values when re-enabled", async ({ page }) => {
  await page.goto("/tests/e2e/workflow-harness.html");
  await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await page.getByRole("button", { name: "النموذج الحالي" }).click();
  await page.getByRole("button", { name: "المناطق الأربع" }).click();
  const endsToggle = page.getByLabel("تفعيل الأطراف");
  await page.getByLabel("نية خدمة الصبغة - الجذور").selectOption("DYE_LIFT_LOWLIGHT");
  await page.getByLabel("نية خدمة الصبغة - الأطراف").selectOption("DYE_LIFT_LOWLIGHT");
  await page.getByLabel("نوع الخدمة - الأطراف").selectOption("TONER");
  await expect(page.getByLabel("نية خدمة الصبغة - الأطراف")).toHaveCount(0);
  await page.getByLabel("نوع الخدمة - الأطراف").selectOption("DYE");
  await expect(page.getByLabel("نية خدمة الصبغة - الأطراف")).toHaveValue("");
  await expect(page.getByLabel("نية خدمة الصبغة - الجذور")).toHaveValue("DYE_LIFT_LOWLIGHT");
  await page.getByLabel("تاريخ الشعر - الأطراف").selectOption("PREVIOUSLY_COLORED");
  await page.getByLabel("لون الشعر الحالي - الأطراف").selectOption("7/3");
  await expect(endsToggle).toBeChecked();
  await endsToggle.uncheck();
  await page.getByRole("button", { name: "عرض نتيجة المناطق المفعّلة" }).click();
  const outcome = page.getByRole("region", { name: "نتائج المناطق الأربع" });
  await expect(outcome.getByRole("region", { name: "نتيجة الأطراف" })).toHaveCount(0);
  await expect(outcome.getByRole("region", { name: "نتيجة الجذور" })).toBeVisible();
  await expect(outcome.getByText("حالة المجموع: غير متاح.")).toBeVisible();
  await endsToggle.check();
  await expect(page.getByLabel("تاريخ الشعر - الأطراف")).toHaveValue("PREVIOUSLY_COLORED");
  await expect(page.getByLabel("لون الشعر الحالي - الأطراف")).toHaveValue("7/3");
  await expect(page.getByRole("region", { name: "نتائج المناطق الأربع" }).getByRole("region", { name: "نتيجة الأطراف" })).toHaveCount(0);
});


test("Salon Trial: four-zone mode opens by default with roots and ends active only", async ({ page }) => {
  await page.goto("/tests/e2e/workflow-harness.html");
  await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await expect(page.getByRole("button", { name: "المناطق الأربع" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByLabel("تفعيل الجذور")).toBeChecked();
  await expect(page.getByLabel("تفعيل الأطراف")).toBeChecked();
  await expect(page.getByLabel("تفعيل منتصف الأطوال")).not.toBeChecked();
  await expect(page.getByLabel("تفعيل إطار الوجه")).not.toBeChecked();
});

test("Salon Trial: weightless routed zone keeps fractions and makes aggregate partial", async ({ page }) => {
  await page.goto("/tests/e2e/workflow-harness.html");
  await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await page.getByLabel("تاريخ الشعر - الجذور").selectOption("NATURAL");
  await page.getByLabel("لون الشعر الحالي - الجذور").selectOption("5/3");
  await page.getByLabel("المستوى الهدف - الجذور").selectOption("6.5");
  await page.getByLabel("انعكاس الهدف - الجذور").selectOption("/85");
  await page.getByLabel("نية خدمة الصبغة - الجذور").selectOption("DYE_LIFT_LOWLIGHT");
  await page.getByLabel("المسامية - الجذور").selectOption("NORMAL");
  const rootsGrey = page.getByLabel("نسبة الشيب - الجذور");
  await rootsGrey.press("ArrowUp");
  await rootsGrey.press("Home");

  await page.getByLabel("تاريخ الشعر - الأطراف").selectOption("NATURAL");
  await page.getByLabel("لون الشعر الحالي - الأطراف").selectOption("5/3");
  await page.getByLabel("المستوى الهدف - الأطراف").selectOption("6.5");
  await page.getByLabel("انعكاس الهدف - الأطراف").selectOption("/85");
  await page.getByLabel("نية خدمة الصبغة - الأطراف").selectOption("DYE_LIFT_LOWLIGHT");
  await page.getByLabel("المسامية - الأطراف").selectOption("NORMAL");
  await page.getByLabel("وزن صبغة الأطراف (غ)").fill("25");
  const endsGrey = page.getByLabel("نسبة الشيب - الأطراف");
  await endsGrey.press("ArrowUp");
  await endsGrey.press("Home");

  await page.getByRole("button", { name: "عرض نتيجة المناطق المفعّلة" }).click();
  const outcome = page.getByRole("region", { name: "نتائج المناطق الأربع" });
  const roots = outcome.getByRole("region", { name: "نتيجة الجذور" });
  await expect(roots.locator(".employee-formula-list")).toContainText("الوزن غير متاح");
  await expect(roots.locator(".employee-formula-list")).toContainText("/");
  await expect(outcome.getByText("حالة المجموع: جزئي.")).toBeVisible();
  await expect(outcome.getByText("مجموع وزن الصبغة: 25 غ")).toBeVisible();
});

test("Salon Trial: each routed zone timer starts independently", async ({ page }) => {
  await page.goto("/tests/e2e/workflow-harness.html");
  await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  for (const zone of ["الجذور", "الأطراف"]) {
    await page.getByLabel("تاريخ الشعر - " + zone).selectOption("NATURAL");
    await page.getByLabel("لون الشعر الحالي - " + zone).selectOption("5/3");
    await page.getByLabel("المستوى الهدف - " + zone).selectOption("6.5");
    await page.getByLabel("انعكاس الهدف - " + zone).selectOption("/85");
    await page.getByLabel("نية خدمة الصبغة - " + zone).selectOption("DYE_LIFT_LOWLIGHT");
    await page.getByLabel("المسامية - " + zone).selectOption("NORMAL");
    await page.getByLabel("وزن صبغة " + zone + " (غ)").fill("25");
    const grey = page.getByLabel("نسبة الشيب - " + zone);
    await grey.press("ArrowUp");
    await grey.press("Home");
  }
  await page.getByRole("button", { name: "عرض نتيجة المناطق المفعّلة" }).click();
  const roots = page.getByRole("region", { name: "نتيجة الجذور" });
  const ends = page.getByRole("region", { name: "نتيجة الأطراف" });
  await expect(roots.locator(".employee-timer-panel")).toHaveCount(1);
  await expect(ends.locator(".employee-timer-panel")).toHaveCount(1);
  await roots.getByRole("button", { name: "تم وضع الصبغة - الجذور" }).click();
  await expect(roots.getByLabel("حالة مؤقت الجذور")).toHaveText("running");
  await expect(ends.getByLabel("حالة مؤقت الأطراف")).toHaveText("لم يبدأ");
});


test("Salon Trial: four-zone shade family routes roots and offers explicit same-family alternatives for coloured ends", async ({ page }) => {
  await page.goto("/tests/e2e/workflow-harness.html");
  await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await page.getByRole("button", { name: "المناطق الأربع" }).click();

  await page.getByLabel("تاريخ الشعر - الجذور").selectOption("NATURAL");
  await page.getByLabel("لون الشعر الحالي - الجذور").selectOption("5/3");
  await page.getByLabel("المستوى الهدف - الجذور").selectOption("6");
  await page.getByLabel("نية خدمة الصبغة - الجذور").selectOption("DYE_LIFT_LOWLIGHT");
  const rootsGrey = page.getByLabel("نسبة الشيب - الجذور");
  await rootsGrey.press("End");
  await rootsGrey.press("Home");
  await page.getByLabel("الانعكاس المزعج - الجذور").selectOption("NONE");
  await page.getByLabel("المسامية - الجذور").selectOption("NORMAL");
  await page.getByLabel("وزن صبغة الجذور (غ)").fill("30");
  await expect(page.getByLabel("عائلة اللون - الجذور")).toHaveValue("");
  await expect(page.getByLabel("عائلة اللون - الأطراف")).toHaveValue("");
  await page.getByLabel("عائلة اللون - الجذور").selectOption("Golden::/3");
  await expect(page.getByLabel("عائلة اللون - الأطراف")).toHaveValue("");
  await expect(page.getByLabel("عائلة اللون - الجذور")).toHaveValue("Golden::/3");
  await expect(page.getByLabel("ملخص الهدف الرقمي الجذور")).toContainText("6/3");
  await expect(page.getByLabel("المستوى الهدف - الجذور")).toHaveValue("6");
  await expect(page.getByLabel("لون الشعر الحالي - الجذور")).toHaveValue("5/3");
  await expect(page.getByLabel("تاريخ الشعر - الجذور")).toHaveValue("NATURAL");
  await expect(page.getByLabel("نية خدمة الصبغة - الجذور")).toHaveValue("DYE_LIFT_LOWLIGHT");
  await expect(page.getByLabel("وزن صبغة الجذور (غ)")).toHaveValue("30");

  await page.getByLabel("تاريخ الشعر - الأطراف").selectOption("PREVIOUSLY_COLORED");
  await page.getByLabel("لون الشعر الحالي - الأطراف").selectOption("7/3");
  await page.getByLabel("المستوى الهدف - الأطراف").selectOption("8");
  await page.getByLabel("نية خدمة الصبغة - الأطراف").selectOption("DYE_LIFT_LOWLIGHT");
  const endsGrey = page.getByLabel("نسبة الشيب - الأطراف");
  await endsGrey.press("End");
  await endsGrey.press("Home");
  await page.getByLabel("الانعكاس المزعج - الأطراف").selectOption("NONE");
  await page.getByLabel("المسامية - الأطراف").selectOption("NORMAL");
  await page.getByLabel("وزن صبغة الأطراف (غ)").fill("40");
  await page.getByLabel("عائلة اللون - الأطراف").selectOption("Ash::/1");
  await expect(page.getByLabel("عائلة اللون - الجذور")).toHaveValue("Golden::/3");
  await expect(page.getByLabel("عائلة اللون - الأطراف")).toHaveValue("Ash::/1");
  await expect(page.getByLabel("ملخص الهدف الرقمي الأطراف")).toContainText("8/1");
  await expect(page.getByLabel("المستوى الهدف - الأطراف")).toHaveValue("8");
  await expect(page.getByLabel("لون الشعر الحالي - الأطراف")).toHaveValue("7/3");
  await expect(page.getByLabel("تاريخ الشعر - الأطراف")).toHaveValue("PREVIOUSLY_COLORED");
  await expect(page.getByLabel("نية خدمة الصبغة - الأطراف")).toHaveValue("DYE_LIFT_LOWLIGHT");
  await expect(page.getByLabel("وزن صبغة الأطراف (غ)")).toHaveValue("40");

  await page.getByRole("button", { name: "عرض نتيجة المناطق المفعّلة" }).click();
  const roots = page.getByRole("region", { name: "نتيجة الجذور" });
  const ends = page.getByRole("region", { name: "نتيجة الأطراف" });
  await expect(roots.locator(".employee-formula-list")).toHaveCount(1);
  await expect(roots).toContainText("6/3");
  await expect(ends).toContainText("استشارة");
  await expect(ends.getByRole("button", { name: /هدف مساوٍ للمستوى الحالي - الأطراف - 7\/1/ })).toBeVisible();
  await expect(ends.getByRole("button", { name: /هدف أغمق بدرجة - الأطراف - 6\/1/ })).toBeVisible();
  await expect(ends.locator(".employee-formula-list")).toHaveCount(0);
  await expect(ends.getByText(/Developer/)).toHaveCount(0);
  await expect(ends.locator(".employee-timer-panel")).toHaveCount(0);

  await ends.getByRole("button", { name: /هدف أغمق بدرجة - الأطراف - 6\/1/ }).click();
  await expect(page.getByLabel("المستوى الهدف - الأطراف")).toHaveValue("6");
  await expect(page.getByLabel("انعكاس الهدف - الأطراف")).toHaveValue("/1");
  await expect(page.getByLabel("عائلة اللون - الأطراف")).toHaveValue("Ash::/1");
  await expect(page.getByLabel("عائلة اللون - الجذور")).toHaveValue("Golden::/3");
  await expect(page.getByLabel("المستوى الهدف - الجذور")).toHaveValue("6");
  await expect(page.getByLabel("ملخص الهدف الرقمي الجذور")).toContainText("6/3");
  await expect(ends).not.toContainText("استشارة");
  await expect(ends).toContainText("6/1");
  await expect(roots).toContainText("6/3");
  await expect(ends.locator(".employee-formula-list")).toHaveCount(1);
  await expect(ends.locator(".employee-timer-panel")).toHaveCount(1);
  await expect(page.getByText("تنفيذ التركيبة والتصدير والطباعة ما زال مغلقاً.")).toBeVisible();
  await expect(page.getByText(/Trace|Governance|approvedForFormulaExecution|formulaExecutionAllowed/i)).toHaveCount(0);
});


test("Salon Trial: single-zone family selection preserves the numeric target and manual override becomes custom", async ({ page }) => {
  await page.goto("/tests/e2e/workflow-harness.html");
  await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await page.getByRole("button", { name: "النموذج الحالي" }).click();

  await page.getByLabel("تاريخ الشعر").selectOption("NATURAL");
  await page.getByLabel("لون الشعر الحالي").selectOption("5/3");
  await page.getByLabel("المستوى الكسري").selectOption("6");
  await page.getByLabel("عائلة اللون").selectOption("Golden::/3");
  await expect(page.getByLabel("ملخص الهدف الرقمي للمدخل الحالي")).toContainText("6/3");
  await expect(page.getByLabel("المستوى الكسري")).toHaveValue("6");
  await expect(page.getByLabel("لون الشعر الحالي")).toHaveValue("5/3");
  await expect(page.getByLabel("تاريخ الشعر")).toHaveValue("NATURAL");

  await page.getByLabel("الانعكاس من الكتالوج").selectOption("/1");
  await expect(page.getByLabel("ملخص الهدف الرقمي للمدخل الحالي")).toContainText("6/1");
  await expect(page.getByLabel("ملخص الهدف الرقمي للمدخل الحالي")).toContainText("اختيار يدوي");
  await page.getByLabel("عائلة اللون").selectOption("");
  await expect(page.getByLabel("الانعكاس من الكتالوج")).toHaveValue("/1");
  await expect(page.getByLabel("ملخص الهدف الرقمي للمدخل الحالي")).toContainText("6/1");
});


test("Salon Trial: target candidate simulation has its own region and unique accessible labels", async ({ page }) => {
  await page.goto("/tests/e2e/workflow-harness.html");
  await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await page.getByRole("button", { name: "النموذج الحالي" }).click();
  const simulation = page.getByRole("region", { name: "محاكاة الهدف وترتيب المرشحين — منطقة واحدة" });
  await expect(simulation).toBeVisible();
  const uniqueSimulationLabels = [
    "المنطقة المستهدفة في محاكاة الهدف",
    "مستوى الهدف البصري في محاكاة الهدف",
    "الانعكاس الأساسي في محاكاة الهدف",
    "الانعكاس الثاني في محاكاة الهدف (اختياري)",
    "التغبير في محاكاة الهدف (اختياري)",
    "نطاق التشبع في محاكاة الهدف",
    "أؤكد في محاكاة الهدف أن ملف الهدف اختير يدوياً بعد الاستشارة",
    "المستوى الحالي في محاكاة الهدف",
    "حالة الصبغة السابقة في محاكاة الهدف",
    "نسبة الشيب في محاكاة الهدف (اتركيه فارغاً إذا غير معروفة)",
    "المسامية في محاكاة الهدف",
    "مجموع وزن الصبغة في محاكاة الهدف (غ)",
    "قراءات المستوى داخل المنطقة المختارة في محاكاة الهدف (اختياري، مفصولة بفاصلة)",
    "قوة التغبير في محاكاة الهدف (اختياري من 0 إلى 10)",
  ];
  for (const label of uniqueSimulationLabels) {
    await expect(simulation.getByLabel(label)).toHaveCount(1);
    await expect(page.getByLabel(label)).toHaveCount(1);
  }
  await expect(page.getByLabel("تاريخ الشعر")).toHaveCount(1);
  await expect(simulation).toContainText("لا تمثل تكاملاً للمناطق الأربع");
});
