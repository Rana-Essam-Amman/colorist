---
name: colorist-mobile-runtime
description: Govern the delivery and verification of Colorist on Android and iOS, including phone/tablet behavior, lifecycle, camera, notifications, local storage, permissions, native integration boundaries, and real-device release evidence. Use before implementing, packaging, or changing any mobile runtime capability.
---

# Colorist Mobile Runtime

**Skill status:** REVIEW_REQUIRED

## 1. Mission and scope

Define how Colorist behaves on Android phones/tablets and iPhone/iPad while preserving the approved web/PWA client, product safety, tenant privacy, and the 2027 luxury salon identity.

This is a mobile-runtime engineering and verification skill. It governs architecture decisions, implementation boundaries, platform capability handling, device testing, and release evidence. It does not itself implement a native application, choose a mobile framework, authorize a store release, enable offline salon records, or enable formula generation or chemical execution.

The required outcomes are:

- A coherent experience across Android phones, Android tablets/foldables, iPhones, and iPads.
- Responsive/adaptive layouts that respond to the available app window, not merely a device label.
- Explicit lifecycle behavior for foreground, background, interruption, resume, process death, and stale sessions.
- Safe, contextual camera permission and still-photo capture.
- Explicit notification permission, registration, delivery, deep-link, and revocation behavior.
- A minimal and classified local-storage policy with no silent persistence of private salon data.
- Typed, narrow platform adapters; domain rules and authorization remain outside native plugins.
- Reproducible tests on physical devices before a platform capability is considered verified.
- A calm, editorial, premium 2027 experience that does not look AI-generated or like a generic SaaS template.

## 2. Non-negotiable decision gates

### 2.1 ADR-001 remains BLOCKED

The current architecture record identifies Capacitor as a leading candidate, not an approved selection.

**Decision status: BLOCKED. Do not treat Capacitor as selected, implemented, or authorized.**

The approved first-release product direction in `docs/PWA_PRODUCT_ARCHITECTURE.md` is an installable responsive PWA, not a separate native Android/iOS application. A Capacitor wrapper would extend or supersede that boundary and requires all of the following:

1. A minimal, reproducible proof-of-concept using representative Colorist workflows.
2. Successful physical-device testing on supported Android and iOS hardware.
3. Measured performance, lifecycle, camera, notification, storage, accessibility, RTL/LTR, and tablet evidence.
4. A documented comparison against the current PWA and material alternatives.
5. Explicit Product Owner approval to amend the PWA-first product decision.
6. A reviewed ADR update recording the chosen platform and its constraints.

Until then:

- Keep the existing PWA independently usable.
- Do not add Capacitor packages, native projects, plugins, permissions, entitlements, or store configuration on the assumption that ADR-001 is approved.
- Do not start a React Native rewrite or separate native applications as a workaround.
- Do not claim Android/iOS native support from a responsive browser test.
- Do not interpret a successful simulator run or documentation example as physical-device proof.
- If any required device, credential, environment, or test is unavailable, mark the affected capability **UNKNOWN** and **BLOCKED**.

### 2.2 Evidence-or-UNKNOWN

Every platform decision requires both:

- **Authority:** exact current repository evidence or a current official platform/library source applicable to the version under consideration.
- **Verification:** a reproducible test on the relevant runtime boundary. Device-specific behavior requires a physical device.

A source-code declaration, manifest entry, plugin API, simulator screenshot, mock, browser emulation, CI pass, or vendor marketing page does not prove a feature works on a real device.

For every claim, record source URL/version/date, repository SHA, device model, OS version, app build, test steps, expected result, actual result, and evidence artifact. If either authority or verification is missing, mark UNKNOWN/BLOCKED and stop the affected workstream.

Never report a platform capability as supported merely because a plugin exposes a method.

### 2.3 Preserve product and safety authority

- UI and native adapters collect user intent; they do not authorize actions.
- The API remains the only client-to-database boundary.
- Tenant membership, role, consent, and object authorization are resolved server-side.
- Native local state is never a substitute for server authorization or current evidence.
- Formula generation, chemical execution, AI prediction, and manufacturer-rule mutation remain disabled unless separate approved gates authorize them.
- No real salon/customer data may be used for mobile validation until identity, tenant isolation, consent, retention/deletion, and release gates are approved and tested.
- Do not put database credentials, privileged API keys, signing secrets, or server-only values in a mobile bundle.

## 3. Verified repository baseline

