---
name: colorist-ui-design
description: Design and review Colorist's Arabic-first salon workspace with a distinctive luxury color-atelier identity, fast one-handed staff workflows, accessible mobile interactions, and calm, truthful presentation of approved, warning, and blocked states. Use whenever creating, changing, or reviewing Colorist screens, components, design tokens, interaction patterns, or UI copy.
---

# Colorist UI Design

## Mission

Make Colorist feel like a premium professional color studio's working tool: calm, tactile, precise, feminine without being stereotypically pink, and fast enough for a stylist using a phone while standing between clients.

The interface must feel intentionally art-directed for hair-color professionals—not like a generic SaaS dashboard, developer console, AI demo, or template marketplace.

This skill governs presentation and interaction only. It does not create, calculate, validate, approve, or change hair-color formulas, manufacturer rules, chemical decisions, safety decisions, permissions, or backend states. Present authoritative domain results faithfully; never invent missing values or soften a real safety restriction.

## Authority and scope

Before design work:

1. Read the repository's `AGENTS.md`.
2. Read `COLORIST-SYSTEM.md` when it exists in the checked-out revision. It is the product-level design and behavior authority; do not silently override it.
3. Read the relevant parts of `docs/PRODUCT_VISION.md`, `docs/PWA_PRODUCT_ARCHITECTURE.md`, and the actual screen/component/style files being changed.
4. Preserve established product, API, accessibility, privacy, and safety contracts. Do not design a UI that implies a capability is live when the backend or product gate says it is disabled.
5. If a referenced authority file is absent, mark that dependency as not verified and avoid inventing its contents.

Current product context to preserve when applicable:

- Arabic-first, RTL-aware responsive PWA; mobile first, with tablet and desktop support.
- The user is a salon professional, not a software operator.
- The workflow is client → consultation/diagnosis → service goal and feasibility → staged plan/review → staff work order → outcome capture.
- Client records and salon workspaces are private. Do not reveal tenant, consent, authorization, evidence-registry, API, database, or internal engine details in client-facing copy.
- Formula generation and chemical execution must be shown as unavailable unless the approved product contracts explicitly enable them.
- No sensitive consultation data may be silently persisted in browser storage or service-worker caches.

## Design direction: Professional Color Atelier

Think of a refined hair-color atelier: deep botanical tones, mineral neutrals, restrained metal accents, real hair texture, editorial photography, and precise typography. The result should feel like a premium salon instrument—not a beauty-advertising landing page and not a developer dashboard.

### Color system

Extend existing Colorist tokens before introducing new ones. The current implementation already establishes a useful base:

| Role | Existing reference | Usage |
|---|---|---|
| Deep atelier green | `#172B28` | Main navigation, strong brand surfaces |
| Forest surface | `#1B332E` | Occasional hero or high-priority panel |
| Mineral background | `#F5F4EF` | Main application canvas |
| Porcelain surface | `#FFFEFA` | Forms and raised work surfaces |
| Champagne | `#D7BD8B` | Small premium accent and primary action |
| Muted botanical | `#68816D` | Positive/complete state, used with text |
| Rosewood | `#A87561` | Secondary emphasis, never the only warning cue |
| Ink text | `#24312E` | Primary readable text |

These values are a starting point grounded in the existing stylesheet, not permission to recolor every component. Check contrast for each foreground/background pairing before use.

Rules:

- Use the deep green and mineral neutral as the stable visual frame; reserve champagne for selected actions and meaningful emphasis.
- Use accents sparingly. A premium interface is not a screen covered in gold.
- Keep status colors semantically distinct from brand colors. Do not use the brand accent to imply success, warning, or danger.
- Avoid the familiar purple-to-blue AI gradient, electric blue/purple accents, neon glows, rainbow gradients, and arbitrary pastel palettes.
- Do not automatically choose the now-common generated-design combination of cream + high-contrast serif + terracotta. A warm neutral can be appropriate, but only when supported by the actual brand and composition.
- Never rely on color alone to communicate a state; pair color with a clear label, icon or shape, and concise explanation.
- Do not use low-contrast gold text for small labels or body copy.

### Typography

