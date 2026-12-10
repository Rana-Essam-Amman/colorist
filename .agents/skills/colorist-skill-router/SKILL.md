---
name: colorist-skill-router
description: Route natural-language Arabic or English Colorist requests to the smallest correct set of available numbered skills and educational-only overlays, enforce dependencies and availability, and prevent chemical or operational actions from bypassing evidence gates.
---

# Colorist Skill Router

**Skill status:** REVIEW_REQUIRED  
**Scope:** Skill 36 — natural-language intent routing across the available numbered skill map and approved un-numbered educational overlays.  
**Execution status:** Routing and orchestration only. The router is not a source of product, chemical, medical, or engineering facts and cannot override any selected skill's gates.

## 1. Mission

The user should be able to describe the task naturally in Arabic or English without memorizing skill names.

The router must:
- understand the user's requested outcome, not just match keywords;
- select the smallest sufficient skill set;
- load the selected skill's exact repository file before acting;
- preserve dependencies, prerequisites, and stop conditions;
- state when a required skill is missing, unmerged, or unverified;
- ask one concise clarification only when ambiguity changes the correct route or makes an action unsafe;
- return the answer in the user's language, normally Arabic when the user speaks Arabic.

The router must never invent a skill, claim a missing skill exists, execute a chemical rule from memory, or treat a route decision as approval.

## 2. Authority and precedence

Apply these authorities in order:
1. Explicit user request and approved product decisions.
2. Repository AGENTS.md and applicable security / architecture / API contracts.
3. The selected skill's instructions and its dependencies.
4. Current source evidence, tests, and exact repository state.
5. The router's intent classification.

The router is only a dispatcher. It cannot:
- change manufacturer evidence status;
- approve a product, ratio, developer, timing, dose, formula, or chemical procedure;
- bypass allergy, safety, diagnosis, source-verification, or lab gates;
- turn UNKNOWN / BLOCKED into a recommendation;
- authorize migrations, deployments, publication, payments, external messages, or destructive operations;
- merge PRs or claim CI is green without exact current evidence.

If two instructions conflict, stop the affected path and report the conflict. Do not select whichever skill is more permissive.

## 3. Numbered skill registry

The numbered map is an index, not proof that every skill is present or runnable. Before invocation, resolve each skill against the exact current main tree and read its SKILL.md.

