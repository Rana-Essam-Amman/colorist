# PWA product architecture — first release

Status: approved product direction; implementation plan  
Decision date: 2026-11-28

## Product decision

The first client is an installable, responsive Progressive Web App (PWA), not a separate native Android/iOS application. It must work well on salon phones and tablets, with an Arabic-first RTL interface and a clear path to add English later.

## Experience requirements

- Arabic is the default language and every screen is RTL-aware.
- Mobile-first layouts must remain usable on tablets and desktop.
- Installability: web app manifest, app icons, standalone display mode, theme colors, and an install-help experience.
- Accessible controls, readable type, large touch targets, keyboard support, and clear validation.
- Staff workflow is optimized for fast salon use: client → diagnosis → service/goal → feasibility → staged plan → review → staff work order → outcome capture.
- Formula/work-order screens must show each zone and stage separately, with exact ingredient mass, developer strength/quantity, mixing ratio, application order, timing and source provenance only when the relevant technical rule is approved.
- Blocked or incomplete technical evidence must be visible. The interface must never fill missing formula values with guesses.

## Offline and data safety boundary

- The service worker may cache the static application shell and versioned non-sensitive public assets.
- Do not cache client profiles, consultation notes, photos, formula records, authentication responses, or outcome data in the service worker.
- Do not silently persist sensitive drafts to browser storage. Offline capture of client/formula information requires a separate security, consent, encryption, retention, and conflict-resolution design.
- Show a clear online/offline state and prevent actions that require server validation while offline.
- PWA installation is not equivalent to native application security; enforce authorization and tenant isolation server-side.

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
- PWA support through a maintained Vite-compatible plugin, selected and pinned during implementation.
- Keep UI, domain rules, data access, and brand adapters separated.
- No backend or database is authorized by this decision. Select and provision one only after a separate privacy, security, region, cost, and tenant-isolation review.
- Build and CI must validate TypeScript, unit tests, PWA manifest/assets, and production build output.

## Release gates

- No formula generation or staff execution until the relevant manufacturer rules and review gates are satisfied.
- No client data is used for model training or cross-salon learning without an explicit, informed opt-in and documented purpose.
- Learning insights must be explainable, show sample size and confidence/limitations, and never silently change technical rules.
