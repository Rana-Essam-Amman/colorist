# PWA product architecture — first release

**Status:** Approved product direction; PWA and authenticated workspace implemented in source  
**Decision date:** 2026-11-28  
**Last reconciled:** 2026-11-30

## Product decision

The first client is an installable, responsive Progressive Web App (PWA), not a separate native Android/iOS application. It must work well on salon phones and tablets, with an Arabic-first RTL interface and a clear path to add English later.

## Experience requirements

- Arabic is the default language and every screen is RTL-aware.
- Mobile-first layouts must remain usable on tablets and desktop.
- Installability uses the Vite PWA plugin to generate a web app manifest, icons, standalone display mode, theme colors, and application-shell precache.
- Accessible controls, readable type, large touch targets, keyboard support, and clear validation.
- Staff workflow is optimized for fast salon use: client → diagnosis → service/goal → feasibility → staged plan → review → staff work order → outcome capture.
- Formula/work-order screens must show each zone and stage separately, with exact ingredient mass, developer strength/quantity, mixing ratio, application order, timing and source provenance only when the relevant technical rule is approved.
- Blocked or incomplete technical evidence must be visible. The interface must never fill missing formula values with guesses.

## Offline and data safety boundary

- The service worker precaches the static application shell and versioned non-sensitive build assets only.
- Do not cache client profiles, consultation notes, photos, formula records, authentication responses, or outcome data in the service worker.
- Do not silently persist sensitive drafts to browser storage. Offline capture of client/formula information requires a separate security, consent, encryption, retention, and conflict-resolution design.
- Actions requiring server validation must remain unavailable while offline.
- PWA installation is not equivalent to native application security; enforce authorization and tenant isolation server-side.

## Current implementation boundary

The source includes authenticated sign-in, server-side membership verification, tenant selection, consultation diagnosis, service-outcome capture, pseudonymous client directory, and client-scoped service history. Backend source capabilities are tested against disposable PostgreSQL in CI. The current live Neon Function deployment predates those later changes, and production case persistence has not been enabled or verified; treat it as closed until the matching release is deployed and checked. Do not describe the PWA as production-ready for real salon records.

The evidence-gated formula engine, staff chemical execution, global aggregate insights, and settings/export/deletion user experience are not complete production features. Formula generation and chemical execution remain disabled.

## Proposed screen map

1. Home / today's salon work.
2. Client search and client profile.
3. New consultation and hair diagnosis.
4. Desired result and feasibility assessment.
5. Service workflow and zone plan.
6. Evidence-gated formula review.
7. Staff work order / application steps.
8. Outcome capture and before/after comparison.
9. Client service history.
10. Learning insights (aggregate patterns, confidence, sample size, and limitations).
11. Settings, consent, privacy, and data export/deletion.

## Technical direction

- React + TypeScript + Vite, preserving the existing domain-first TypeScript modules.
- PWA support is implemented with the pinned `vite-plugin-pwa` dependency and Vite-generated manifest.
- Neon PostgreSQL 17 + Neon Managed Auth + Hono on a Node.js 24 Neon Function is the selected backend architecture.
- Keep UI, domain rules, data access, and brand adapters separated.
- CI verifies the source build and disposable-database integration; it does not establish production deployment or live database readiness.

## Release gates

- No formula generation or staff execution until the relevant manufacturer rules and review gates are satisfied.
- No client data is used for model training or cross-salon learning without an explicit, informed opt-in and documented purpose.
- Learning insights must be explainable, show sample size and confidence/limitations, and never silently change technical rules.