| No. | Skill name | Repository path | Availability rule |
|---:|---|---|---|
| 1 | elgon-color-science | .agents/skills/elgon-color-science/SKILL.md | Present on current main; load the complete file before use. Identity/numbering remains provisional under AWR-015 |
| 2 | elgon-formula-validation | .agents/skills/elgon-formula-validation/SKILL.md | Present on current main; load the complete file before use. Identity/numbering remains provisional under AWR-015 |
| 3 | colorist-engineering | .agents/skills/colorist-engineering/SKILL.md | Present on current main; load the complete file before use. Identity/numbering remains provisional under AWR-015 |
| 4 | colorist-ui-design | .agents/skills/colorist-ui-design/SKILL.md | Load from current main |
| 5 | colorist-platform-architecture | .agents/skills/colorist-platform-architecture/SKILL.md | Load from current main |
| 6 | colorist-backend-platform | .agents/skills/colorist-backend-platform/SKILL.md | Load from current main |
| 7 | colorist-identity-access | .agents/skills/colorist-identity-access/SKILL.md | Load from current main |
| 8 | colorist-api-contracts | .agents/skills/colorist-api-contracts/SKILL.md | Load from current main |
| 9 | colorist-mobile-runtime | .agents/skills/colorist-mobile-runtime/SKILL.md | Load from current main |
| 10 | colorist-android-release-engineering | .agents/skills/colorist-android-release-engineering/SKILL.md | Load from current main |
| 11 | colorist-ios-release-engineering | .agents/skills/colorist-ios-release-engineering/SKILL.md | Load from current main |
| 12 | colorist-qa-release | .agents/skills/colorist-qa-release/SKILL.md | Load from current main |
| 13 | colorist-security-privacy | .agents/skills/colorist-security-privacy/SKILL.md | Load from current main |
| 14 | colorist-observability-ops | .agents/skills/colorist-observability-ops/SKILL.md | Load from current main |
| 15 | colorist-design-system | .agents/skills/colorist-design-system/SKILL.md | Load from current main |
| 16 | colorist-data-lifecycle | .agents/skills/colorist-data-lifecycle/SKILL.md | Load from current main |
| 17 | colorist-learning-governance | .agents/skills/colorist-learning-governance/SKILL.md | Load from current main |
| 18 | colorist-tenant-workspace | .agents/skills/colorist-tenant-workspace/SKILL.md | Load from current main |
| 19 | colorist-formula-engine | .agents/skills/colorist-formula-engine/SKILL.md | Load from current main |
| 20 | colorist-consultation-workflow | .agents/skills/colorist-consultation-workflow/SKILL.md | Load from current main |
| 21 | colorist-client-history | .agents/skills/colorist-client-history/SKILL.md | Load from current main |
| 22 | colorist-salon-operations | .agents/skills/colorist-salon-operations/SKILL.md | Load from current main |
| 23 | colorist-payments-billing | .agents/skills/colorist-payments-billing/SKILL.md | Load from current main |
| 24 | colorist-notifications | .agents/skills/colorist-notifications/SKILL.md | Load from current main |
| 25 | colorist-integrations | .agents/skills/colorist-integrations/SKILL.md | Load from current main |
| 26 | elgon-product-intelligence | .agents/skills/elgon-product-intelligence/SKILL.md | Present in main after PR #163 merge |
| 27 | elgon-source-verification | .agents/skills/elgon-source-verification/SKILL.md | Route only after its PR is merged and file is present on main |
| 28 | color-science-fundamentals | .agents/skills/color-science-fundamentals/SKILL.md | Route only after its PR is merged and file is present on main |
| 29 | hair-diagnosis-science | .agents/skills/hair-diagnosis-science/SKILL.md | Route only after its PR is merged and file is present on main |
| 30 | underlying-pigment-mapping | .agents/skills/underlying-pigment-mapping/SKILL.md | Route only after its PR is merged and file is present on main |
| 31 | formula-math-engine | .agents/skills/formula-math-engine/SKILL.md | Route only after its PR is merged and file is present on main |
| 32 | developer-oxidant-logic | .agents/skills/developer-oxidant-logic/SKILL.md | Route only after its PR is merged and file is present on main |
| 33 | grey-coverage-rules | .agents/skills/grey-coverage-rules/SKILL.md | Route only after its PR is merged and file is present on main |
| 34 | chemical-safety-boundaries | .agents/skills/chemical-safety-boundaries/SKILL.md | Route only after its PR is merged and file is present on main |
| 35 | lab-validation-protocol | .agents/skills/lab-validation-protocol/SKILL.md | Route only after its PR is merged and file is present on main |
| 37 | root-melt-education | .agents/skills/root-melt-education/SKILL.md | Educational-only overlay; never routes to calculation or execution |
| 38 | band-correction-double-toning-education | .agents/skills/band-correction-double-toning-education/SKILL.md | Educational-only overlay; all values and sequences are non-executable and pending exact Elgon confirmation |

### Educational-only reel overlays (un-numbered)

These four files are separate educational overlays. They are intentionally **not assigned new skill numbers** and do not alter the historical numbered registry.