- Arabic is the primary language. Select an Arabic-capable UI family with clear letterforms and reliable weights; IBM Plex Sans Arabic is a strong candidate. Keep Noto Sans Arabic or a tested system Arabic font in the fallback stack.
- Keep Latin product names, IDs, and numerals legible. If the existing Manrope usage is retained for Latin/numerals, use it consistently rather than mixing many unrelated families.
- Prefer one coherent UI family, with at most one complementary family for a genuinely distinct display role.
- Do not choose a decorative serif simply to signal luxury. Readability and a distinctive Arabic rhythm matter more.
- Use a deliberate type scale: clear page title, section title, field label, body, helper text, and numeric value. Do not shrink operational information into tiny metadata.
- Use sentence case. Avoid repeated all-caps eyebrow labels, decorative micro-labels, arbitrary letter spacing, and typographic emphasis on one random word.
- Allow Arabic text to wrap naturally. Do not clip diacritics, descenders, numerals, or mixed-direction strings. Test RTL and long translated labels at real phone widths.

### Space, surfaces, and composition

- Use a consistent 4/8-point spacing rhythm and a small set of surface treatments.
- Establish hierarchy through alignment, grouping, typography, and selective contrast—not by putting every item in a rounded card.
- Use a few intentional shapes: a strong navigation rail on wide layouts, clean form sections, subtle separators, and one clear primary action.
- Vary component treatment according to meaning. A client identity header, a diagnosis group, a warning, and a formula summary should not all look like identical cards.
- Use shadows only where elevation communicates a real layer. Prefer quiet borders and surface contrast over repeated soft shadows.
- Avoid excessive corner radii, glassmorphism, floating blobs, decorative orbit graphics, and gradient backgrounds unless a specific approved brand concept requires them.
- Keep dense professional information aligned and scannable. Do not create large empty hero panels that push the actual work below the fold.

### Photography and visual assets

- Use real, high-quality salon photography, actual hair texture, real color results, and product photography only when the salon owns or is licensed to use the assets and has the required consent.
- Prefer close, well-lit hair details and authentic before/after comparisons over generic smiling-model stock photography.
- Never fabricate client photos, before/after outcomes, salon testimonials, product packaging, or color results.
- Do not use AI-generated faces or hair outcomes as evidence of real service results.
- When no real image is available, use a deliberate neutral placeholder, a labeled swatch, or a simple structural illustration. Never leave an unexplained empty image card.
- Preserve image aspect ratio, crop intentionally, and provide useful alt text where the image carries information.

## Anti-patterns: prohibited defaults and professional alternatives

| Avoid | Why it reads as generic or harms use | Professional alternative |
|---|---|---|
| Purple/blue gradients, neon glows, rainbow accents | Familiar generic AI/SaaS visual language; unrelated to the salon craft | Use the Color Atelier palette with one restrained, purposeful accent |
| The same rounded rectangle for every section | Erases hierarchy and makes every screen look like a component demo | Use distinct structures: editorial header, compact field groups, timeline rows, status panel, and action footer |
| Repeated identical buttons for every action | Makes primary and secondary actions compete | One primary action per view; secondary outline/text action; destructive action clearly separated |
| Empty cards with only a title or icon | Adds visual weight without helping the stylist | Show the missing state, why it is empty, and one useful next action—or remove the container |
| Generic icon rows, emoji, or arbitrary Unicode symbols | Inconsistent visual language and ambiguous meaning | Use the repository's consistent icon set; pair unfamiliar icons with visible labels |
| Decorative charts, fake metrics, invented percentages, demo counts | Damages trust and makes the app feel fabricated | Show verified data only; otherwise use an honest empty state with a clear explanation |
| Generic SaaS dashboard template | Makes a salon workflow look like a developer/admin tool | Organize around today's clients, active consultation, service progress, and follow-up |
| Tiny all-caps labels and dense metadata | Hard to read while standing and often decorative | Arabic sentence-case labels with adequate size, contrast, and clear grouping |
| Stock photos unrelated to hair work | Breaks authenticity and weakens trust | Licensed salon imagery, real hair close-ups, or honest neutral placeholders |
| Unlabeled icon-only controls | Forces guessing and increases errors | Visible short label; icon-only only for universally understood actions with accessible name and tooltip where appropriate |
| Hover-only actions or desktop-first menus | Fails on touch devices | Touch-first controls with visible states and no hover dependency |
| Long onboarding paragraphs and tooltips for basic tasks | Interrupts service work | Short inline instructions at the moment of need; progressive disclosure for detail |
| Decorative animation on every card or screen | Feels templated and wastes attention | Motion only for meaningful state change, confirmation, or expansion; respect reduced motion |
| Red full-screen alerts for every issue | Creates unnecessary alarm and desensitizes staff | Contextual, severity-calibrated warning with reason and next action |
| Technical system terms shown to clients | Exposes implementation details and confuses the service conversation | Translate to calm, truthful salon language while keeping precise staff guidance in the professional workspace |