Repository: `Rana-Essam-Amman/colorist`

Main SHA inspected for this skill:

`707d037f579d1e1961f77d41ab5625afbb191e63`

Observed source facts at that revision:

- Client: React 19 + TypeScript + Vite.
- Current client direction: Arabic-first, RTL-aware responsive PWA.
- PWA tooling: `vite-plugin-pwa` 1.1.0.
- Vite PWA configuration generates a manifest with `display: standalone`, Arabic language/direction, app icons, theme colors, and application-shell precache.
- Workbox precache patterns include static JS, CSS, HTML, SVG, and WOFF2 assets; this is not permission to cache private salon data.
- Service-worker registration is configured with `registerType: "autoUpdate"`; safe activation during sensitive workflows is not proven by this source inspection.
- No Capacitor, React Native, Android Gradle project, or iOS Xcode project was found in the inspected repository tree.
- The web app entrypoint mounts the React authentication gate.
- The selected backend remains Neon PostgreSQL + Neon Managed Auth + Hono on a Neon Function. The mobile client must use the same API boundary; no direct database access is allowed.
- The current product architecture limits offline behavior to the static application shell and explicitly approved non-sensitive assets. Private salon records and authoritative formula/safety validation remain online-only.

These facts describe repository source at the recorded SHA. They do not prove a deployed mobile app, live backend compatibility, production PWA behavior, store readiness, or physical-device support. Reconfirm them before implementation.

## 4. Runtime architecture boundaries

Keep the architecture portable while ADR-001 is blocked:

```text
Colorist UI (React / approved design system)
        |
        v
Domain and application use cases
        |
        +---- Web/PWA capability adapter
        |
        +---- [Future native adapter only after ADR-001 approval]
        |
        v
Typed capability contracts
        |
        +---- Camera
        +---- Notifications
        +---- Local preferences / approved files
        +---- Lifecycle / app links
        |
        v
Browser APIs OR reviewed native bridge
        |
        v
Colorist Hono API ---- Neon PostgreSQL
```

Rules:

1. Domain modules must not import Capacitor, Android, iOS, browser camera APIs, notification SDKs, or filesystem plugins directly.
2. Expose platform features through small typed interfaces with explicit success, denial, unavailable, cancelled, and failure outcomes.
3. Keep browser and native adapters separate. Do not scatter runtime detection or plugin calls through screens.
4. A capability adapter must not own business policy, tenant selection authority, formula approval, consent authority, or persistence authorization.
5. The backend must revalidate every sensitive action. A client-side permission or cached capability is not authorization.
6. Avoid a lowest-common-denominator abstraction that hides platform-specific failures. Preserve meaningful platform error states.
7. No plugin may be added until its maintenance status, supported OS versions, permissions, transitive dependencies, data handling, licensing, and upgrade compatibility are reviewed.
8. Pin compatible framework/plugin versions. Do not use dynamic dependency versions or mix a native toolchain migration with an unrelated feature.
9. Keep the PWA build and browser journeys working independently of any future native packaging.
10. Native code, if later approved, must remain a thin platform integration layer around the existing domain and API contracts unless an ADR explicitly changes that boundary.

## 5. Phone, tablet, foldable, and desktop behavior

### 5.1 Design for the app window

Use responsive/adaptive breakpoints based on the actual available window width and height, not hardcoded device names or assumptions that a tablet is always landscape.

Required layout modes:

- **Compact:** one primary task surface, focused navigation, vertically stacked content, reachable primary actions, and no horizontal overflow.
- **Medium:** preserve the primary workflow while allowing useful secondary context, such as a client summary beside a form when space permits.
- **Expanded:** use deliberate multi-pane layouts for list/detail, consultation context, service plan, and review. Do not simply stretch phone controls across the full width.
- **Resized/multi-window:** re-evaluate layout when orientation, split-screen, fold/unfold, Stage Manager, or desktop windowing changes the available window.

Exact breakpoints are **UNKNOWN** until the design system and real-device measurements establish them. Do not copy Android Compose thresholds blindly into CSS.

### 5.2 Colorist workflow composition

Keep the staff workflow coherent on every size:

- Client search/profile.
- Consultation and diagnosis.
- Desired result and feasibility.
- Service workflow and staged plan.
- Evidence-gated review.
- Staff work order and outcome capture.
- History and settings.

Phone layout should prioritize the current task and one-handed reach. Tablet layout may use a persistent navigation rail or list/detail composition only when the design review proves it improves real salon tasks. Preserve the same workflow order and authorization rules across layouts.