| Educational intent | Skill name | Repository path | Availability rule |
|---|---|---|---|
| Colour wheel, complementary hues, general colour-theory explanations and reel terminology | colorist-reel-color-theory-education | .agents/skills/colorist-reel-color-theory-education/SKILL.md | Load only when present on current main; read the complete file before use |
| Grey-related reel claims, grey correction concepts and visual balancing examples | colorist-reel-grey-correction-education | .agents/skills/colorist-reel-grey-correction-education/SKILL.md | Load only when present on current main; read the complete file before use |
| Brown/red colour-mixture claims and the reel's arithmetic-average illustration | colorist-reel-brown-red-education | .agents/skills/colorist-reel-brown-red-education/SKILL.md | Load only when present on current main; read the complete file before use |
| CMY neutralisation, three-primary concepts, warm-neutral versus cool-grey distinctions, reciprocal red/green claims, and the staged correction/toner claim | colorist-reel-cmy-neutralization-education | .agents/skills/colorist-reel-cmy-neutralization-education/SKILL.md | Load only when present on current main; read the complete file before use |

These four reel overlays are documentation/education routes only and remain unnumbered. Their presence does not make them executable rules, manufacturer sources, or approved technical knowledge.

### Additional available skills (un-numbered)

| Intent | Skill name | Repository path | Availability rule |
|---|---|---|---|
| Educational explanation of application order, filler/repigmentation concepts, maintenance intervals, and the four learning journeys | colorist-application-maintenance-education | .agents/skills/colorist-application-maintenance-education/SKILL.md | Educational-only; `ADOPTED_WORKING_RULE — PENDING ELGON CONFIRMATION`; no recommendations, reminders, formulas, or execution |
| Investigate and safely reproduce a reported platform or chemical-intelligence defect | colorist-bug-investigation | .agents/skills/colorist-bug-investigation/SKILL.md | Load for defect investigations; synthetic data only; chemical-intelligence changes remain UNKNOWN/BLOCKED without required evidence and review |
| Inspect or implement runtime formula-trace integrity and AWR-linked trace contracts | colorist-formula-trace | .agents/skills/colorist-formula-trace/SKILL.md | Trace-integrity governance only; does not approve formulas or execution and preserves protected AWR calculations and the false execution gate |

Resolve each path against the exact current main tree and read the complete file before use. These entries do not add numbered skills or authorize chemical execution.

The repository's first three historical foundation PRs are known and merged, but they are **not agent skills** and contain no `SKILL.md` files:
- PR #1 (merged 2026-11-28): engineering/product/Elgon safety foundation; added `docs/ARCHITECTURE.md`, `docs/ELGON_ACCEPTANCE.md`, `docs/PRODUCT_VISION.md`, `docs/SAFETY_POLICY.md`, and `docs/SOURCES.md`. Reference: https://github.com/Rana-Essam-Amman/colorist/pull/1
- PR #2 (merged 2026-11-28): deterministic domain core and initial tests; added integer-milligram formula arithmetic, rule provenance, safety decision logic, tests, and the original CI workflow. Reference: https://github.com/Rana-Essam-Amman/colorist/pull/2
- PR #3 (merged 2026-11-28): Elgon Italy catalog foundation; added the catalog manifest, import protocol, chart audit, and JSON Schema. Reference: https://github.com/Rana-Essam-Amman/colorist/pull/3

The first three historical foundation PRs are repository-history references only; do not equate PR #1, #2, or #3 with the numbered skill identities. The user has adopted the following provisional identity mapping under AWR-015, based on COLORIST-SYSTEM.md from the project's founding period and founding conversations: 1 = elgon-color-science, 2 = elgon-formula-validation, 3 = colorist-engineering. This mapping remains an ADOPTED_WORKING_RULE; it is not proof that the final authoritative 1–36 list has been recovered.

The exact SKILL.md files for skills 1–3 are now present on current main at the paths recorded in the numbered registry. Their file availability is confirmed; their historical numbering remains provisional under AWR-015. Load the complete current-main file before invoking each one. The final authoritative 1–36 list remains pending; do not infer or renumber other skills from this correction.

Skills 27–35 may exist on open PR branches before merge. A PR branch is not the same as a skill available on main. The router must not claim those skills are installed or invoke them from an unmerged PR unless the user explicitly authorizes a branch-scoped review task.

---
name: colorist-skill-router
description: Route natural-language Arabic or English Colorist requests to the smallest correct set of available numbered skills and educational-only overlays, enforce dependencies and availability, and prevent chemical or operational actions from bypassing evidence gates.
---

