---
name: colorist-design-system
description: Govern Colorist's 2027 visual language, design tokens, typography, components, interaction states, RTL/LTR behavior, accessibility, and anti-generic-AI visual quality. Use before creating or changing shared styles, tokens, components, visual patterns, or product screens.
---

# Colorist Design System

**Skill status:** REVIEW_REQUIRED

## 1. Mission

Create one coherent, durable design language for Colorist: a premium professional color-atelier workspace that feels art-directed, trustworthy, calm, tactile, precise, and unmistakably designed for salon work.

The system must not look like a generic AI-generated interface, generic SaaS admin template, dashboard kit, or decorative beauty landing page. It must support real salon tasks on phones first, then tablets and desktop, with Arabic RTL as a first-class experience and English LTR where supported.

This skill governs presentation and interaction. It does not decide hair-color science, formula values, product compatibility, safety, permissions, consent, or backend truth. UI must faithfully present authoritative states and must never make unavailable capabilities look active.

## 2. Authority and evidence rules

Every material design decision requires:
1. **Authority:** current repository brand/design/product requirements, approved design decision, applicable accessibility standard, or official browser/platform documentation.
2. **Verification:** inspection and testing on the exact component/build, including contrast, responsive behavior, RTL/LTR, interaction, and representative salon tasks.

If either side is missing, mark the decision **UNKNOWN** and the affected design choice **BLOCKED**. Do not invent a brand palette, logo, font license, component contract, interaction state, or user preference. Record the missing source, impact, owner, and unblock condition.

A design skill is not a design token implementation. A screenshot is not proof of accessibility, interaction quality, responsive behavior, or correct application state.

## 3. Mandatory source inspection

Before any design-system work:

1. Record exact repository, base SHA, head SHA, and changed files.
2. Read `AGENTS.md`, `COLORIST-SYSTEM.md` when present, `docs/PWA_PRODUCT_ARCHITECTURE.md`, and the current `.agents/skills/colorist-ui-design/SKILL.md`.
3. Inspect the actual source of truth: global CSS, Tailwind configuration, theme variables, typography imports, icon package, component primitives, page layouts, PWA manifest/theme color, and existing screenshots/tests.
4. Identify the exact design tokens already implemented. Do not assume values in a document remain current if the stylesheet differs.
5. Inspect current Arabic/Latin font files, loading strategy, fallback stack, subset coverage, weights, license, and network behavior.
6. Read installed design/engineering skills and current W3C accessibility guidance. Use official documentation rather than AI-generated design advice as the authority.
7. Record conflicts between the written direction and shipped source; do not silently create a second design system.

### Existing Colorist visual direction

The existing `colorist-ui-design` skill records the following palette as a starting point grounded in the stylesheet it inspected:

| Semantic direction | Existing reference | Intended use |
|---|---|---|
| Deep atelier green | `#172B28` | Main navigation / strong brand surface |
| Forest surface | `#1B332E` | Occasional high-priority panel |
| Mineral background | `#F5F4EF` | Main application canvas |
| Porcelain surface | `#FFFEFA` | Forms / raised work surfaces |
| Champagne | `#D7BD8B` | Restrained accent / selected action |
| Muted botanical | `#68816D` | Positive state with explicit text |
| Rosewood | `#A87561` | Secondary emphasis, not sole warning cue |
| Ink text | `#24312E` | Primary readable text |

These are **historical source references, not an instruction to hardcode or blindly reuse them**. Re-read the current CSS and calculate every actual foreground/background contrast pairing before adoption. If the current source or approved brand direction differs, current approved source wins; record the conflict.

Existing typography direction:
- Arabic-first UI with a clear Arabic-capable family; IBM Plex Sans Arabic is an identified candidate, not an automatically approved font.
- Noto Sans Arabic or a tested system Arabic font is a possible fallback.
- Manrope is an existing Latin/numeral candidate where the current implementation confirms it.
- Do not download, bundle, or use a font until its source, license, weight coverage, performance, and current usage are verified.

## 4. Design-system architecture

### 4.1 One source of truth