### 5.3 Touch, keyboard, accessibility, and RTL

- Use generous touch targets and spacing appropriate for staff using a phone while standing.
- Support hardware keyboards, focus order, pointer input, and external keyboard navigation where the platform supports them.
- Support system text scaling without clipping, overlapping, or hiding critical actions.
- Validate Arabic shaping, mixed Arabic/English labels, numerals, dates, currency, bidirectional text, and mirrored icon meaning.
- Ensure screen-reader names, roles, state announcements, contrast, focus visibility, and error association.
- Do not encode warning/approval/block states by color alone.
- Verify safe areas, cutouts, status/navigation bars, keyboard insets, orientation changes, and split-screen.
- Avoid hover-only actions and tiny icon-only controls.

### 5.4 2027 visual identity gate

The interface must feel like a mature, editorial luxury beauty product:

- Restrained, tactile, calm, confident visual language.
- Approved brand palette and typography; Arabic and English font rendering reviewed together.
- Strong hierarchy, intentional whitespace, polished density, precise alignment, and real product/service context.
- Motion is subtle, purposeful, interruptible, and never delays salon work.
- Use authentic, rights-cleared imagery only when it materially helps. Never invent product photography, client portraits, or brand assets.
- No generic AI-generated gradients, purple/blue AI palette, neon glow, glassmorphism, synthetic faces, decorative chat bubbles, repetitive card grids, fake KPI dashboards, or developer-console styling.
- No fabricated data or placeholder tiles in production journeys.
- Permission explanations and blocked states use calm, human language rather than technical codes.

A screen does not pass because it looks attractive in a desktop screenshot. Require physical-device screenshots, RTL/LTR review, accessibility checks, and representative salon task tests. Any screen that appears generic, template-driven, or AI-generated is BLOCKED pending redesign and retest.

## 6. Lifecycle and interruption model

The app must behave safely across:

- Cold launch.
- Warm launch and resume.
- Foreground to inactive/background.
- Background suspension and process termination.
- Device lock/unlock.
- Network loss and restoration.
- Camera or notification permission change in system settings.
- Incoming call/system interruption while capturing.
- Orientation/window resize/fold transitions.
- Authentication expiry and membership revocation.
- App update or stale web/native asset mismatch.

On resume:

1. Re-establish the visible application state without assuming the process remained alive.
2. Re-check session validity and server-owned membership/authorization before protected operations.
3. Refresh only what the current screen needs; avoid uncontrolled duplicate requests.
4. Discard or safely invalidate stale in-memory authorization and tenant-scoped state after logout, tenant switch, or revocation.
5. Do not restore sensitive drafts from unapproved local persistence.
6. If the API is unavailable, show an explicit offline/connection state and keep authoritative actions blocked.
7. Do not imply that a previously viewed formula, plan, approval, or consent remains valid for a new operation.

Background execution is opportunistic and OS-controlled. Do not promise continuous sync, guaranteed timers, or work that survives suspension unless the exact platform API and physical-device tests prove the required behavior. Keep the current online-only private-data boundary.

## 7. Camera and photo handling

### 7.1 Scope

The current Colorist workflow may require still-photo capture or selection for consultation evidence. This does not authorize continuous video capture, real-time frame analysis, AR, or automated diagnosis.

Any expansion to video, live image analysis, background capture, or advanced camera processing requires a separate product/security review and explicit tests.

### 7.2 Permission and user experience

- Request camera/photo-library access only after the user invokes a feature that needs it.
- Explain the purpose before presenting the operating-system permission prompt.
- Request only the narrowest permission/API access supported by the selected platform and OS version.
- Check permission state each time the operation is attempted; users can revoke it in Settings.
- Handle granted, denied, restricted, limited-library, permanently denied, cancelled, and unavailable hardware states.
- Offer a valid alternative such as selecting an existing image or continuing without a photo where the workflow permits.
- Never loop permission prompts or block unrelated salon work.
- Provide accurate platform usage strings and manifest declarations only after a framework/platform decision is approved.

### 7.3 Capture pipeline

A reviewed camera flow must specify and test:

1. User intent and consent context.
2. Camera/photo permission state.
3. Front/rear camera and supported hardware availability.
4. Capture/selection, orientation, metadata, and file type.
5. Image size/dimension limits and safe decoding.
6. Preview and explicit user confirmation before upload.
7. Upload progress, cancellation, retry, and duplicate handling.
8. Server-side authorization, tenant scope, consent, retention, and deletion policy.
9. Local temporary-file cleanup and failure recovery.