# Colorist Skill Router

**Skill status:** REVIEW_REQUIRED  
**Scope:** Skill 36 — natural-language intent routing across the available numbered skill map and approved un-numbered educational overlays.  
**Execution status:** Routing and orchestration only. The router is not a source of product, chemical, medical, or engineering facts and cannot override any selected skill's gates.

## Additional un-numbered educational overlay

| Intent | Skill name | Repository path | Availability rule |
|---|---|---|---|
| Educational discussion of the seven user-supplied reel claims about grey blending, shade-number averaging, warm-reflection examples, -00 notation, level-based visual balancing, and dimensional mixtures | colorist-mixing-development-education | .agents/skills/colorist-mixing-development-education/SKILL.md | Educational-only; every claim remains `ADOPTED_WORKING_RULE — PENDING ELGON CONFIRMATION`; execution and calculation are prohibited |

### Mixing-development education routing

- For a request to explain or review the seven specific reel claims recorded in `colorist-mixing-development-education`, load that exact file from current `main` and use it as an educational-only overlay.
- Do not load it for general formula calculation, product selection, grey diagnosis, developer selection, or practical application.
- Never use its codes, arithmetic, percentages, ratios, Vol references, or example timing as inputs to V2, `formula-math-engine`, developer/oxidant logic, grey-coverage logic, diagnosis, product selection, Formula Trace, work orders, export, or print.
- If the user asks what to mix or apply to a client, leave the educational route and follow the full applicable chemical dependency chain. Missing evidence or approval returns `UNKNOWN / BLOCKED`; this overlay cannot satisfy a chemical prerequisite.
- Preserve the closed catalog only: Elgon Moda & Styling; Elgon Oxi-Cream 10/20/30/40 Vol; `BLEACH_GREEN_STRONG`, `BLEACH_PURPLE_ANTI_YELLOW`, and `BLEACH_GREEN_CLAY`. No 60 Vol and no other brand/product line.
- Keep `approved_for_formula_execution = false`.

## 4. Intent classification

Classify every request using these dimensions:
- requested outcome: explain, find, design, implement, diagnose, calculate, review, test, release, operate, or change data;
- subject: salon workflow, client record, product/catalogue, colour science, diagnosis, formula, safety, platform, mobile, UI, payment, integration, or operations;
- action risk: informational, reversible, external side effect, sensitive-data access, chemical/safety risk, or destructive;
- required evidence and dependencies;
- exact skill availability on current main.

Do not route from a single keyword. For example:
- "لون أحمر" could mean a colour-theory explanation, a shade search, a diagnosis, or a formula request; classify the requested outcome.
- "احسبلي" may be ordinary arithmetic or a chemical formula calculation; determine the operands and domain.
- "شغّل" may mean open a screen, execute a service workflow, deploy, or apply a chemical procedure; do not assume.

## 5. Routing priority

Apply high-risk routing before ordinary topic routing.

### 5.1 Safety-first override

If the user reports a reaction, allergy, scalp concern, unsafe mixture, damaged hair, unknown chemical history, or asks whether a proposed formula is dangerous:
1. select skill 34 first;
2. if skill 34 is not available on main, stop and state it is unavailable;
3. do not generate or calculate a formula;
4. preserve the explicit safety BLOCKED state;
5. route to medical/professional referral only within the selected skill's guidance.

### 5.2 Chemical formula request

For a request to create, change, validate, or calculate an Elgon formula, use this dependency order:
1. skill 34 — safety stop screen;
2. skill 29 — diagnosis and zone evidence;
3. skill 26 — exact product identity and official Elgon source discovery;
4. skill 27 — manufacturer + scientific dual-source verification;
5. skill 28 — colour-science concepts, if relevant;
6. skill 30 — underlying pigment evidence, if lightening/neutralisation is involved;
7. skill 32 — exact oxidant applicability;
8. skill 33 — grey coverage, if grey hair is involved;
9. skill 31 — arithmetic only after all inputs are approved;
10. skill 35 — strand/lab validation and professional review.