Do not replace one generic style with another. The anti-pattern list is a review lens, not a new visual template.

## Staff experience: standing, one hand, fast

Design for a stylist who may be standing, holding a phone in one hand, wearing gloves, working under bright salon lighting, and switching attention between the client and the screen.

### Interaction rules

- Design mobile first. The most frequent action must be reachable without stretching or changing grip.
- Use a bottom action area for the primary next step on long mobile forms; account for device safe areas and do not cover the last field.
- Aim for at least 48 × 48 CSS px touch areas on the PWA where practical. Respect platform guidance as well: Apple recommends 44 × 44 pt hit targets; Android recommends 48 × 48 dp. WCAG 2.2 AA sets a 24 × 24 CSS px minimum with defined exceptions; that is a compliance floor, not the preferred target for salon use.
- Leave enough separation between neighboring destructive and non-destructive controls. Never place “Cancel” directly beside “Confirm” without adequate spacing and clear distinction.
- Keep primary actions visible and predictable. The same action must keep the same verb throughout the flow.
- Avoid drag-only interactions, precision gestures, hover-only affordances, and tiny dropdown arrows. Provide tap alternatives.
- Avoid horizontal scrolling for core forms. Use a single readable column on phones and responsive grouping on larger screens.
- Use progressive disclosure: show the few fields needed now; reveal advanced detail only when relevant.
- Group related fields by the salon's language and the actual service sequence. Do not make the stylist remember a previous screen to understand the current one.
- Use short labels and concise helper text. Do not require reading a long explanation before the next action.
- Preserve input values when moving between steps unless the user explicitly resets them. Clearly show when a reset will discard work.
- Do not auto-submit on selection. Give a clear review step before consequential actions.
- Make the current client, service, and workflow stage persistently identifiable without repeating a large header on every screen.
- Keep loading, saving, retry, disabled, and offline states visible. Never imply that a server-backed action succeeded before confirmation.
- Do not introduce localStorage, IndexedDB, service-worker caching, or offline persistence for sensitive client/consultation/formula data without a separately approved privacy and security design.

### Screen patterns

1. **Today / workspace:** show the next useful action, active appointments or cases only when real data exists, and a compact route into new consultation. Avoid fake KPI cards.
2. **Client search and profile:** prioritize fast search, clear identity confirmation, relevant service history, and consent-aware information. Keep private details out of shared or public surfaces.
3. **Consultation:** use short, logically grouped sections with clear progress. Ask only what is needed for the current service. Keep the client's goal and the current assessment context visible.
4. **Assessment and feasibility:** summarize what is known, what remains unknown, and the next required professional step. Do not turn uncertainty into a confident green approval.
5. **Plan / formula review:** display only values and statuses returned by the authoritative domain/API contract. Keep zone, stage, source, version, units, and review state legible. Never calculate or infer missing values in the UI.
6. **Staff work order:** when the product gate enables it, present the approved sequence as a practical checklist with one clear current step. Do not imply execution is enabled when it is not.
7. **Outcome capture:** make actual result, timing, deviations, and follow-up easy to record without turning the screen into a long survey. Clearly distinguish planned values from observed values.
8. **History:** use a readable chronological timeline with service date, service type, and outcome summary. Do not show cross-salon data or expose internal learning eligibility.

## Presenting approved formulas, warnings, and BLOCKED states

