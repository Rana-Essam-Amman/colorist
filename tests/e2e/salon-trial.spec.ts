import { expect, test } from "@playwright/test";

test("Salon Trial: derives the 7/3 to fractional 6.5 reflective grey mix and checks at 35 minutes", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-16T08:00:00.000Z") });
  await page.goto("/tests/e2e/workflow-harness.html");
  await page.getByRole("button", { name: "إدخال الموظفة" }).click();

  await page.getByLabel("تاريخ الشعر").selectOption("NATURAL");
  await page.getByLabel("لون الشعر الحالي").selectOption("7/3");
  await page.getByLabel("المستوى الكسري").selectOption("6.5");
  await page.getByLabel("الانعكاس من الكتالوج").selectOption("/85");

  const greySlider = page.getByLabel("نسبة الشيب من صفر إلى مئة بالمئة");
  await greySlider.press("Home");
  for (let step = 0; step < 30; step += 1) await greySlider.press("ArrowUp");

  await page.getByRole("button", { name: "عادية" }).click();
  await page.getByLabel("الوزن الكلي الذي تحدده الموظفة (غ)").fill("60");
  await page.getByRole("button", { name: "عرض النتيجة" }).click();

  const result = page.locator(".employee-result");
  await expect(result.getByText("DERIVED_FRACTIONAL_LEVEL")).toBeVisible();
  await expect(result.locator(".employee-formula-list li")).toHaveCount(2);
  await expect(result.locator(".employee-formula-list")).toContainText("1/2 · 6/85");
  await expect(result.locator(".employee-formula-list")).toContainText("1/2 · 7/85");
  await expect(result.locator(".employee-formula-list li strong")).toHaveText(["30 غ", "30 غ"]);
  await expect(page.getByText("الأكسجين: 20 Vol، 60 غرام")).toBeVisible();
  await expect(page.getByText("وقت المعالجة: 35-40 دقيقة")).toBeVisible();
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

  await page.getByRole("button", { name: "داي انحط" }).click();
  await expect(audit.getByText(/بدأ المؤقت/)).toBeVisible();
  await expect(page.getByTestId("processing-time")).toHaveText("35:00");

  await page.clock.fastForward(35 * 60 * 1000);
  await expect(page.getByRole("alert").getByText(/Check Please/)).toBeVisible();
  await expect(page.getByTestId("processing-time")).toHaveText("00:00");
  await expect(audit.getByText(/Check Please/)).toBeVisible();

  await page.clock.fastForward(8_000);

  await expect(page.getByRole("alert").getByText("خلص الوقت - اشطفي")).toBeVisible();
  await expect(page.getByTestId("processing-time")).toHaveText("00:00");
  await expect(audit.getByText(/انتهى المؤقت عند 00:00/)).toBeVisible();
  await expect(audit.getByText(/استؤنف المؤقت بعد Check Please/)).toBeVisible();
});



test("Salon Trial: whole-level reflections follow the selected catalog level and clear stale choices", async ({ page }) => {
  await page.goto("/tests/e2e/workflow-harness.html");
  await page.getByRole("button", { name: "إدخال الموظفة" }).click();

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
  await page.getByLabel("الوزن الكلي الذي تحدده الموظفة (غ)").fill("60");
  await page.getByRole("button", { name: "عرض النتيجة" }).click();

  const result = page.locator(".employee-result");
  await expect(result.getByText("DIRECT_MATCH")).toBeVisible();
  await expect(result.locator(".employee-formula-list li")).toHaveCount(1);
  await expect(result.locator(".employee-formula-list")).toContainText("10/17");
  await expect(result.locator(".employee-formula-list li strong")).toHaveText("60 غ");
  await expect(page.getByText("الأكسجين: 20 Vol، 60 غرام")).toBeVisible();
  await expect(page.getByText("وقت المعالجة: 35-40 دقيقة")).toBeVisible();
  await expect(result.getByText("غير معتمدة للتنفيذ الكيميائي")).toBeVisible();
});

test("blocked employee result does not display oxidant weight", async ({ page }) => {
  await page.goto("/tests/e2e/workflow-harness.html");
  await page.getByRole("button", { name: "إدخال الموظفة" }).click();

  await page.getByLabel("تاريخ الشعر").selectOption("NATURAL");
  await page.getByLabel("لون الشعر الحالي").selectOption("7/3");
  await page.getByLabel("المستوى الكسري").selectOption("6.5");
  await page.getByLabel("الانعكاس من الكتالوج").selectOption("/55");

  const greySlider = page.getByLabel("نسبة الشيب من صفر إلى مئة بالمئة");
  await greySlider.press("Home");
  for (let step = 0; step < 41; step += 1) await greySlider.press("ArrowUp");

  await page.getByRole("button", { name: "عالية" }).click();
  await page.getByLabel("الوزن الكلي الذي تحدده الموظفة (غ)").fill("60");
  await page.getByRole("button", { name: "عرض النتيجة" }).click();

  const result = page.locator(".employee-result");
  await expect(result.getByText("BLOCKED - NO VALID DERIVATION", { exact: true })).toBeVisible();
  await expect(result.locator(".employee-oxidant-weight")).toHaveCount(0);
});