Maintain a single authoritative token layer for:
- Color roles.
- Typography families, weights, sizes, line heights, and letter spacing.
- Spacing and layout rhythm.
- Borders, radii, elevation, and focus treatment.
- Breakpoints and responsive layout rules.
- Motion durations/easing and reduced-motion behavior.
- Component state semantics.
- Icon sizing and stroke conventions.

Use the repository's existing CSS custom properties/Tailwind configuration/component conventions where possible. Do not add a competing theme object, parallel palette, or one-off hardcoded values that bypass the token layer.

A token must have:
- Stable name.
- Semantic role (not just a color name or hex value).
- Value and units.
- Usage constraints.
- Theme/contrast behavior if applicable.
- Source/approval reference.
- Tests or verification method.

Prefer semantic names such as `--color-surface-canvas`, `--color-text-primary`, `--color-action-primary`, `--space-control-gap`, and `--type-body-size` over names that encode one screen or one hex value. Use the actual project naming convention if it is already established.

### 4.2 Token layers

Keep these layers separate:
1. **Reference tokens:** raw approved palette, type family, spacing scale, and base dimensions.
2. **Semantic tokens:** text, surface, border, action, focus, selected, success, warning, danger, disabled, and overlay roles.
3. **Component tokens:** only where a component needs a justified variant or density override.
4. **Screen composition:** layout decisions built from tokens; do not introduce new global colors or spacing values at page level.

Do not turn every component into a token. Promote a value only when reuse, semantic meaning, or controlled theming justifies it.

### 4.3 Themes

- Support the currently approved theme only. Do not add dark mode, seasonal themes, tenant-brand theming, or user-selectable palettes without an explicit product decision.
- If a second theme is later approved, semantic tokens must map to it; component code must not contain direct palette values.
- Test PWA manifest/browser theme-color consistency with the actual supported theme.

## 5. Visual identity: 2027 Colorist

### 5.1 Art direction

The intended visual character is a professional color atelier:
- Restrained botanical and mineral palette grounded in the approved brand.
- Calm editorial hierarchy and precise typography.
- Tactile but understated surfaces.
- Authentic hair texture and real product context where licensed.
- Clear operational information, visible provenance, and honest states.
- High craft without decorative excess.

The visual identity should emerge from composition, typography, spacing, photography, and interaction—not from applying a gradient, serif font, metallic color, or rounded cards everywhere.

### 5.2 Anti-generic-AI rules

Do not use as default:
- Purple/blue gradient washes, neon glow, rainbow gradients, or synthetic "AI" sparkles.
- Glassmorphism, gratuitous blur, floating blobs, orbit diagrams, or decorative animated backgrounds.
- Generic dashboard grids, fabricated KPI tiles, placeholder charts, fake counts, or invented percentages.
- Repeated identical rounded cards for every content group.
- Generic stock faces or AI-generated hair/client images presented as real salon work.
- Overused cream + display-serif + terracotta combination without actual brand approval.
- Excessive all-caps eyebrow labels, tiny microcopy, arbitrary letter spacing, and decorative labels with no task value.
- Arbitrary emoji/Unicode iconography, inconsistent icon families, or unlabeled icon-only controls.
- Hover-only interactions or desktop-first navigation.
- Empty hero panels that push the working task below the fold.
- Decorative animation on every control or card.

The prohibition is not a new rigid template. Review the visual result in context; avoid replacing one generic pattern with another.

### 5.3 Authenticity and trust

- Use real salon/product/hair imagery only with documented rights and required subject consent.
- Never fabricate client photos, before/after results, testimonials, product packaging, brand marks, or technical outcomes.
- If no approved image exists, use a deliberate neutral placeholder, labelled swatch, or structural illustration.
- Never imply that an AI-generated image is an actual customer outcome.
- Never fabricate charts, metrics, review scores, completion percentages, or business performance.
- Keep manufacturer and product identity accurate; use official assets only where their use is permitted.

## 6. Color and semantic state system

### 6.1 Semantic roles

Define tokens for:
- Canvas, elevated surface, inverse surface.
- Primary, secondary, muted, inverse, and disabled text.
- Default, hover, pressed, selected, and disabled controls.
- Default, subtle, and strong borders.
- Focus ring.
- Success, warning, danger, and informational states.
- Scrim/overlay and selection indicators.

