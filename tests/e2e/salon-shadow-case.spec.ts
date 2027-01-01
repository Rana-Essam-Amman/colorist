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
      createdPayload=request.postDataJSON() as Record<string,unknown>;
      await route.fulfill({status:201,json:{caseId,eventId,sequence:1,status:"created"}});
      return;
    }
    if(path===`/v1/tenants/${tenantId}/shadow-cases/${caseId}`&&request.method()==="GET"){
      await route.fulfill({status:200,json:{timeline:{case:{caseId,tenantId,status:"ACTIVE"},
        events, current:{created:createdPayload,expertDecision:null,strandResult:null,actualOutcome:null,aborted:false}}}});
      return;
    }
    if(path===`/v1/tenants/${tenantId}/shadow-cases/${caseId}/events`&&request.method()==="POST"){
      const payload=request.postDataJSON() as Record<string,unknown>;
      events.push(payload);
      await route.fulfill({status:201,json:{caseId,eventId,sequence:events.length+1,status:"created"}});
      return;
    }
    if(path===`/v1/tenants/${tenantId}/shadow-cases/metrics`){
      await route.fulfill({status:200,json:{metrics:{cohort:"REAL_SALON",caseCount:1,
        outcomeCount:events.some(item=>item.eventType==="ACTUAL_OUTCOME_RECORDED")?1:0,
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
  for(let i=0;i<4;i+=1){
    await page.getByLabel("المستوى الحالي").nth(i).fill("6");
    await page.getByLabel("المستوى الطبيعي").nth(i).fill("6");
    await page.getByLabel("نسبة الشيب %").nth(i).fill("0");
    await page.getByLabel("لون موجود").nth(i).selectOption("NATURAL");
    await page.getByLabel("المسامية").nth(i).selectOption("LOW");
    await page.getByLabel("المرونة").nth(i).selectOption("GOOD");
    await page.getByLabel("التلف").nth(i).selectOption("NONE");
    await page.getByLabel("التخطط").nth(i).selectOption("NONE");
    await page.getByLabel("مقاومة الشيب").nth(i).selectOption("NO");
    await page.getByLabel("الثقة 0–1").nth(i).fill("0.9");
  }
  await page.getByLabel("طول الشعر").selectOption("LONG");
  await page.getByLabel("سماكة الشعرة").selectOption("MEDIUM");
  await page.getByLabel("الكثافة").selectOption("MEDIUM");
  await page.getByLabel("حساسية الفروة").selectOption("NONE");
  await page.getByLabel("أسابيع منذ آخر خدمة كيميائية").fill("");
  await page.getByLabel("التاريخ الكيميائي الكامل — اختاري كل ما ينطبق").selectOption(["NONE"]);
  await page.getByLabel("أؤكد تشخيص المناطق الأربع والتاريخ الكيميائي كما أُدخل.").check();
  await page.getByLabel("اختبار الحساسية").selectOption("PASSED");
  for(let i=0;i<3;i+=1){
    await page.getByLabel("مستوى الهدف").nth(i).fill("6.9");
    await page.getByLabel("الانعكاسات (أرقام مفصولة بفواصل)").nth(i).fill("3");
    await page.getByLabel("الدفء").nth(i).selectOption("NEUTRAL");
    await page.getByLabel("التشبع").nth(i).selectOption("MEDIUM");
    await page.getByLabel("التباين").nth(i).selectOption("MEDIUM");
    await page.getByLabel("الثقة 0–1").nth(i+4).fill("0.9");
  }
  await page.getByLabel("الإضاءة").selectOption("GOOD");
  await page.getByLabel("توازن الأبيض").selectOption("RELIABLE");
  await page.getByLabel("حدة الصورة").selectOption("GOOD");
  await page.getByLabel("تغطية الشعر %").fill("90");
  await page.getByLabel("الحجب %").fill("5");
  await page.getByLabel("ثقة التقسيم 0–1").fill("0.9");
  await page.getByLabel("تقنية التوزيع").selectOption("SOLID");
  await page.getByLabel("موضع النمط").selectOption("ALL_OVER");
  await page.getByLabel("انتقال اللون").selectOption("SEAMLESS");
  await page.getByLabel("ثقة النمط 0–1").fill("0.9");
  if(includeRange){
    await page.getByLabel("نطاق عمق الهدف — الحد الأدنى").fill("6.8");
    await page.getByLabel("نطاق عمق الهدف — الحد الأعلى").fill("7.0");
  }
  await page.getByLabel("أؤكد مصدر الهدف ودرجته وانعكاساته وجودة الملاحظة.").check();
  await page.getByLabel("الانعكاس الأساسي").selectOption("GOLD");
  await page.getByLabel("شدة الانعكاس الأساسي — من %").fill("50");
  await page.getByLabel("شدة الانعكاس الأساسي — إلى %").fill("70");
  await page.getByLabel("اللمعان").selectOption("MEDIUM");
  await page.getByLabel("السماح بالتفتيح").selectOption("NO");
  await page.getByLabel("السماح بالصبغة الدائمة").selectOption("YES");
  await page.getByLabel("حالة اختبار الخصلة").selectOption("PASSED");
  await page.getByLabel("أقصى وقت معالجة بالدقائق").fill("120");
  await page.getByLabel("استراتيجية الشيب").selectOption("NO_COVERAGE");
}
test("salon shadow case gates missing depth, then saves packet and appends learning events",async({page})=>{
  const api=await installShadowApi(page);
  await page.goto("/tests/e2e/workflow-harness.html");
  await page.getByRole("button",{name:"حالة ظل الخبيرة"}).click();
  await completeShadowInputs(page,false);
  await page.getByRole("button",{name:"بناء Packet ظل"}).click();
  await expect(page.getByText(/TARGET DEPTH RANGE ABSENT|TARGET_DEPTH_RANGE_ABSENT/)).toBeVisible();
  await expect(page.getByRole("button",{name:"حفظ حالة الظل"})).toBeDisabled();

  await page.getByLabel("نطاق عمق الهدف — الحد الأدنى").fill("7.1");
  await page.getByLabel("نطاق عمق الهدف — الحد الأعلى").fill("6.8");
  await page.getByRole("button",{name:"بناء Packet ظل"}).click();
  await expect(page.getByText("TARGET_DEPTH_RANGE_INVALID")).toBeVisible();
  await expect(page.getByRole("button",{name:"حفظ حالة الظل"})).toBeDisabled();

  await page.getByLabel("نطاق عمق الهدف — الحد الأدنى").fill("6.8");
  await page.getByLabel("نطاق عمق الهدف — الحد الأعلى").fill("7.0");
  await page.getByRole("button",{name:"بناء Packet ظل"}).click();
  await expect(page.getByRole("heading",{name:"04 · Packet الخبيرة"})).toBeVisible();
  await expect(page.getByRole("button",{name:"حفظ حالة الظل"})).toBeEnabled();
  const createResponse=page.waitForResponse(response=>response.url().endsWith("/shadow-cases")&&response.request().method()==="POST");
  await page.getByRole("button",{name:"حفظ حالة الظل"}).click();
  expect((await createResponse).status()).toBe(201);
  expect(api.readPayload()).not.toBeNull();
  const payload=api.readPayload();
  expect(payload).toHaveProperty("currentHairDiagnosis.zones.faceFrame");
  expect(payload).toHaveProperty("currentHairDiagnosis.global.previousChemicalServices");
  expect(payload).toHaveProperty("expertDecisionContext.targetSummary.targetDepthRange.min",6.8);
  expect(payload).toHaveProperty("packet.shadowOnly",true);

  await page.getByRole("button",{name:"تسجيل قرار الخبيرة"}).click();
  await page.getByRole("button",{name:"تسجيل نتيجة الخصلة"}).click();
  await page.getByLabel("المستوى الفعلي").fill("7");
  await page.getByLabel("الانعكاسات الفعلية").fill("3");
  await page.getByLabel("وقت المعالجة الفعلي").fill("35");
  await page.getByLabel("الأكسجين الفعلي Vol").fill("20");
  await page.getByLabel("غرامات الصبغة الفعلية").fill("30");
  await page.getByLabel("غرامات الأكسجين الفعلية").fill("30");
  await page.getByRole("button",{name:"تسجيل النتيجة الفعلية وقياس الخطأ"}).click();
  await expect(page.getByText(/meanLevelError/)).toBeVisible();
  expect(api.events.length).toBe(3);
});