Skip only a genuinely irrelevant dependency, and record why. Never skip safety, diagnosis, source verification, or lab/professional approval for a chemical procedure.

If any required skill or evidence is unavailable, stop that formula path and return UNKNOWN / BLOCKED. Do not continue to arithmetic or produce a partial recipe.

### 5.3 Product and source requests
- Elgon product list, shade identity, product number, family, source catalogue: skill 26.
- Verify a chemical or technical claim: skill 27.
- Ask about general colour-science fundamentals that are not specifically asking what a supplied reel claims: skill 28. For the specific reel-based colour-wheel/complementary-hue examples, use the educational overlay in section 5.5.
- Ask to diagnose hair, natural level, porosity, grey distribution, or history: skill 29.
- Ask what pigment is exposed at a given lift level: skill 30; if no exact mapping is verified, return UNKNOWN / BLOCKED.
- Ask for a numeric mixture calculation: skill 31 only after approved inputs exist.
- Ask which developer/oxidant to use: skill 32.
- Ask about general grey-coverage rules, Natural/N fractions, or pre-pigmentation outside the third-party reel claims: skill 33. For the specific grey-correction reel claims, use the educational overlay in section 5.5.
- Ask if a mixture or service is safe: skill 34 first.
- Ask whether a proposed result is proven on a strand: skill 35.

### 5.4 Root Melt educational overlay
- Root Melt concept explanation after lightening, when the user asks for educational context: skill 37 — `root-melt-education`.
- Skill 37 is an educational-only overlay above the chemical decision system. It is not a formula skill and must not feed any value into formula math, developer logic, formula traces, work orders, export, or print.
- If the user asks to perform, calculate, or authorize a Root Melt, do not use skill 37 as a chemical approval path. Route through the full chemical safety/diagnosis/source-verification/formula/lab dependency chain; missing Elgon evidence returns UNKNOWN / BLOCKED.
- Skill 37's working values remain PENDING ELGON CONFIRMATION and execution-prohibited. Do not infer Chroma/developer compatibility.

### 5.5 Reel education routing — explanation only

Classify by the user's requested explanation, not by a colour word in isolation:
- Specific reel-based colour-wheel/complementary-colour examples, reflection terminology, and shade-code terminology claims from the educational reels: load `colorist-reel-color-theory-education`.
- Grey-focused educational claims, grey-correction concepts, and the reel's grey/undertone examples: load `colorist-reel-grey-correction-education`.
- Brown/red colour-mixture claims and the arithmetic-average illustration that appears in that reel: load `colorist-reel-brown-red-education`. The arithmetic illustration is explanation of the reel's numbers only; it is not a route to salon shade averaging or formula math.
- CMY model, three-primary neutral concepts, warm-neutral versus cool-grey distinctions, reciprocal red/green claims, or the staged correction/oxidative-toner reel claim: load `colorist-reel-cmy-neutralization-education`.
- For a request explicitly comparing two of these topics, load only the relevant two overlays. Do not load all four by default. If a single concept is shared, select the overlay whose stated scope best matches the user's question and use a second overlay only when the user asks for the comparison.

These overlays are educational descriptions of third-party reel claims, not scientific proof or Elgon manufacturer instructions. Preserve each file's `ADOPTED_WORKING_RULE — PENDING ELGON CONFIRMATION` status. Use "يعادل بصرياً" or "يخفف الانعكاس"; do not say "يلغي الصبغة".

