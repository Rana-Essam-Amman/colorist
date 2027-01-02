import { expect, test, type Page } from "@playwright/test";
const tenantId="11111111-1111-4111-8111-111111111111";
const caseId="44444444-4444-4444-8444-444444444444";
const eventId="55555555-5555-4555-8555-555555555555";

async function installShadowApi(page:Page){
  const events:Array<Record<string,unknown>>=[];
  let createdPayload:Record<string,unknown>|null=null;
  await page.route("**/v1/tenants/**",async route=>{
    const request=route.request(),url=new URL(request.url()),path=url.pathname;
    if(path===`/v1/tenants/${tenantId}/shadow-cases`&&request.method()==="POST"){
      createdPayload=request.postDataJSON();
      await route.fulfill({status:201,json:{caseId,eventId,sequence:1,status:"created"}});
      return;
    }
    if(path===`/v1/tenants/${tenantId}/shadow-cases/${caseId}`&&request.method()==="GET"){
      await route.fulfill({status:200,json:{timeline:{case:{caseId,tenantId,status:"ACTIVE"},
        events, current:{created:createdPayload,expertDecision:null,strandResult:null,actualOutcome:null,aborted:false}}}});
      return;
    }
    if(path===`/v1/tenants/${tenantId}/shadow-cases/${caseId}/events`&&request.method()==="POST"){
      const payload=request.postDataJSON();
      events.push(payload);
      await route.fulfill({status:201,json:{caseId,eventId,sequence:events.length+1,status:"created"}});
      return;
    }
    if(path===`/v1/tenants/${tenantId}/shadow-cases/metrics`){
      await route.fulfill({status:200,json:{metrics:{cohort:"REAL_SALON",caseCount:1,
        outcomeCount:events.some(item=>item.eventType==="ACTUAL_OUTCOME_RECORDED")?1:0,
        n:events.some(item=>item.eventType==="ACTUAL_OUTCOME_RECORDED")?1:0,
        meanLevelError:0.1,meanPrimaryReflectionError:0}}});
      return;
    }
    if(path===`/v1/tenants/${tenantId}/shadow-cases`&&request.method()==="GET"){
      await route.fulfill({status:200,json:{cases:[{caseId,status:"ACTIVE",eventCount:events.length+1}]}});
      return;
    }
    await route.fulfill({status:404,json:{error:"not_found"}});
  });
  return {events,readPayload:()=>createdPayload};
}
async function completeShadowInputs(page:Page,includeRange:boolean){
  const shadow=page.locator(".consultation-page").filter({has:page.getByRole("heading",{name:"حالة ظل مستقلة — من التشخيص إلى النتيجة."})});
  for(let i=0;i<4;i+=1){
    await shadow.getByLabel("المستوى الحالي").nth(i).fill("6");
    await shadow.getByLabel("المستوى الطبيعي").nth(i).fill("6");
    await shadow.getByLabel("نسبة الشيب %").nth(i).fill("0");
    await shadow.getByLabel("لون موجود").nth(i).selectOption("NATURAL");
    await shadow.getByLabel("المسامية").nth(i).selectOption("LOW");
    await shadow.getByLabel("المرونة").nth(i).selectOption("GOOD");
    await shadow.getByLabel("التلف").nth(i).selectOption("NONE");
    await shadow.getByLabel("التخطط").nth(i).selectOption("NONE");
    await shadow.getByLabel("مقاومة الشيب").nth(i).selectOption("NO");
    await shadow.getByLabel("الثقة 0–1").nth(i).fill("0.9");
  }
  await shadow.getByLabel("طول الشعر").selectOption("LONG");
  await shadow.getByLabel("سماكة الشعرة").selectOption("MEDIUM");
  await shadow.getByLabel("الكثافة").selectOption("MEDIUM");
  await shadow.getByLabel("حساسية الفروة").selectOption("NONE");
  await shadow.getByLabel("أسابيع منذ آخر خدمة كيميائية").fill("");
  await shadow.getByLabel("التاريخ الكيميائي الكامل — اختاري كل ما ينطبق").selectOption(["NONE"]);
  await shadow.getByLabel("أؤكد تشخيص المناطق الأربع والتاريخ الكيميائي كما أُدخل.").check();
  await shadow.getByLabel("اختبار الحساسية").selectOption("PASSED");
  for(let i=0;i<3;i+=1){
    await shadow.getByLabel("مستوى الهدف").nth(i).fill("6.9");
    await shadow.getByLabel("الانعكاسات (أرقام مفصولة بفواصل)").nth(i).fill("3");
    await shadow.getByLabel("الدفء").nth(i).selectOption("NEUTRAL");
    await shadow.getByLabel("التشبع").nth(i).selectOption("MEDIUM");
    await shadow.getByLabel("التباين").nth(i).selectOption("MEDIUM");
    await shadow.getByLabel("الثقة 0–1").nth(i+4).fill("0.9");
  }
  await shadow.getByLabel("الإضاءة").selectOption("GOOD");
  await shadow.getByLabel("توازن الأبيض").selectOption("RELIABLE");
  await shadow.getByLabel("حدة الصورة").selectOption("GOOD");
  await shadow.getByLabel("تغطية الشعر %").fill("90");
  await shadow.getByLabel("الحجب %").fill("5");
  await shadow.getByLabel("ثقة التقسيم 0–1").fill("0.9");
  await shadow.getByLabel("تقنية التوزيع").selectOption("SOLID");
  await shadow.getByLabel("موضع النمط").selectOption("ALL_OVER");
  await shadow.getByLabel("انتقال اللون").selectOption("SEAMLESS");
  await shadow.getByLabel("ثقة النمط 0–1").fill("0.9");
  if(includeRange){
    await shadow.getByLabel("نطاق عمق الهدف — الحد الأدنى").fill("6.8");
    await shadow.getByLabel("نطاق عمق الهدف — الحد الأعلى").fill("7.0");
  }
  await shadow.getByLabel("أؤكد مصدر الهدف ودرجته وانعكاساته وجودة الملاحظة.").check();
  await shadow.locator("label").filter({hasText:/^الانعكاس الأساسي/}).locator("select").selectOption("GOLD");
  await shadow.getByLabel("شدة الانعكاس الأساسي — من %").fill("50");
  await shadow.getByLabel("شدة الانعكاس الأساسي — إلى %").fill("70");
  await shadow.getByLabel("اللمعان").selectOption("MEDIUM");
  await shadow.getByLabel("السماح بالتفتيح").selectOption("NO");
  await shadow.getByLabel("السماح بالصبغة الدائمة").selectOption("YES");
  await shadow.getByLabel("حالة اختبار الخصلة").selectOption("PASSED");
  await shadow.getByLabel("أقصى وقت معالجة بالدقائق").fill("120");
  await shadow.getByLabel("استراتيجية الشيب").selectOption("NO_COVERAGE");
}
test("salon shadow case gates missing depth, then saves packet and appends learning events",async({page})=>{
  const api=await installShadowApi(page);
  const shadow=page.locator(".consultation-page").filter({has:page.getByRole("heading",{name:"حالة ظل مستقلة — من التشخيص إلى النتيجة."})});
  await page.goto("/tests/e2e/workflow-harness.html");
  await page.getByRole("button",{name:"حالة ظل الخبيرة"}).click();
  await completeShadowInputs(page,false);
  await expect(page.getByRole("heading",{name:"05 · Packet الخبيرة"})).toHaveCount(0);
  await expect(shadow.locator("article")).toHaveCount(0);
  await expect(shadow.getByText(/Blend Score|Joint Score|Developer Score|الفائز|البدائل/)).toHaveCount(0);
  await page.getByLabel("حالة Baseline").selectOption("BLIND_RECORDED");
  await page.getByLabel("مسار الخدمة").selectOption("DIRECT_COLOR");
  await page.getByLabel("هل تستخدم الخدمة مطوراً؟").selectOption("HAS_DEVELOPER");
  await page.getByLabel("حجم المطور Vol").selectOption("20");
  await page.getByLabel("Shade Code").nth(0).fill(["7","43"].join("/"));
  await page.getByLabel("النسبة %").nth(0).fill("50");
  await page.getByLabel("Shade Code").nth(1).fill(["7","82"].join("/"));
  await page.getByLabel("النسبة %").nth(1).fill("50");
  await page.getByLabel("ثقة الخبيرة 1–5").fill("4");
  const baselineResponse=page.waitForResponse(response=>response.url().endsWith("/shadow-cases")&&response.request().method()==="POST");
  await page.getByRole("button",{name:"تسجيل Baseline وقفل التعديل"}).click();
  expect((await baselineResponse).status()).toBe(201);
  await expect(page.getByRole("heading",{name:"05 · Packet الخبيرة"})).toHaveCount(0);
  await expect(shadow.locator("article")).toHaveCount(0);
  await expect(shadow.getByText(/Blend Score|Joint Score|Developer Score|الفائز|البدائل/)).toHaveCount(0);
  await expect(page.getByRole("button",{name:"بناء وكشف Packet بعد Baseline"})).toBeEnabled();
  await page.getByRole("button",{name:"بناء وكشف Packet بعد Baseline"}).click();
  await expect(shadow.locator(".assessment-boundary").filter({hasText:"TARGET_DEPTH_RANGE_ABSENT"})).toBeVisible();
  

  await shadow.getByLabel("نطاق عمق الهدف — الحد الأدنى").fill("7.1");
  await shadow.getByLabel("نطاق عمق الهدف — الحد الأعلى").fill("6.8");
  await page.getByRole("button",{name:"بناء وكشف Packet بعد Baseline"}).click();
  await expect(shadow.locator(".assessment-boundary").filter({hasText:"TARGET_DEPTH_RANGE_INVALID"})).toBeVisible();
  

  await shadow.getByLabel("نطاق عمق الهدف — الحد الأدنى").fill("6.8");
  await shadow.getByLabel("نطاق عمق الهدف — الحد الأعلى").fill("7.0");
  await page.getByRole("button",{name:"بناء وكشف Packet بعد Baseline"}).click();
  await expect(page.getByRole("heading",{name:"05 · Packet الخبيرة"})).toBeVisible();
  await expect(page.getByLabel("قرار الخبيرة")).toHaveValue("");
  await expect(page.getByLabel("نتيجة الخصلة")).toHaveValue("");
  await expect(page.getByRole("button",{name:"تسجيل قرار الخبيرة"})).toBeDisabled();
  await expect(page.getByRole("button",{name:"تسجيل نتيجة الخصلة"})).toBeDisabled();
  expect(api.readPayload()).not.toBeNull();
  const baseline=api.readPayload();
  expect(baseline).toHaveProperty("payload.expertBaseline.mode","BLIND_RECORDED");
  expect(baseline).toHaveProperty("payload.expertBaseline.components");
  expect(api.events[0]).toHaveProperty("eventType","PACKET_REVEALED");
  expect(api.events[0]).toHaveProperty("payload.currentHairDiagnosis.zones.faceFrame");
  expect(api.events[0]).toHaveProperty("payload.currentHairDiagnosis.global.previousChemicalServices");
  expect(api.events[0]).toHaveProperty("payload.expertDecisionContext.targetSummary.targetDepthRange.min",6.8);
  expect(api.events[0]).toHaveProperty("payload.packet.shadowOnly",true);

  await page.getByLabel("قرار الخبيرة").selectOption("ACCEPTED");
  await page.getByRole("button",{name:"تسجيل قرار الخبيرة"}).click();
  await page.getByLabel("نتيجة الخصلة").selectOption("NOT_DONE");
  await page.getByRole("button",{name:"تسجيل نتيجة الخصلة"}).click();
  await shadow.getByLabel("المستوى الفعلي").fill("7");
  await shadow.getByLabel("الانعكاسات الفعلية").fill("3");
  await shadow.getByLabel("وقت المعالجة الفعلي").fill("35");
  await shadow.getByLabel("الأكسجين الفعلي Vol").fill("20");
  await shadow.getByLabel("غرامات الصبغة الفعلية").fill("30");
  await shadow.getByLabel("غرامات الأكسجين الفعلية").fill("30");
  await page.getByRole("button",{name:"تسجيل النتيجة الفعلية وقياس الخطأ"}).click();
  await expect(page.getByText(/meanLevelError/)).toBeVisible();
  expect(api.events.length).toBe(4);
});