Do not store photos in service-worker caches, browser local storage, logs, analytics, crash reports, or notification payloads. Do not silently retain originals or derivatives. Exact photo retention, encryption-at-rest, backup exclusion, and deletion guarantees are **UNKNOWN/BLOCKED** until the approved data lifecycle and chosen runtime are implemented and tested.

### 7.4 Physical-device camera verification

At minimum, test on a physical supported Android phone and physical iPhone. Include a physical tablet where tablet camera use is supported by the product.

Test permission grant/deny/revoke, camera unavailable, no autofocus/front-only camera, low storage, orientation rotation, app backgrounding during capture, another app taking camera ownership, interrupted capture, large images, corrupted files, upload failure/retry, cancellation, and post-upload deletion policy.

For iPad, test Split View/Stage Manager behavior. Apple documents camera availability constraints while multitasking; do not assume camera capture continues in every window mode. If the feature cannot work in that mode, show a clear recoverable state and retest the supported fallback.

## 8. Notifications

### 8.1 Separate notification classes

Document each notification purpose before implementation:

- Local reminder scheduled on the device.
- Remote push initiated by the server.
- In-app activity/status message.

Do not use notifications for sensitive client names, consultation details, photos, diagnosis, formula contents, or other private salon data. Prefer generic, privacy-safe text and require authenticated navigation to view details.

### 8.2 Permission and registration

- Explain the value at the moment the user enables a relevant reminder/notification feature.
- Do not request permission on first launch without context.
- Treat permission denial as a supported state; the core salon workflow must remain usable.
- Re-check notification authorization because it can change in system settings.
- Separate permission authorization from provider registration and delivery. A successful OS permission prompt does not prove APNs/FCM setup or successful delivery.
- Keep provider credentials server-side. Never embed privileged APNs/FCM credentials in the client.
- Registration tokens are sensitive identifiers: transmit over the authenticated API, bind to the correct user/device/tenant policy, support rotation, and remove or invalidate them on logout/revocation as required.
- Do not assume push delivery order, timeliness, uniqueness, or guaranteed delivery.
- Make notification actions idempotent and re-authorize all deep links on the server.

### 8.3 Deep links and payload safety

- Accept only allowlisted app routes and validated identifiers.
- Treat notification payloads as untrusted input.
- Never use a notification tap as proof of identity, consent, membership, or authorization.
- On tap, open a neutral loading state, re-authenticate/refresh session as required, then fetch the resource through the API.
- If the user lacks access or the resource was deleted, show a safe non-disclosing result.
- Do not expose private content on lock-screen previews.

### 8.4 Delivery verification

Test physical devices in foreground, background, terminated, logged-out, permission-denied, token-rotated, offline, and restored-network states. Verify APNs and FCM configuration separately from app code. If provider credentials, entitlements, project setup, or delivery telemetry are unavailable, notification delivery is UNKNOWN/BLOCKED.

## 9. Local storage and offline policy

### 9.1 Approved baseline

The current PWA architecture permits only the static application shell and explicitly approved non-sensitive, versioned assets to be cached.

Permitted, subject to review:

- Non-sensitive interface preferences such as locale/theme.
- Static public assets with documented classification and versioning.
- Ephemeral in-memory UI state that is discarded on logout, tenant switch, or process loss.

Not permitted in the initial release:

- Client profiles or pseudonymous client history.
- Consultation notes, diagnosis records, client photos, or service outcomes.
- Formula requests, formulas, quantities, developer data, technical approvals, or safety evidence.
- Consent records, memberships, roles, access tokens, session credentials, or private API responses.
- Sensitive drafts in localStorage, IndexedDB, browser cache, native preferences, local files, or notification payloads.
- Offline creation, approval, calculation, or execution of a formula or safety-sensitive action.

Do not expand this allowlist without a separate approved data-lifecycle/security ADR.

### 9.2 Storage classification

For every persisted value, document:

- Data owner and purpose.
- Sensitivity/classification.
- Whether it is personal, salon-private, or public.
- Exact fields and maximum size.
- Storage location and platform behavior.
- Encryption/key-management design where required.
- Backup/cloud-sync behavior.
- Retention, deletion, logout, tenant-switch, and uninstall behavior.
- Whether it may appear in OS search, file pickers, share sheets, backups, logs, or crash reports.
- Tests proving the intended behavior.