Do not use the brand accent as a substitute for semantic success/warning/danger. A semantic status must include text and/or icon/shape; color alone never communicates the meaning.

### 6.2 Contrast and color verification

- Meet WCAG 2.2 AA contrast requirements for text and non-text UI components where applicable.
- Normal text: at least 4.5:1; large text: at least 3:1.
- UI component boundaries and meaningful graphical objects: at least 3:1 against adjacent colors where required.
- Do not use pale champagne/gold for small body text or low-contrast labels.
- Test text, icons, borders, focus indicators, disabled/selected states, error states, and overlays—not just the default page background.
- Check color-blindness and grayscale comprehension; state must remain understandable without color.
- Automated contrast tooling is a screening step; verify rendered combinations and opacity/overlay effects.

If a required pairing fails, adjust the token mapping or component treatment; do not weaken the accessibility criterion.

## 7. Typography and multilingual behavior

- Arabic is the default language and must be designed, not merely mirrored.
- Use one coherent UI type family where practical; at most one complementary display family when it has a clear role and approved source.
- Validate glyph coverage, Arabic shaping, ligatures, diacritics, numerals, punctuation, mixed-direction text, and fallback behavior.
- Use CSS logical properties (`margin-inline`, `padding-inline`, `inset-inline`, `text-align: start`) instead of left/right assumptions where appropriate.
- Use `dir` and language metadata correctly. Do not force RTL by reversing strings or manually swapping text.
- Isolate mixed-direction identifiers, product codes, phone numbers, and Latin terms using appropriate bidi-safe markup.
- Ensure long Arabic labels wrap without clipping; allow dynamic text expansion.
- Define a restrained type scale for page title, section title, field label, body, helper text, metadata, and numeric values.
- Do not shrink operational instructions into decorative microcopy.
- Ensure font loading has a resilient fallback and does not leave blank or invisible text during loading.
- Subset and preload only where measured and justified; avoid shipping unnecessary font weights or duplicate font files.
- Respect user zoom/text scaling and WCAG text-spacing overrides.

Do not approve a font choice until license, source, Arabic glyph coverage, weight mapping, and performance are verified.

## 8. Layout, spacing, and responsive behavior

- Reuse the current spacing scale; preserve the established 4/8-point rhythm if current source confirms it.
- Create hierarchy through alignment, typography, grouping, and selective contrast—not by enclosing everything in cards.
- Distinguish navigation, form groups, client identity, diagnosis, timeline, warning, and review states according to meaning.
- Keep the most frequent staff action reachable on mobile and avoid accidental destructive taps.
- Account for device safe areas and sticky action bars; they must not cover fields or focused controls.
- Support mobile, tablet, and desktop breakpoints from real content needs, not device-name assumptions.
- Avoid horizontal scrolling for primary workflows at supported widths; tables may require a deliberate responsive alternative.
- Test large text, long Arabic/English strings, validation messages, empty/loading/error states, and browser zoom.
- Do not invent breakpoints; inspect existing config and measure the actual layouts.

## 9. Components and interaction contracts

Every shared component must define:
- Purpose and semantic role.
- Approved variants and sizes.
- Required/optional props and content rules.
- Default, hover, focus-visible, pressed, selected, disabled, loading, success, warning, error, and destructive states as applicable.
- Keyboard and screen-reader behavior.
- RTL/LTR behavior.
- Responsive behavior and touch target.
- Empty/overflow/long-content behavior.
- Test coverage and visual baseline.

### 9.1 Actions

- One visually dominant primary action per task surface where practical.
- Secondary actions must be clearly subordinate.
- Destructive actions must be visually distinct, require a meaningful confirmation when consequences warrant it, and never sit ambiguously beside a primary confirm action.
- Do not present unavailable or disabled backend capabilities as clickable.
- Do not use color or icon alone to distinguish destructive actions.
- Keep labels action-oriented and consistent.

### 9.2 Forms and data density