The UI must be calm without hiding risk. A professional must understand the true status; a client should receive an honest explanation in plain salon language, not internal system terminology.

### Approved formula presentation

Only show an approved formula as approved when the authoritative domain/API response explicitly carries that approval and the required evidence/provenance is available.

A formula review surface should present, when supplied by the approved contract:

- Clear status label and what that status permits.
- Client/service context without unnecessary personal data.
- Separate zone/stage grouping where the domain result provides it.
- Exact ingredient, quantity, unit, ratio, developer, application order, and timing only when those exact values are supplied by the approved source contract.
- Source/evidence reference, applicable catalog/rule version, and review/provenance information.
- A concise distinction between “reviewed/approved” and “ready for execution” if those are separate states.

Do not bury the formula in a decorative card. Use a structured work surface with aligned labels and values, clear units, and a visible source trail. Do not infer missing values, silently round quantities, or replace unknown data with examples. If the product gate is off, show that the feature is not available; do not render a plausible-looking sample formula.

### Warning presentation

- Use an inline or adjacent warning panel tied to the exact field, zone, or decision it affects.
- State: what needs attention, why it matters in plain language, and what the stylist should do next.
- Use a restrained amber/ochre treatment for caution; reserve strong red for genuinely urgent or high-severity states.
- Do not use color as the only signal. Include a text label and a meaningful icon/shape.
- Keep warnings visible until resolved or explicitly acknowledged where the workflow requires acknowledgement.
- Never suppress or rewrite a safety warning to make the screen look more luxurious.

Example staff copy:
- “مطلوب فحص إضافي قبل اعتماد الخطة.”
- “المعلومات الحالية لا تكفي لاعتماد هذه الخطوة.”
- “راجعي الملاحظة المحددة ثم أعيدي التقييم.”

### BLOCKED presentation

Treat BLOCKED as a real product state, not a visual theme.

For staff:
- Use a clear but calm status such as “لا يمكن اعتماد الخطة حالياً” or “يتطلب مراجعة المختصة”.
- Explain the actionable reason at the level the professional needs, without exposing internal error codes, table names, policy implementation, prompts, model names, or backend internals.
- State the next permitted action, such as completing a required assessment, reviewing a source, or escalating to the responsible professional.
- Disable the prohibited action and explain why. Do not leave an apparently active button that fails after tapping.
- Do not provide a bypass, hidden override, or “continue anyway” action unless the product contract explicitly authorizes it.

For the client-facing explanation:
- Do not show the raw word “BLOCKED”, internal risk codes, evidence-registry status, or system architecture.
- Use truthful, non-alarming language such as: “نحتاج إلى تقييم إضافي قبل تحديد الخدمة المناسبة.”
- If the professional has determined that the service should not proceed today, say so plainly and respectfully: “لن ننفذ هذه الخدمة اليوم حفاظاً على سلامة الشعر وفروة الرأس.”
- Do not imply the service is safe, approved, or merely delayed when it has actually been refused.

Never hide the real state from the responsible professional in order to protect the visual design.

## Salon software references: what to learn, what not to copy

Use real salon products as workflow references, not as permission to clone their visual identity.

### Fresha

Official product material documents a cross-device calendar, appointment management, client profiles with forms/notes/patch-test information, team permissions, checkout, and online booking. Learn from:

- Keeping appointment and client context close together.
- Making client history and relevant notes available at the point of service.
- Treating scheduling, client records, and checkout as connected operational tasks.

Do not copy its branding, marketplace look, or feature density wholesale.

Reference: https://www.fresha.com/for-business/features

### GlossGenius

Official product material documents client profiles, before/after imagery, color recipes, service history, booking websites, reminders, and salon management workflows. Learn from:

- Treating the client profile as a service memory, not merely a contact record.
- Making before/after images and color-service history useful at the next visit.
- Keeping booking and rebooking friction low.

Do not copy its booking-site templates, marketing claims, or promotional styling wholesale.

References:
- https://glossgenius.com/overview
- https://glossgenius.com/customers/hair-salon-software
- https://glossgenius.com/client-management

### Reference interpretation rule