Do not infer that an app sandbox alone satisfies Colorist's privacy, encryption, retention, or deletion requirements.

### 9.3 Future offline private data

Offline capture of salon records is a separate blocked project. Before implementation it requires a dedicated ADR covering encrypted local database, Keychain/Keystore-backed key management, backup exclusion, device compromise assumptions, retention, remote logout/revocation, deletion, consent, jurisdiction, exact field allowlist, sync outbox, idempotency, conflict resolution, and server-side revalidation at sync time.

Never use silent last-write-wins for safety-sensitive data. A queued write is not accepted, authorized, or approved until the server confirms it. Background sync is best-effort; the app must recover safely when reopened in the foreground.

## 10. Permissions, privacy, and platform configuration

Create a permission inventory before adding any native permission:

| Capability | Permission/configuration | Request moment | Denied behavior | Evidence |
|---|---|---|---|---|
| Still-photo capture | Exact OS camera permission and usage text | User taps capture | Allow image selection or continue without photo where safe | Physical-device grant/deny/revoke |
| Photo selection | Narrowest platform picker access | User taps choose photo | Continue without photo | Limited/denied/selected-item tests |
| Notifications | OS notification authorization plus provider registration | User enables a reminder/notification purpose | Core app remains usable; offer settings guidance | Physical-device delivery tests |
| Local file export | Explicit user-initiated file/share flow | User requests export | Cancel safely; no background export | Physical-device file/share tests |
| Background execution | Only platform capability justified by a real requirement | After a separate approved design | Foreground fallback | OS lifecycle and interruption tests |

The table is a planning template, not proof that any permission is currently configured.

Rules:

- Minimize permissions and hardware feature requirements.
- Request permissions contextually, never all at startup.
- Check actual hardware capability at runtime; camera presence, autofocus, and device form factor vary.
- Do not declare optional hardware as required unless the product genuinely cannot function without it.
- Use platform privacy indicators and truthful purpose strings.
- No microphone, location, contacts, Bluetooth, health, or background location permission without a separate documented feature requirement and approval.
- Verify Android manifest/target SDK behavior and iOS Info.plist/entitlements against current official docs for the exact toolchain.
- A plugin's default manifest additions must be inspected; reject unnecessary permissions.

## 11. API, identity, and tenant continuity

- Android/iOS clients use the documented Hono API contract; no direct Neon/PostgreSQL connection from the device.
- Reuse the approved identity/session contract; do not invent a native token flow or duplicate authorization in the client.
- Store only the minimum session material required by the approved authentication design, using platform-secure storage only after exact integration and threat-model verification.
- Never log tokens, cookies, client identifiers, photos, raw notes, or private payloads.
- Tenant switching must clear tenant-scoped in-memory state, cancel or isolate in-flight requests, and prevent stale responses from repopulating the prior tenant view.
- Every protected API operation revalidates the current server-side session, membership, role, consent, and resource scope as required by the API contract.
- On logout, revoke/clear session material as specified, unregister device associations where required, clear protected in-memory state, and return to a neutral signed-out screen.
- A notification tap, local cache entry, biometric unlock, or device permission does not replace API authorization.
- Test expired sessions, revoked membership, tenant switching, offline resume, and delayed network responses on actual devices.

## 12. Framework and native-runtime selection

Until ADR-001 is approved, this skill remains framework-neutral.

When ADR-001 is reopened, compare at least:

- Existing PWA/browser runtime.
- Capacitor wrapping the current React/Vite application.
- React Native with a separately implemented native UI.
- Separate native Android and iOS applications only if a documented requirement justifies their cost.

Compare on identical evidence: reuse, startup and interaction performance, accessibility, camera needs, notification behavior, local storage/security, lifecycle, tablet/foldable support, RTL, build/release complexity, plugin maintenance, staffing, operating cost, and long-term migration risk.

Do not assume Capacitor wins because it reuses React DOM. Do not assume React Native wins because it uses native views. Do not assume native apps win because they have the broadest platform APIs. Measure representative Colorist workflows and record trade-offs.

If Capacitor is later approved, treat the web app as the shared UI and native projects as packaging/platform adapters. If another option is approved, document how domain logic, API contracts, validation, design system, and data boundaries remain consistent.

## 13. Real-device verification matrix

A mobile capability cannot pass from browser emulation or simulator evidence alone.

### Minimum device coverage