- Labels remain visible; placeholders are not labels.
- Explain validation inline and associate errors programmatically.
- Preserve user-entered values after recoverable validation errors where safe.
- Do not auto-save sensitive content to browser storage.
- Group dense professional data into scannable sections with clear units and provenance.
- Distinguish measured/observed data from planned values and approved technical rules.
- Do not hide a blocked state behind a tooltip or muted icon.

### 9.3 Status and feedback

Provide deliberate, truthful designs for:
- Loading and pending.
- Empty/no data.
- Offline/unavailable.
- Permission denied.
- Consent required/withdrawn.
- Evidence missing/blocked.
- Validation error.
- Recoverable server/provider error.
- Success and confirmed completion.
- Destructive confirmation and deletion progress.

Do not turn a request accepted by the client into a "completed" success state before server confirmation. Never soften a real safety or authorization block.

### 9.4 Motion

- Motion must explain a state change, hierarchy, or spatial transition.
- Keep it brief, purposeful, and interruptible.
- Respect `prefers-reduced-motion`; provide an equivalent non-motion state.
- Avoid looping decorative animations, parallax, animated gradients, and motion that delays salon work.
- Test reduced-motion behavior and avoid flashes or rapid transitions.

### 9.5 Icons

- Use the repository's established icon package and stroke/fill conventions.
- Do not mix emoji, arbitrary Unicode glyphs, and multiple icon libraries.
- Icons supplement labels; unfamiliar actions require visible text.
- Icon-only controls require accessible names and sufficiently large touch targets.
- Mirror only directional icons where meaning requires it; do not mirror logos, product marks, or non-directional symbols.

## 10. Accessibility baseline

Use WCAG 2.2 AA as the baseline unless a stricter applicable requirement is approved.

Verify:
- Semantic HTML, landmarks, headings, and form labels.
- Keyboard operation and visible focus.
- Focus not obscured by sticky headers/footers or dialogs.
- Contrast, non-text contrast, and no color-only status.
- Reflow and zoom without loss of content/functionality.
- Text spacing overrides without clipping.
- Touch target size and separation for frequent salon actions.
- Accessible names, error associations, status announcements, and dialog behavior.
- Reduced motion and non-animated alternatives.
- Screen-reader behavior with representative Arabic and English content.

Automated accessibility checks do not prove conformance. Combine automated scans with manual keyboard and assistive-technology review. Record exact browser, device, assistive technology, criteria, and evidence. If a required environment is unavailable, mark the relevant test BLOCKED or NOT_TESTED.

## 11. Salon task usability

Design for staff using a phone while standing, sometimes with one hand occupied, gloves on, bright lighting, and frequent interruptions.

- Put the current task and next safe action first.
- Keep primary controls reachable and large enough for touch.
- Use concise Arabic-first labels and familiar salon language.
- Avoid long onboarding paragraphs and tooltips for basic tasks.
- Preserve context during safe navigation, but do not persist sensitive records to browser storage.
- Make the selected client, active salon, service, and workflow stage clear without exposing internal tenant/security terminology to clients.
- Make warnings contextual, severity-calibrated, and actionable.
- Do not add extra confirmation steps to harmless actions; do add them to irreversible/destructive actions.
- Test representative workflows with real task scripts, not just component snapshots.

## 12. Design-system verification

Before accepting a token, component, or screen change:

1. Inspect the exact diff and all consumers of changed tokens/components.
2. Check for hardcoded values bypassing the token system.
3. Run the repository's actual typecheck/build/tests and existing visual/accessibility checks; discover commands from current scripts/CI, do not invent them.
4. Capture exact-build screenshots at representative phone, tablet, and desktop widths where supported.
5. Review the same critical journeys in Arabic RTL and English LTR.
6. Test keyboard, touch, focus, selected/disabled/loading/error states, long content, text scaling, and reduced motion.
7. Run contrast checks on rendered token pairings and semantic states.
8. Check font fallback, glyph coverage, font loading, and license evidence.
9. Review imagery provenance and confirm no fabricated client/result content.
10. Run visual regression against an intentionally approved baseline; inspect diffs rather than blindly updating snapshots.
11. Record reviewer, exact SHA, browser/device, viewport, screenshots, test commands, failures, and residual gaps.