For each borrowed pattern, record the user problem it solves and adapt it to Colorist's Arabic-first, one-handed, professional color workflow. Never claim that a competitor feature is implemented in Colorist merely because it appears in a reference product.

## Accessibility and responsive quality bar

Use WCAG 2.2 AA as the web baseline and the native platform guidance as additional usability guidance.

- Normal text contrast: at least 4.5:1; large text: at least 3:1.
- Never use color alone to convey status.
- Touch targets should be generous; prefer 48 × 48 CSS px for frequent mobile actions.
- Support keyboard focus and visible focus indicators.
- Preserve text resizing and avoid fixed-height containers that clip Arabic text.
- Respect reduced-motion preferences.
- Use semantic controls and accessible names. Icon-only controls require an accessible name.
- Ensure forms have persistent labels, clear required/optional state, and actionable validation messages.
- Test long Arabic labels, mixed Arabic/Latin strings, numerals, and RTL/LTR direction.
- Check at narrow phone widths, common Android devices, tablet, and desktop. No horizontal overflow in core workflows.

Primary references:
- WCAG 2.2: https://www.w3.org/TR/WCAG22/
- WCAG target size minimum: https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum
- WCAG contrast minimum: https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html
- Apple UI design tips: https://developer.apple.com/design/tips/
- Android accessibility guidance: https://developer.android.com/guide/topics/ui/accessibility/apps

## Design workflow for every UI task

1. **Inspect:** read the governing docs, existing tokens, target components, routes, API/domain contracts, and relevant tests. Capture the current baseline before proposing a redesign.
2. **Define:** write a short design brief: user, task, device/context, primary action, risk level, and the one distinctive visual idea.
3. **Plan:** specify palette roles, typography, spacing, navigation, component hierarchy, and all required states before coding.
4. **Challenge the plan:** compare it against the anti-pattern table. If it looks like a generic AI/SaaS template, revise it before implementation.
5. **Design the states:** include normal, loading, empty, validation, warning, blocked, disabled, success, and offline/unavailable states as applicable.
6. **Implement narrowly:** follow existing React/TypeScript/Vite conventions and reuse existing components/tokens where appropriate. Do not refactor unrelated screens.
7. **Verify:** test RTL, mobile one-handed reach, keyboard access, focus, contrast, text wrapping, safe areas, loading/error states, and the real data boundary.
8. **Report:** list screens changed, design decisions, evidence, tests/checks, limitations, and any unverified requirements.

## Acceptance checklist

A UI change is not ready until all applicable checks pass:

- [ ] The screen looks and reads like a professional salon tool, not a generic AI/SaaS template.
- [ ] The design follows `COLORIST-SYSTEM.md` when that file is present and preserves existing product contracts.
- [ ] Arabic-first RTL layout works at mobile, tablet, and desktop widths.
- [ ] The primary task can be completed quickly with one hand and without reading long instructions.
- [ ] Frequent touch controls have generous hit areas and safe spacing.
- [ ] Button hierarchy is intentional; there is no forest of identical CTAs.
- [ ] Empty states explain the situation and provide a relevant next action—or are omitted.
- [ ] Real data is distinguished from sample, unavailable, or pending data.
- [ ] Approved, warning, blocked, disabled, and unavailable states are truthful and visually distinct.
- [ ] Client-facing copy does not expose internal system details or conceal a genuine safety decision.
- [ ] No formula value, approval, safety conclusion, or execution capability is invented by the UI.
- [ ] Contrast, focus, labels, text resizing, reduced motion, and keyboard access are checked.
- [ ] No sensitive data is silently cached or persisted outside the approved architecture.
- [ ] The final diff is limited to the requested UI scope and verified with fresh evidence.

## Expected output from an agent using this skill

For a design/implementation task, return:

1. A concise design direction and token summary.
2. The screen/flow structure and primary action hierarchy.
3. The normal and edge states being handled.
4. A brief explanation of how the design avoids generic AI patterns.
5. Accessibility and mobile one-handed verification results.
6. Files changed, tests run, evidence, limitations, and unresolved decisions.

Do not claim a visual audit, screenshot review, accessibility pass, or runtime test unless it was actually performed.