- At least one supported physical Android phone on a recorded OS version.
- At least one supported physical iPhone on a recorded iOS version.
- At least one physical Android tablet or foldable for expanded/resized layout.
- At least one physical iPad for tablet composition and camera/multitasking behavior where supported.
- Include a lower/mid-range Android device in performance testing; flagship-only testing is insufficient.

The exact supported device/OS matrix and minimum versions remain UNKNOWN until Product Owner and engineering approve them from usage, support, and test evidence.

### Required scenarios

| Area | Physical-device scenarios | Pass evidence |
|---|---|---|
| Install/launch | Fresh install, update, cold/warm launch, low storage | Build identity, screen recording/logs, no crash |
| Responsive layout | Compact, medium, expanded, portrait/landscape, resize, split-screen | Screenshots and task completion at each window class |
| Arabic/English | RTL Arabic, LTR English, mixed text, numeral/date/currency shaping | Reviewed screenshots and accessibility traversal |
| Lifecycle | Background, lock, resume, process death, interruption, network loss | Recorded state transitions; no stale authorization |
| Camera | Grant, deny, revoke, no hardware, rotate, interrupt, large/corrupt image, upload retry | Device logs, captured test artifact, safe failure path |
| Notifications | Permission grant/deny/revoke, foreground/background/terminated, token rotation, tap/deep link | APNs/FCM/provider evidence and device receipt |
| Storage | Inspect caches/files, logout, tenant switch, app restart, uninstall behavior | Evidence no prohibited private data persists |
| Accessibility | Text scaling, screen reader, keyboard, touch targets, contrast | Checklist and device recordings |
| Security | Expired session, revoked membership, tenant switch, forged deep link, offline protected action | Negative API/device tests proving denial |
| Update | New web assets/native binary mismatch, interrupted update, rollback | Version compatibility and recovery evidence |
| Performance | Startup, navigation, memory, heat, camera latency on representative devices | Reproducible measurements against approved budgets |

For every test record device manufacturer/model, OS/build, app version and commit SHA, runtime/framework/plugin versions, network state, account/test-data classification, steps, expected/actual result, logs/screenshots, tester, and timestamp. Use synthetic data until real-data gates are approved.

### Pass criteria

- All required scenarios pass on the target device/OS matrix.
- No cross-tenant or stale-session disclosure.
- No prohibited private-data persistence.
- Permission denial and feature unavailability degrade safely.
- Layout and core salon tasks remain usable at supported sizes.
- Performance meets explicit approved budgets; do not invent budgets.
- No material crash, data-loss, duplicate-write, or notification-routing defect remains.
- Product Owner accepts the 2027 visual direction after reviewing real-device evidence.

Any missing required device or scenario makes the corresponding capability PARTIAL or BLOCKED, never PASS.

## 14. Build, signing, distribution, and release

Only after a platform decision is approved:

1. Inspect repository instructions, manifests, lockfiles, CI, and current toolchain snapshot.
2. Use the checked-in wrapper and existing dependency/version-management conventions.
3. Pin framework, plugin, Android Gradle Plugin, Kotlin, Gradle, Xcode, and native SDK versions according to current official compatibility matrices.
4. Keep signing keys, provisioning profiles, certificates, and provider credentials outside source control and build logs.
5. Separate debug, internal QA, staging, and production application identifiers/configuration.
6. Verify app icons, splash, deep links, privacy manifests/declarations where required, permission purpose strings, entitlements, and store metadata.
7. Test a signed non-production artifact on physical devices.
8. Verify update/rollback and API compatibility with the currently supported client versions.
9. Complete store policy, privacy, data-safety, and release reviews before distribution.
10. Treat store submission, production deployment, provider setup, and live feature enablement as separate approvals.

Do not claim TestFlight, Play internal testing, store review, or production distribution occurred unless the corresponding artifact and provider/store evidence exist.

## 15. Required engineering workflow

Before any mobile implementation:

1. Read `AGENTS.md`, establish exact `main` SHA, and inspect clean/dirty repository state.
2. Read `docs/PWA_PRODUCT_ARCHITECTURE.md`, `docs/ARCHITECTURE.md`, `docs/BACKEND_SECURITY_MODEL.md`, `docs/BACKEND_API_CONTRACT.md`, `docs/TENANT_WORKSPACE_AND_HISTORY.md`, and the current platform ADR.
3. Read the current UI/design skill and the API/identity skills relevant to the changed boundary.
4. Confirm ADR-001 state and the explicit allowed write scope. If it is BLOCKED, do not implement a native wrapper or native plugin.
5. Inventory current PWA capabilities and browser/device behavior separately from native-only capabilities.
6. Write a requirement-to-evidence matrix: requirement -> platform contract -> implementation boundary -> physical-device test -> acceptance owner.
7. Inspect official platform documentation and exact dependency versions.
8. Implement one bounded capability behind a typed adapter only after its decision gate is satisfied.
9. Test denial, interruption, lifecycle, privacy, and recovery paths before happy-path-only approval.
10. Run proportionate CI and physical-device checks on the exact candidate SHA.
11. Inspect final diff, changed-file scope, dependency/permission additions, and security impact.
12. Report all UNKNOWN/BLOCKED items and explicitly list actions not performed.

Do not implement several unrelated native capabilities in one change. Do not bundle platform selection, UI rewrite, plugin installation, permission expansion, storage migration, and toolchain upgrade into one PR.

## 16. Required test design

### Unit/contract tests

- Platform adapter maps native/browser results to typed outcomes.
- Permission states and error codes are exhaustive and non-ambiguous.
- Camera cancellation, unavailable hardware, malformed file, and upload retry do not create duplicate or orphaned records.
- Notification payload validation rejects unknown routes and malformed identifiers.
- Deep links always re-enter authenticated API authorization.
- Logout/tenant switch clears protected state and isolates in-flight requests.
- Local persistence allowlist rejects sensitive record types.
- Offline state blocks server-authoritative actions.
- Layout state changes at approved window-size boundaries without losing form state.

### Integration tests

- Browser/PWA behavior remains functional.
- Native bridge integration tests run only after the platform decision and scaffold exist.
- API authorization, tenant isolation, consent, and retention are tested at the backend boundary.
- Notification provider configuration is verified independently from mocked client registration.
- Build artifacts contain no secrets and no unapproved permissions.

### Physical-device tests

Mocks, simulator tests, and CI can supplement but never replace the real-device matrix in Section 13. Record test evidence for every supported OS and device class.

## 17. Skills and discovery protocol

Use the installed skills as process guidance, not as evidence of product behavior:

- `sdlc-frontend`: keep mobile-target scope explicit, preserve API/design gaps, and require target-specific evidence. Its runtime delivery-report protocol requires a typed assignment/evidence packet; if such a packet is not supplied, do not fabricate one or claim a runtime handoff occurred.
- `android-project-setup`: inspect the active Gradle/toolchain/module state before native Android work; use the checked-in wrapper, version catalog, official compatibility guidance, and focused Gradle verification. No Android module is present in the inspected baseline.
- `research`: prefer official platform documentation and standards; record sources, alternatives, uncertainty, and decision impact.
- `code-verification`: independently inspect exact SHA/diff, map requirements to observable evidence, and distinguish Pass/Partial/Fail/Inconclusive.
- `find-skills`: follow the official skills.sh discovery sequence—leaderboard first, then CLI search, then inspect candidate source, publisher, install signals, and security posture before adoption. Do not install a skill based on search ranking alone.

### Discovery result for this skill

- The installed skill catalog exposed the four requested specialist skills above but did not expose a separately installed `find-skills` skill.
- The official skills.sh documentation and leaderboard discovery pages were inspected.
- The command `npx --yes skills find "mobile runtime camera push notifications secure local storage Android iOS tablet adaptive UI"` was attempted and timed out in this environment.
- No third-party skill was installed or represented as vetted. This is a discovery limitation, not evidence that no relevant skill exists.

## 18. Primary references

Re-check official documentation for the exact target OS, framework, and plugin version before implementation. These sources establish platform contracts, not that Colorist has implemented or passed them.

### Repository authorities

- `AGENTS.md`: https://github.com/Rana-Essam-Amman/colorist/blob/main/AGENTS.md
- PWA product architecture: https://github.com/Rana-Essam-Amman/colorist/blob/main/docs/PWA_PRODUCT_ARCHITECTURE.md
- Architecture and ADRs: https://github.com/Rana-Essam-Amman/colorist/blob/main/docs/ARCHITECTURE.md
- API contract: https://github.com/Rana-Essam-Amman/colorist/blob/main/docs/BACKEND_API_CONTRACT.md
- Backend security model: https://github.com/Rana-Essam-Amman/colorist/blob/main/docs/BACKEND_SECURITY_MODEL.md