test("Salon Trial: hair history is required and a colored lift blocks formula, oxidant, and timer", async ({ page }) => {
  await page.goto("/tests/e2e/workflow-harness.html");
  await page.getByRole("button", { name: "إدخال الموظفة" }).click();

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
  await page.getByLabel("الوزن الكلي الذي تحدده الموظفة (غ)").fill("60");
  await page.getByRole("button", { name: "عرض النتيجة" }).click();

  const result = page.locator(".employee-result");
  await expect(result.getByText("BLOCKED - NO VALID DERIVATION")).toBeVisible();
  await expect(result.getByText("اختيار تاريخ الشعر مطلوب قبل اشتقاق التركيبة.")).toBeVisible();

  await page.getByLabel("تاريخ الشعر").selectOption("PREVIOUSLY_COLORED");
  await page.getByRole("button", { name: "عرض النتيجة" }).click();
  await expect(result.getByText("NEEDS LIGHTENING ASSESSMENT")).toBeVisible();
  await expect(result.getByText("الصبغة ما بتفتح لون موجود. بدها تقييم تفتيح قبل التركيبة.")).toBeVisible();
  await expect(result.locator(".employee-formula-list")).toHaveCount(0);
  await expect(result.locator(".employee-oxidant-weight")).toHaveCount(0);
  await expect(page.getByTestId("processing-timer")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "داي انحط" })).toHaveCount(0);
});


test("Salon Trial: natural three-level lift selects 30 Vol and checks at 40 minutes", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-16T08:00:00.000Z") });
  await page.goto("/tests/e2e/workflow-harness.html");
  await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await page.getByLabel("تاريخ الشعر").selectOption("NATURAL");
  await page.getByLabel("لون الشعر الحالي").selectOption("4/3");
  await page.getByLabel("المستوى الكسري").selectOption("7");
  await page.getByLabel("الانعكاس من الكتالوج").selectOption("/85");
  const greySlider = page.getByLabel("نسبة الشيب من صفر إلى مئة بالمئة");
  await greySlider.press("ArrowUp");
  await greySlider.press("Home");
  await page.getByRole("button", { name: "عادية" }).click();
  await page.getByLabel("الوزن الكلي الذي تحدده الموظفة (غ)").fill("60");
  await page.getByRole("button", { name: "عرض النتيجة" }).click();

  await expect(page.getByText("الأكسجين: 30 Vol، 60 غرام")).toBeVisible();
  await expect(page.getByText("وقت المعالجة: 40-45 دقيقة")).toBeVisible();
  await page.getByRole("button", { name: "داي انحط" }).click();
  await expect(page.getByTestId("processing-time")).toHaveText("40:00");
  await page.clock.fastForward(39 * 60 * 1000);
  await expect(page.getByRole("alert").getByText(/Check Please/)).toHaveCount(0);
  await expect(page.getByTestId("processing-time")).toHaveText("01:00");
  await page.clock.fastForward(1 * 60 * 1000);
  await expect(page.getByRole("alert").getByText(/Check Please/)).toBeVisible();
  await expect(page.getByTestId("processing-time")).toHaveText("00:00");
});

test("Salon Trial: repigmentation assessment hides oxidant, processing time, and timer", async ({ page }) => {
  await page.goto("/tests/e2e/workflow-harness.html");
  await page.getByRole("button", { name: "إدخال الموظفة" }).click();
  await page.getByLabel("تاريخ الشعر").selectOption("NATURAL");
  await page.getByLabel("لون الشعر الحالي").selectOption("9");
  await page.getByLabel("المستوى الكسري").selectOption("6");
  await page.getByLabel("الانعكاس من الكتالوج").selectOption("/85");
  const greySlider = page.getByLabel("نسبة الشيب من صفر إلى مئة بالمئة");
  await greySlider.press("ArrowUp");
  await greySlider.press("Home");
  await page.getByRole("button", { name: "عادية" }).click();
  await page.getByLabel("الوزن الكلي الذي تحدده الموظفة (غ)").fill("60");
  await page.getByRole("button", { name: "عرض النتيجة" }).click();

  await expect(page.locator(".employee-result").getByText("NEEDS REPIGMENTATION ASSESSMENT")).toBeVisible();
  await expect(page.locator(".employee-oxidant-weight")).toHaveCount(0);
  await expect(page.locator(".employee-processing-time")).toHaveCount(0);
  await expect(page.getByTestId("processing-timer")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "داي انحط" })).toHaveCount(0);
});