test("salon shadow case requires a skip reason and reveals Packet only after the skip event",async({page})=>{
  const api=await installShadowApi(page);
  await page.goto("/tests/e2e/workflow-harness.html");
  await page.getByRole("button",{name:"حالة ظل الخبيرة"}).click();
  await completeShadowInputs(page,true);
  await page.getByLabel("حالة Baseline").selectOption("SKIPPED");
  await expect(page.getByRole("heading",{name:"05 · Packet الخبيرة"})).toHaveCount(0);
  await expect(page.locator(".consultation-page").locator("article")).toHaveCount(0);
  await expect(page.getByText(/Blend Score|Joint Score|Developer Score|الفائز|البدائل/)).toHaveCount(0);
  await page.getByRole("button",{name:"تسجيل Baseline وقفل التعديل"}).click();
  await expect(page.getByRole("alert")).toContainText("اختاري سبب تخطي Baseline");
  expect(api.readPayload()).toBeNull();
  await page.getByLabel("سبب التخطي").selectOption("OTHER");
  const baselineResponse=page.waitForResponse(response=>response.url().endsWith("/shadow-cases")&&response.request().method()==="POST");
  await page.getByRole("button",{name:"تسجيل Baseline وقفل التعديل"}).click();
  expect((await baselineResponse).status()).toBe(201);
  expect(api.readPayload()).toHaveProperty("payload.expertBaseline.mode","SKIPPED");
  expect(api.readPayload()).toHaveProperty("payload.expertBaseline.skipReason","OTHER");
  await expect(page.getByRole("heading",{name:"05 · Packet الخبيرة"})).toHaveCount(0);
  await page.getByRole("button",{name:"بناء وكشف Packet بعد Baseline"}).click();
  await expect(page.getByRole("heading",{name:"05 · Packet الخبيرة"})).toBeVisible();
  expect(api.events[0]).toHaveProperty("eventType","PACKET_REVEALED");
});