A visual pass is **BLOCKED** if the UI looks generic/template-driven, fabricated, inconsistent, inaccessible, or slows a representative salon task. A screenshot alone cannot prove interaction or accessibility.

## 13. Design governance

- Changes to core palette, type family, logo, brand assets, token names, component primitives, and motion principles require an explicit design decision recorded in the repository.
- Prefer small, reversible token/component changes over page-specific overrides.
- Do not add a new UI library, font service, icon library, paid asset, or external design dependency without explicit approval.
- Respect license and attribution requirements for fonts, icons, photographs, and illustrations.
- Do not copy competitor layouts/assets; use them only as broad usability references where legally appropriate.
- Preserve product truth: a visual polish pass must not imply that production data, deletion, formula generation, chemical execution, or native app capabilities are enabled.
- Keep design review independent from the implementer when the change affects core identity or safety-critical workflows.

## 14. Sources and installed skills

### Repository authorities
- https://github.com/Rana-Essam-Amman/colorist/blob/main/AGENTS.md
- https://github.com/Rana-Essam-Amman/colorist/blob/main/docs/PWA_PRODUCT_ARCHITECTURE.md
- https://github.com/Rana-Essam-Amman/colorist/blob/main/.agents/skills/colorist-ui-design/SKILL.md
- https://github.com/Rana-Essam-Amman/colorist/blob/main/COLORIST-SYSTEM.md (when present in the target revision)

### Official standards and technical references
- W3C Web Content Accessibility Guidelines (WCAG) 2.2: https://www.w3.org/TR/WCAG22/
- W3C WAI — WCAG 2.2 overview and new criteria: https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/
- MDN CSS logical properties: https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_logical_properties_and_values
- MDN CSS font loading and `@font-face`: https://developer.mozilla.org/en-US/docs/Web/CSS/@font-face
- W3C Internationalization — directionality and bidi: https://www.w3.org/International/articles/inline-bidi-markup/
- OpenType specification (font behavior and shaping reference): https://learn.microsoft.com/en-us/typography/opentype/spec/

### Installed skills used as procedures
- `colorist-ui-design`: existing Colorist visual principles, current palette references, Arabic typography direction, salon workflow, and anti-generic-AI review.
- `sdlc-frontend`: frontend architecture and interaction scope.
- `sdlc-qc` and `code-verification`: independent checks, traceability, exact SHA, and reproducible evidence.
- `canva-design-feedback` only when reviewing an actual Canva artifact; it is not a substitute for repository source inspection or browser verification.
- `servotab/design` when material design decisions remain open; do not use it to override approved repository decisions.

Use the official find-skills discovery process before recommending third-party skills: inspect the skills.sh leaderboard, run the CLI search, then evaluate candidate installs/source/reputation/security. If discovery cannot be completed, document the limitation and do not claim a third-party skill was vetted.

## 15. Completion checklist

- [ ] Exact repository/base/head SHA and changed surface recorded.
- [ ] Current design authorities and shipped token/component source inspected.
- [ ] One source of truth exists for reference, semantic, and component tokens.
- [ ] No unapproved palette, font, logo, theme, library, or asset is introduced.
- [ ] Arabic RTL and English LTR are both tested.
- [ ] Font source/license/glyph coverage/fallback/performance are verified.
- [ ] Color and non-text contrast are tested for all important states.
- [ ] Keyboard, screen-reader, zoom, focus, touch, and reduced-motion checks are complete.
- [ ] Mobile/tablet/desktop layouts and representative salon tasks are reviewed.
- [ ] No fabricated imagery, testimonials, charts, metrics, or product claims.
- [ ] Anti-generic-AI visual review passes.
- [ ] Visual regression and build/test evidence match the exact candidate SHA.
- [ ] All UNKNOWN/BLOCKED items have owners and exact unblock conditions.
- [ ] Core design decisions have explicit repository approval.

If a design decision has no authoritative source or reproducible test, mark it **UNKNOWN / BLOCKED** rather than inventing a "2027" style choice.