**Hard boundary for every reel overlay:**
- Never use its claims, examples, codes, numbers, arithmetic, or terminology as inputs to V2, formula-math-engine, developer/oxidant logic, diagnosis, product selection, formula traces, work orders, export, or print.
- Never convert an educational example into a dose, ratio, quantity, developer choice, processing time, application sequence, or recommendation for a client.
- If the user asks what to apply, mix, calculate, recommend, or execute on hair, leave the educational route and follow the full applicable chemical safety/diagnosis/product/source-verification/formula/lab dependency chain. Missing evidence or required skills means UNKNOWN / BLOCKED; the educational overlay cannot satisfy a missing dependency or approve execution.
- Preserve the closed catalog only: Elgon Moda & Styling; Elgon Oxi-Cream 10/20/30/40 Vol; `BLEACH_GREEN_STRONG`, `BLEACH_PURPLE_ANTI_YELLOW`, and `BLEACH_GREEN_CLAY`. This list does not establish compatibility with any reel claim. Do not add 60 Vol or another brand/product line.
- Keep `approved_for_formula_execution = false`. These overlays cannot change that gate.

### 5.6 Platform and product engineering
- UI screen/component/interaction: skill 4, with skill 15 when shared design tokens/system are affected.
- Architecture/platform decision: skill 5.
- Backend, database, storage, jobs, backup: skill 6.
- Authentication, membership, permissions, RLS: skill 7.
- HTTP/API contract: skill 8.
- PWA/mobile runtime: skill 9.
- Android artifact/release: skill 10.
- iOS artifact/release: skill 11.
- QA, acceptance, release readiness: skill 12.
- Privacy/security/data protection: skill 13.
- Monitoring/alerts/incidents/operations: skill 14.
- Data lifecycle/retention/deletion: skill 16.
- Learning/consent/cohort/quality governance: skill 17.
- Salon tenant/workspace: skill 18.
- Consultation creation/flow: skill 20.
- Client history: skill 21.
- Salon scheduling/operations: skill 22.
- Payments/subscriptions/billing: skill 23.
- Notifications: skill 24.
- External integrations: skill 25.
- Skill 19 is the existing formula-engine governance skill; do not confuse it with skill 31, which is the bounded arithmetic engine. A formula request must still follow the chemical dependency chain above.

### 5.7 Additional registered skill routing

- Band-correction, C-Base/double-toning, and toner-weighting explanations: load skill 38, `band-correction-double-toning-education`, for education only. Do not route it to formula math, product selection, application instructions, or execution.
- Application-order, filler/repigmentation, maintenance-interval, or its educational-journey questions: load `colorist-application-maintenance-education` for read-only education only. Do not create recommendations, reminders, timers, formulas, or work orders from its working claims.
- A reported platform or chemical-intelligence defect: load `colorist-bug-investigation`; classify the defect before proposing a fix, use synthetic data only, and block unsupported chemical-intelligence changes.
- A request to inspect or implement trace integrity, AWR-linked trace serialization, or trace CI evidence: load `colorist-formula-trace`. This skill governs trace integrity only; it does not authorize formula generation, change protected AWR calculations, or enable execution.

Resolve each selected file from current main and read it completely before acting. These routes do not change the chemical dependency order or any execution gate.

## 6. Route result contract

Before execution, create an internal route record with:
- routeId;
- user request summary in the user's language;
- primary skill number/name/path;
- supporting skills in execution order;
- why each skill is required;
- exact main SHA and skill-file availability;
- missing skills and prerequisites;
- risk classification;
- permitted action;
- prohibited action;
- clarification required, if any.

Return a concise user-facing route summary only when useful. Do not burden the user with internal routing metadata for simple informational requests.

If a selected skill is absent:
- status = SKILL_NOT_FOUND;
- action = BLOCKED;
- do not guess an alternative;
- state the exact missing skill name and what repository evidence is needed.

If a skill is present only on an unmerged PR branch:
- status = PR_NOT_MERGED;
- action = BLOCKED_FOR_MAIN_EXECUTION;
- preserve its PR reference for review;
- do not claim it is part of main.

## 7. Clarification rules

Ask one direct question only when:
- two routes are materially different and the request does not reveal the intended outcome;
- the target product line or market changes a chemical instruction;
- a proposed action has an external side effect and authorization is unclear;
- required diagnosis detail changes whether a chemical action must stop.