### Android

- Adaptive apps: https://developer.android.com/develop/adaptive-apps
- Window size classes: https://developer.android.com/develop/adaptive-apps/guides/use-window-size-classes
- Runtime permissions: https://developer.android.com/training/permissions/requesting
- Notification runtime permission and notification design: https://developer.android.com/develop/ui/compose/notifications/create-notification
- App-specific storage: https://developer.android.com/training/data-storage/app-specific
- Core app quality and device testing: https://developer.android.com/develop/adaptive-apps/quality-guidelines/core-app-quality
- Android offline-first architecture: https://developer.android.com/topic/architecture/data-layer/offline-first

### Apple platforms

- App lifecycle: https://developer.apple.com/documentation/uikit/managing-your-app-s-life-cycle
- Background execution sequence: https://developer.apple.com/documentation/uikit/about-the-background-execution-sequence
- Camera authorization: https://developer.apple.com/documentation/avfoundation/requesting-authorization-to-capture-and-save-media
- Camera capture setup: https://developer.apple.com/documentation/avfoundation/capture-setup
- iPad multitasking camera access: https://developer.apple.com/documentation/avkit/accessing-the-camera-while-multitasking-on-ipad
- Notification authorization: https://developer.apple.com/documentation/usernotifications/asking-permission-to-use-notifications
- Keychain Services: https://developer.apple.com/documentation/security/keychain-services
- Files and directories: https://developer.apple.com/documentation/technologyoverviews/files-and-directories
- Using the file system effectively: https://developer.apple.com/documentation/foundation/using-the-file-system-effectively

### Conditional Capacitor research — not a decision

- Capacitor overview: https://capacitorjs.com/docs
- Camera plugin: https://capacitorjs.com/docs/apis/camera
- Push notifications plugin: https://capacitorjs.com/docs/apis/push-notifications
- Local notifications plugin: https://capacitorjs.com/docs/apis/local-notifications
- Filesystem plugin: https://capacitorjs.com/docs/apis/filesystem
- Preferences plugin: https://capacitorjs.com/docs/apis/preferences

Capacitor documentation is included only as a conditional research source. It does not approve Capacitor, change ADR-001, or authorize installation.

## 19. Acceptance checklist

- [ ] Exact repository SHA and current instructions are recorded.
- [ ] Existing PWA-first product decision is preserved until formally amended.
- [ ] ADR-001 is explicitly BLOCKED; no framework is treated as selected.
- [ ] Phone, tablet, foldable, and resized-window behavior is specified and physically tested.
- [ ] Arabic RTL and English LTR are first-class and reviewed on devices.
- [ ] 2027 luxury identity passes real-device visual review and does not look AI-generated.
- [ ] Lifecycle, interruption, process death, resume, and stale-session behavior are tested.
- [ ] Camera permissions are contextual, minimal, revocable, and physically tested.
- [ ] Photo files, upload, cleanup, consent, and retention boundaries are explicit.
- [ ] Notification permission, APNs/FCM setup, delivery, payload safety, and deep links are independently verified.
- [ ] Local storage follows the approved allowlist; private salon data is not silently persisted.
- [ ] Offline actions cannot bypass API authorization, tenant isolation, or formula/safety gates.
- [ ] No client-to-database path or secret in a mobile bundle exists.
- [ ] Build/signing/store readiness is evidenced separately from source and CI.
- [ ] Every claimed capability has official authority and reproducible physical-device evidence.
- [ ] Missing evidence is UNKNOWN/BLOCKED; no simulator/mock/CI result is mislabeled as device proof.
- [ ] No production code, provider setting, live database, deployment, or feature gate is changed by this skill alone.

## 20. Required delivery report

For every task using this skill, report:

1. Exact repository, base SHA, branch, and head SHA.
2. ADR-001 status and any explicit Product Owner decision.
3. Changed files and proof of exact scope.
4. Platform/framework/plugin versions and permission/entitlement changes.
5. Device model, OS version, build SHA, test steps, and raw evidence for every device claim.
6. Camera, notification, storage, lifecycle, adaptive layout, RTL/LTR, and accessibility results.
7. CI checks against the exact latest PR head SHA.
8. Security/privacy findings and UNKNOWN/BLOCKED items with exact unblock conditions.
9. Store/provider/deployment actions not performed.
10. Explicit statement that no next skill or unrelated runtime capability was started.

A merged documentation skill is not proof of native implementation, device support, production release, or store approval.