Do not ask the user to remember skill names, technical source identifiers, or internal route numbers. Ask in natural Arabic/English about the intended outcome.

If the safe route is obvious, proceed without clarification. If safety evidence is missing, do not ask the user to supply a guessed technical value; return UNKNOWN / BLOCKED.

## 8. Failure and fallback behaviour

The router must fail closed for the selected risky action and fail open for unrelated platform functionality:
- missing Elgon chemistry blocks formula generation only;
- consultation, diagnosis capture, navigation, and unrelated salon workflows remain available;
- a missing skill must not crash the platform;
- never silently route a blocked chemical request to a generic assistant answer;
- never use a learned salon outcome to overwrite manufacturer rules;
- never treat a prior PR as merged without checking current main;
- never treat a successful route as successful execution.

For missing chemical data, the formula UI must remain disabled and show exactly:
"غير متوفرة - بانتظار بيانات Elgon الرسمية"

For a confirmed safety block, use exactly:
"هاي التركيبة خطرة - BLOCKED"

## 9. Required tests

For future executable router implementation, test:
- Arabic and English paraphrases of the same intent resolve to the same skill;
- the same keyword in different user intents does not force the same route;
- simple informational requests do not load unrelated skills;
- multi-skill formula routing respects the dependency order;
- safety concern routes to skill 34 before formula or arithmetic;
- skill 31 cannot run before the formula prerequisites pass;
- skills 1–3 retain their AWR-015 provisional identities and resolve to the exact current-main SKILL.md paths in the registry; if any file later disappears from main, return SKILL_NOT_FOUND / BLOCKED rather than inventing a path;
- skills 27–35 on unmerged branches return PR_NOT_MERGED and are not represented as available on main;
- each of the four un-numbered reel overlays is selected for its stated educational intent in Arabic and English;
- the four additional registered skills (38 and the three un-numbered entries) resolve to their exact current-main paths and preserve their documented non-execution boundaries;
- Skill 38 is selected only for educational band-correction, C-Base/double-toning, or toner-weighting explanations and never for formula or application instructions;
- the application/maintenance education overlay, bug-investigation workflow, and formula-trace governance skill are routed only for their documented intents and remain isolated from unsupported chemical execution;
- overlapping colour terms are disambiguated by requested outcome and topic, not by a single keyword;
- a request to compare two reel topics loads only those two relevant overlays;
- a practical formula/correction request never stops at an educational overlay and still requires the complete chemical dependency chain;
- a PR merge or new main SHA triggers fresh skill availability resolution;
- ambiguous requests ask one focused clarification;
- missing chemical data disables formula action but leaves unrelated workflows available;
- no route result can authorize deployment, migration, payment, external message, data deletion, or chemical execution;
- all outputs preserve the exact Arabic safety/unavailable messages.

This documentation-only PR does not implement a runtime router or execute these routing tests. Runtime integration, natural-language evaluation, and end-to-end routing remain NOT_TESTED.

## 10. Repository authorities

Always re-read the exact current main revision of:
- AGENTS.md
- .agents/skills/colorist-platform-architecture/SKILL.md
- .agents/skills/colorist-backend-platform/SKILL.md
- .agents/skills/colorist-identity-access/SKILL.md
- .agents/skills/colorist-api-contracts/SKILL.md
- .agents/skills/colorist-qa-release/SKILL.md
- .agents/skills/elgon-product-intelligence/SKILL.md
- each selected skill file and its referenced policies.

The router does not replace the repository's existing AGENTS.md contract or skill-specific safety instructions.

## 11. Non-goals

This skill does not:
- create a chatbot UI or change the app navigation;
- add an LLM provider, embeddings, vector database, paid API, or external runtime dependency;
- implement autonomous chemical decision-making;
- make all skills execute for every request;
- auto-merge PRs or deploy code;
- declare missing skills installed;
- approve any product or chemical claim.

It only selects, sequences, and gates the existing skill instructions based on the user's natural-language request.
