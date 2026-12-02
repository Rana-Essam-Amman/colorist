---
name: colorist-android-release-engineering
description: Govern Android project readiness, signing, release builds, Android App Bundles, permission review, versioning, physical-device verification, Play internal testing, and controlled Android release evidence for Colorist. Use before creating or releasing any Android artifact.
---

# Colorist Android Release Engineering

**Skill status:** REVIEW_REQUIRED

## 1. Mission and scope

Define the evidence-led release process for an Android Colorist application: project/toolchain readiness, package identity, signing, release variants, AAB generation and inspection, permissions, versioning, device testing, internal distribution, release gates, and recovery.

This is a release-engineering governance skill. It does not create an Android app, select a mobile framework, authorize a store release, provision Play Console, generate or store signing secrets, configure provider accounts, or deploy application code.

The release process must preserve Colorist's professional salon purpose, privacy boundaries, and approved 2027 luxury visual identity. A successful Gradle build or uploaded AAB is not evidence that the product is safe, store-ready, or acceptable to salon staff.

## 2. Hard architecture gate: ADR-001 remains BLOCKED

**ADR-001 is BLOCKED. Capacitor is not selected, approved, implemented, or authorized.**

The approved first-release product direction in `docs/PWA_PRODUCT_ARCHITECTURE.md` is an installable responsive PWA, not a separate native Android/iOS application. A native Android project or Capacitor wrapper would extend or supersede that boundary and must not be introduced by this skill.

Until ADR-001 is formally unblocked:

- Do not create `android/`, Gradle wrapper files, Android Studio project files, manifests, native plugins, signing configurations, Play Console records, or Android release workflows.
- Do not add Capacitor, React Native, or an alternative native framework.
- Do not treat this skill, a sample project, a successful PWA install, an emulator, or a documentation example as framework approval.
- Keep the existing PWA independently usable.
- If an Android-specific task is requested before approval, record the affected implementation and release capability as **UNKNOWN / BLOCKED**, explain the exact missing decision/evidence, and stop.
- Do not reinterpret a user request to document Android release engineering as permission to build or publish a native app.

Unblocking requires all of the following, recorded in an updated ADR and approved by the Product Owner:

1. A reproducible proof-of-concept using representative Colorist workflows.
2. Comparative evidence against the existing PWA and material platform alternatives.
3. Physical-device testing on the intended Android hardware and supported OS versions.
4. Measured performance, lifecycle, permission, storage, accessibility, RTL, and tablet behavior.
5. A security/privacy review of the chosen bridge, plugins, local storage, and data paths.
6. Explicit Product Owner approval to amend the PWA-first product decision.
7. A reviewed ADR that names the selected platform, scope, limitations, and rollback path.

A missing item keeps ADR-001 BLOCKED. Do not silently substitute an architecture preference.

## 3. Verified repository baseline

Repository: `Rana-Essam-Amman/colorist`

Main SHA inspected while authoring this skill:

`ef7c34aec6135e57476aadee7b84b3de768bdece`

Observed source facts at that revision:

- The approved first client is React + TypeScript + Vite as an Arabic-first responsive PWA.
- `docs/PWA_PRODUCT_ARCHITECTURE.md` explicitly describes the PWA as the first-release client, not a separate native Android/iOS application.
- The repository tree contains no Android Gradle project, `settings.gradle(.kts)`, `gradlew`, Android manifest, or Android module at this SHA.
- The inspected tree has web/backend CI and a manual Neon Function deployment workflow; no Android AAB build or Play publishing workflow was found.
- The backend contract is a Hono API backed by Neon PostgreSQL and Neon Managed Auth. Android clients, if later approved, must use the same authenticated API boundary and must never connect directly to PostgreSQL.
- Production deployment, live schema, feature-gate activation, and real salon-record readiness are separate from source merges and CI.

These are repository observations at the recorded SHA, not claims about future revisions. Reinspect exact `main`, workflow files, manifests, lockfiles, ADRs, and platform projects before any implementation or release task.

## 4. Evidence-or-UNKNOWN release rule

Every material release decision requires both:

- **Authority:** exact current repository evidence or a current official Android / Google Play source applicable to the selected toolchain and target SDK.
- **Verification:** a reproducible check at the boundary being claimed. Device-dependent behavior requires a physical Android device.

For every claim, record:

- Repository and exact commit SHA.
- Official source URL, relevant version/date, and what it establishes.
- Gradle wrapper, JDK, Android Gradle Plugin, Kotlin, compile SDK, target SDK, and dependency versions where applicable.
- Build variant, application ID, versionCode, versionName, and artifact SHA-256.
- Device manufacturer/model, Android version/build, test account/data classification, test steps, expected and actual result.
- Logs, screenshots, test reports, signing-certificate fingerprints, and artifact provenance as appropriate.

Classify evidence as **PASS**, **PARTIAL**, **FAIL**, **INCONCLUSIVE**, or **UNKNOWN**. Missing authority or verification is **UNKNOWN / BLOCKED**. CI, emulators, mocks, screenshots, and a Play upload alone must never be represented as physical-device proof.

Keep these states distinct:

1. Source committed.
2. PR merged.
3. CI passed for the exact candidate SHA.
4. Android artifact built.
5. Artifact signed with the expected upload certificate.
6. Artifact installed and exercised on physical devices.
7. Artifact uploaded to a Play testing track.
8. Testers received and exercised the build.
9. Store review / production rollout approved.
10. Production release monitored.

Evidence for one state does not imply the next.

## 5. Android project and toolchain readiness

Only after ADR-001 is approved:

1. Read `AGENTS.md`, the current ADR, PWA architecture, API contract, backend security model, mobile-runtime skill, UI-design skill, and current release instructions.
2. Inspect the actual repository tree and current Android module. Do not assume the module is named `app`.
3. Inspect the checked-in Gradle wrapper, wrapper distribution, JDK requirement, Android Gradle Plugin, Kotlin plugin/compiler, compile SDK, target SDK, min SDK, version catalog, dependency lock state, and CI runner image.
4. Verify compatibility using the official Android Gradle Plugin / Gradle / JDK / Kotlin compatibility documentation for the exact versions. Never copy a version matrix from an old skill or select versions by the word “latest”.
5. Preserve existing dependency and build conventions. Use the checked-in wrapper; do not install a different global Gradle and do not use dynamic dependency versions.
6. Discover modules and tasks from the actual project:
   - `./gradlew projects --console=plain`
   - `./gradlew tasks --all --console=plain`
   - `./gradlew help --console=plain`
7. Keep framework/toolchain migrations separate from feature or design work. Do not bundle package rename, AGP/Kotlin/Gradle migration, plugin adoption, permission expansion, and release pipeline changes into one unbounded PR.
8. Record why every native dependency exists, its maintenance/release state, license, transitive dependencies, permissions, data handling, and supported Android versions.
9. Stop at the first actionable toolchain/build error; diagnose the root cause before changing versions or dependencies.

The following commands are examples only. Replace `:app` only after discovering the real module and task names:

```bash
./gradlew help --console=plain
./gradlew :<module>:assembleDebug --console=plain
./gradlew :<module>:testDebugUnitTest --console=plain
./gradlew :<module>:lintDebug --console=plain
./gradlew :<module>:bundleRelease --console=plain
```

Do not run these commands against this repository baseline: no Android Gradle project exists at the recorded SHA.

## 6. Application identity and environment separation

Before producing a distributable artifact, obtain an approved Android identity record:

- Final application ID / package name.
- Display name and approved brand assets.
- Minimum supported Android version and device classes.
- Compile SDK and target SDK selected from current official requirements.
- VersionCode allocation policy and user-facing versionName policy.
- Deep-link / App Link hosts and verification evidence.
- Release environment and API origin.
- Data-safety, privacy-policy, support, and store metadata owners.

The application ID becomes a durable release identity. Google Play fixes the package name after the first artifact is uploaded for that app listing. Treat any package-name change as a new-app / migration decision, not a routine refactor.

Separate development, internal QA, staging, and production configuration. Do not let a debug/internal build silently point at production or use real salon/customer records. Build-time configuration is not authorization: the API must authenticate and authorize every protected operation server-side.

Do not place database URLs, Neon owner credentials, API secrets, privileged tokens, signing passwords, or private keys in the APK/AAB, source, assets, logs, or client-readable build configuration.

## 7. Build variants and release configuration

Use Android Gradle build types and product flavors only where they express a real, documented release distinction.

Minimum conceptual separation:

- **debug:** debuggable, test-only configuration, non-production identity where appropriate.
- **internal/staging:** release-like behavior with isolated backend/configuration and explicitly approved synthetic test data.
- **release:** non-debuggable, production configuration, optimized and signed only through the approved release path.

Rules:

- Inspect the final merged manifest for every variant; source manifests alone are insufficient.
- Verify application ID, endpoints, feature flags, exported components, network security config, cleartext policy, debuggability, minification/obfuscation, and embedded assets per variant.
- Do not create a “staging” flavor by copying debug settings without reviewing debuggability, signing, app ID, API origin, and data access.
- Do not rely on client-side feature flags to authorize formula generation, chemical execution, tenant access, or any gated server capability.
- Keep release builds reproducible from a tagged/reviewed commit and a recorded toolchain snapshot.
- Review R8/ProGuard rules and mapping-file retention if minification is enabled. Never publish mapping files or diagnostic artifacts containing secrets or private user data.

## 8. Signing and key custody

### 8.1 Play App Signing model

For a new Google Play app, evaluate and document Play App Signing. The normal model separates:

- **App signing key:** used by Google Play to sign APKs delivered to users.
- **Upload key:** held by the publisher and used to sign the AAB uploaded to Play.

Do not conflate the two keys. Record the expected certificate SHA-256 fingerprints and verify them against Play Console after enrollment.

The signing choice is a long-lived identity and recovery decision. It must be approved before the first Play upload. Do not create a keystore casually or reuse a key from an unrelated application.

### 8.2 Secret handling

- Never commit `.jks`, `.keystore`, private keys, passwords, signing properties, service-account JSON, or Play publishing credentials.
- Never paste signing material into chat, issues, PRs, logs, or screenshots.
- Use protected CI secrets / protected environments or a controlled local signing process. Restrict access to the smallest set of release operators.
- Keep secret-bearing steps isolated; do not expose secrets to untrusted pull-request code or arbitrary fork workflows.
- Do not echo environment variables, print signing properties, enable shell tracing around secret use, or upload secret-bearing workspaces as artifacts.
- Maintain an encrypted, access-controlled backup and documented recovery owner/process. Verify recovery readiness without exposing private material.
- Separate upload-key rotation/reset from app-signing-key rotation. Use the Play Console's documented recovery process; never assume a lost key can be regenerated locally.
- If key custody, certificate identity, or recovery status is unknown, stop release signing.

### 8.3 Signing verification

For each candidate release:

1. Confirm the signing configuration is bound only to the intended release variant.
2. Run the discovered Gradle `signingReport` task and inspect the variant/certificate metadata.
3. Build the candidate artifact from the exact reviewed SHA.
4. Verify the AAB signature and compare its signer certificate fingerprint with the approved upload certificate.
5. Confirm the artifact contains no private signing material or secrets.
6. Record artifact SHA-256, signer fingerprint, build run, source SHA, and toolchain versions.

Do not use `apksigner` to sign an AAB. Android's documented AAB upload flow uses the upload key and Play App Signing; `apksigner` is for APK signing.

## 9. Android App Bundle (AAB) production and validation

Google Play distribution for new apps uses Android App Bundles. Build an AAB from the approved release variant using the discovered Gradle task, commonly `bundleRelease` for a module named `app`.

Example only after module/task discovery:

```bash
./gradlew :<module>:bundleRelease --no-daemon --console=plain
```

Before accepting the artifact:

- Confirm the task used the intended release variant and exact source SHA.
- Confirm the expected application ID, versionCode, versionName, min/target SDK, ABI/density/language configuration, and merged manifest.
- Confirm signing status and the upload certificate fingerprint.
- Run the current official `bundletool` validation / inspection flow. Where practical, generate device-specific APK sets from the AAB and install those generated APKs on the physical test device.
- Inspect the bundle contents and manifest for accidental secrets, debug endpoints, test-only components, unnecessary permissions, unapproved SDKs, and unexpected assets.
- Record file size and SHA-256; retain the exact tested AAB as the release candidate.
- Ensure the artifact uploaded to Play is byte-for-byte the artifact that passed internal verification. Do not rebuild after testing and silently upload a different file.

A debug AAB or debug-signed APK is not a production release candidate. An AAB build success does not prove installation, update, runtime behavior, Play acceptance, or production readiness.

## 10. Versioning and compatibility

Use Android's two distinct version fields:

- `versionCode`: monotonically increasing positive integer used for update ordering and downgrade prevention.
- `versionName`: human-readable release label shown to users.

Rules:

- Never reuse or decrease a versionCode for a Play release.
- Allocate versionCode from one documented source of truth; prevent parallel release branches from allocating the same value.
- Keep versionName meaningful and consistent with the product's release policy; do not infer versionName from Git commit count.
- Check Play Console's current versionCode and track state before allocating the next candidate.
- Record the mapping: Git SHA → versionCode/versionName → AAB SHA-256 → Play track.
- Test upgrade from the previous supported release, not only clean install.
- Database/API compatibility must be backward-compatible with every client version still in supported circulation. A mobile binary rollout does not guarantee every client updates immediately.
- A rollback normally means halting or reducing rollout and shipping a corrected higher versionCode; do not plan an impossible downgrade to a lower versionCode.
- A package ID, signing identity, or data migration change requires a separate reviewed decision.

## 11. Permissions and manifest review

Permissions must be derived from an approved user-facing capability, not copied from a plugin template.

For every permission, maintain a matrix with:

- Permission and Android API/OS conditions.
- Exact feature requiring it and responsible product owner.
- Manifest declaration and merged-manifest proof.
- Runtime request timing and user-facing rationale.
- Denial, revocation, limited-access, unavailable-device, and recovery behavior.
- Physical-device test evidence.
- Store disclosure / Data safety impact.

Rules:

- Ask only when the user invokes the feature that needs the permission.
- Explain the purpose in plain language and allow cancellation.
- Check permission state each time the protected operation is attempted.
- Gracefully degrade when denied or revoked; do not block unrelated salon work.
- Prefer Android system pickers and narrow scoped access when they satisfy the workflow; do not request broad media/file access by default.
- Do not request microphone, location, contacts, Bluetooth, health, background location, or broad storage permissions without a separately approved product requirement.
- If camera capture is not part of the approved Android release scope, do not add camera permission.
- If notifications are used, verify current Android notification permission behavior for the target OS, including Android 13+ `POST_NOTIFICATIONS`, notification channels, user denial, and settings revocation.
- Inspect the final merged manifest for plugin-added permissions and remove unjustified declarations.
- Verify exported activities/services/receivers, intent filters, pending-intent mutability, deep links, network security, and cleartext traffic policy.
- Test permission grant, denial, repeated denial/permanent denial, revocation in Settings, and app restart on a physical device.

A permission declared in a manifest is not proof of user consent or successful feature behavior. A permission prompt shown once is not proof that permission remains granted.

## 12. Target SDK and Play policy compliance

The Play target API requirement is time-sensitive. At the time this skill was authored (2026-12-02), the official Android Developers target API page states that, from 2026-08-31, new apps and app updates submitted to Google Play must target Android 16 / API level 36 or higher, with listed platform-category exceptions.

This is a dated snapshot, not a permanent constant. Before every submission:

1. Re-check the current official target API requirement and effective date.
2. Confirm the exact app category and any applicable exception.
3. Review behavior changes between the current target and the required target.
4. Update runtime permission and privacy behavior as needed.
5. Run tests on supported OS versions, including the newest target OS.
6. Record the source date, target API, exception decision, and test evidence.

Do not set `targetSdk`, `compileSdk`, or `minSdk` from habit. `minSdk` is a product/support decision; `compileSdk` and `targetSdk` require compatibility and policy review. Never raise target SDK without reviewing behavior changes and physical-device regression tests.

Also review the current Play Console policy requirements for privacy policy, Data safety, app access, content rating, ads, account deletion where applicable, SDK declarations, financial/health/sensitive-data policies, and store listing accuracy. Do not claim compliance based only on a checklist or a successful upload.

## 13. Testing strategy and physical-device evidence

### 13.1 Build and automated checks

Run only tasks that exist in the actual project and record exact output:

- Gradle configuration / help.
- Debug assemble and release bundle tasks.
- Unit tests for release-sensitive logic.
- Android instrumented tests.
- Lint and static analysis.
- Dependency/license and vulnerability review.
- Manifest/permission checks for every build variant.
- AAB inspection and signature verification.
- API contract, authentication, tenant isolation, and negative authorization tests against controlled synthetic data.

Emulators and Gradle-managed devices are useful for repeatable automated coverage. They do not replace physical-device testing for release acceptance.

### 13.2 Pin and use physical devices

Use an explicit device serial for every adb command. First inventory:

```bash
adb devices -l
```

If multiple devices are connected, use `adb -s <serial>` for all commands. Record manufacturer/model, Android release, security patch/build, ABI, screen density/size, and app build SHA.

Install and launch the release-equivalent APKs generated from the candidate AAB (for example via `bundletool build-apks` and `bundletool install-apks` after checking current tool syntax). Do not test only a debug build and infer release behavior.

### 13.3 Required release test matrix

At minimum, test on one physical Android phone representative of the supported range. Add physical tablet/foldable coverage if those form factors are declared supported.

| Area | Required scenarios | Evidence |
|---|---|---|
| Install | Fresh install from internal track / generated APK set | Device identity, install logs, first-launch result |
| Upgrade | Update from previous supported build with same package/signing identity | Data continuity, no unexpected reset or crash |
| Signing | Verify delivered app signer against Play App Signing certificate | Certificate fingerprint and Play Console evidence |
| Startup | Cold/warm launch, process death, resume | Screen recording/logcat; no crash or stale state |
| Network | Offline, slow, interrupted, restored | Safe errors; server-authoritative actions stay blocked offline |
| Identity | Expired session, logout, revoked membership, tenant switch | No cross-tenant or stale-session disclosure |
| Permissions | Grant/deny/revoke/settings changes for every declared permission | Device permission state and expected degraded behavior |
| Camera/media | Only if separately approved and implemented | Capture/picker, cancellation, rotation, upload, cleanup |
| Notifications | Only if separately approved and implemented | Permission, channel, receipt, tap/deep link, revoked permission |
| RTL/UI | Arabic RTL, mixed English, numerals, system font scaling, keyboard, touch | Physical screenshots and task completion |
| Accessibility | TalkBack, focus order, touch target, contrast, text scaling | Device walkthrough and issue record |
| Form factors | Supported compact/expanded layouts, rotation, split-screen/fold | Device screenshots and workflow evidence |
| Security | Inspect logs, exported components, app storage, backups, network policy | No secrets/private records exposed; negative tests |
| Release behavior | Non-debuggable build, crash reporting policy, update path | Build config evidence and runtime logs |

For every scenario record exact steps, expected/actual result, tester, timestamp, device/OS, build SHA, test data classification, and evidence artifact. Use synthetic data until all real-data gates are separately approved.

### 13.4 Release acceptance

A candidate is blocked if any required physical-device scenario is missing, any crash/data-loss/tenant-isolation issue remains, signing identity is uncertain, an unjustified permission is present, the release points at an unintended API environment, or the AAB tested differs from the artifact submitted.

## 14. Google Play internal testing

Internal testing is a distribution stage, not production release approval.

Before using it:

- Confirm the Play Console app record and package identity are approved.
- Verify Play App Signing enrollment and upload-key certificate.
- Upload the exact AAB that passed artifact verification.
- Select the internal testing track and the intended tester list.
- Provide a feedback route and release notes that describe the test scope honestly.
- Verify tester eligibility, opt-in link, install availability, and track version.
- Confirm that the installed app reports the expected versionCode/versionName and backend environment.
- Collect structured feedback and crash/ANR evidence without collecting unnecessary personal or salon data.
- Verify the update path by releasing a higher versionCode to the same track.
- Do not assume internal testing is exempt from security/privacy review; do not use it to bypass production policy or data safeguards.

Google Play's documented internal testing track supports up to 100 selected testers. Re-check the current Play Console limit and rules before configuring a track. The existence of an internal track or successful upload does not prove testers installed or exercised the app.

Do not create a Play Console app, invite testers, upload an AAB, or publish a testing release unless the user separately authorizes that operational action.

## 15. CI/CD and artifact provenance

Use GitHub Actions or the repository's approved CI platform only after a native project is authorized.

Required controls:

- Trigger Android validation on relevant Android source, Gradle, manifest, and release configuration changes.
- Build and test the exact PR head SHA; report the SHA alongside every result.
- Use a pinned JDK and checked-in Gradle wrapper; record Android SDK / build-tools versions.
- Pin CI actions to reviewed immutable SHAs where repository policy requires it.
- Run untrusted PR validation without signing or Play publishing credentials.
- Expose signing secrets only to a protected release environment after review and approval.
- Separate CI validation, signed internal artifact creation, Play upload, and production rollout into distinct jobs/permissions/approvals.
- Use least-privilege Play publishing credentials and do not print or persist credentials in logs/artifacts.
- Retain the AAB, SHA-256, build metadata, test reports, and provenance for the approved retention period.
- Prevent a different commit or rebuilt artifact from being substituted after testing.
- Require explicit release-owner approval before any Play upload or rollout.

The installed `deployments-cicd` skill provides useful CI/CD safety principles for scoped deployments and protected credentials, but its Vercel deployment commands do not publish Android AABs and must not be misapplied as an Android release mechanism.

Do not use the Neon Function deployment workflow to release Android. Backend deployment, database migration, feature-gate activation, and Play distribution are independent operations with independent approvals.

## 16. 2027 Colorist product and visual release gate

The Android release must preserve the approved Colorist brand and professional salon workflow:

- Editorial luxury beauty identity: restrained, tactile, calm, confident, and exceptionally legible.
- Approved palette and typography; Arabic RTL and English LTR must both be deliberately reviewed.
- Authentic, rights-cleared brand/product imagery only. No fabricated product imagery, synthetic salon/client portraits, or unlicensed assets.
- No generic AI-generated purple/blue gradients, neon glow, glassmorphism, decorative AI chat bubbles, generic dashboard cards, fake KPI tiles, or developer-console presentation.
- No placeholder or fabricated production data.
- Motion must be purposeful, subtle, interruptible, and never slow a salon task.
- Primary actions must be reachable and clear for staff using a phone while standing.
- Blocked, warning, review, and permission states must be truthful, accessible, and understandable without internal codes.
- Formula generation, chemical execution, AI prediction, and manufacturer-rule mutation remain disabled unless separate product, professional, and safety approvals authorize them.

Release review requires screenshots and task walkthroughs from the actual physical device, Arabic/English review, accessibility review, and explicit Product Owner acceptance. A polished emulator screenshot alone is insufficient. If the interface looks AI-generated, template-driven, or visually generic, mark the release **BLOCKED** pending redesign and retest.

## 17. Release stages, rollback, and incident readiness

Keep these stages separate:

1. Source PR and review.
2. Exact-SHA CI validation.
3. Release candidate AAB build.
4. Signature, manifest, dependency, and artifact inspection.
5. Physical-device verification.
6. Internal testing track.
7. Closed/open testing if separately approved.
8. Production rollout authorization.
9. Staged production rollout and monitoring.

Before production rollout, document:

- Release owner and explicit approval.
- Exact source SHA, versionCode/versionName, AAB SHA-256, signer fingerprints.
- Play track and rollout percentage.
- Known issues and support contact.
- Monitoring/alert coverage and incident owner.
- Stop/rollback decision procedure.
- API compatibility and backend release dependencies.
- Data migration and recovery implications, if any.

If a release causes crashes, data loss, privacy/security exposure, incorrect salon workflow, or backend incompatibility: halt or reduce rollout using the current Play Console controls, preserve evidence, assess affected users/data, and prepare a corrected higher versionCode. Do not promise that Google Play can downgrade installed clients. Backend rollback and database restoration are separate procedures; never apply a database rollback automatically as part of an Android rollback.

No production rollout, live data enablement, backend deployment, migration, or feature-gate activation is authorized by this skill.

## 18. Skills and discovery protocol

Use the following skills as procedural guidance, not as evidence that Colorist has a working Android application:

- `android-project-setup`: inspect actual project modules and wrapper; preserve version catalogs and existing conventions; verify AGP/Gradle/Kotlin/JDK compatibility from current official sources; use focused Gradle tasks. It explicitly discourages generic templates, dynamic versions, and broad unrelated upgrades.
- `android-debugger-agent`: pin one explicit adb target; discover real Gradle tasks; build/install; capture UI hierarchy, screenshots, and focused logcat; replay the same steps after a fix. UI Automator and emulator evidence supplement, but do not replace, physical-device release evidence.
- `deployments-cicd`: apply its scoped deployment, protected credential, reviewed artifact, and approval-gate principles. Vercel-specific deployment commands are not Android build or Play publishing tools.
- `pre-release-review`: assess scope, validation, risk, operations, release evidence, and rollback readiness before approving a release. Keep missing checks visible and block when required evidence is absent.
- `find-skills`: use the official skills.sh sequence: inspect the leaderboard first, run `npx skills find <query>`, then inspect candidate source, publisher reputation, install signals, and security posture before recommending or installing. Never install a skill based only on ranking.

### Discovery record

- The installed skill catalog exposed the Android project setup, Android debugger, Vercel deployment/CI, and pre-release review skills. It did not expose a separately installed `find-skills` skill.
- The upstream `find-skills` source from `vercel-labs/skills` was inspected directly. Its process requires leaderboard-first discovery, CLI search, then source/publisher/install-signal review before adoption.
- The skills.sh leaderboard was inspected. The `find-skills` entry is published by `vercel-labs/skills`; popularity is a discovery signal only, not a security guarantee.
- The CLI command `npx --yes skills find "Android release engineering signing app bundle AAB Play internal testing"` was attempted in this environment and timed out. No candidate Android release skill was installed or represented as vetted.
- This is a tooling limitation, not evidence that no Android release skill exists.

## 19. Primary authorities

Re-check all version-sensitive pages on every release. The following sources establish platform requirements and workflows; they do not prove Colorist implementation or readiness.

### Repository authorities

- `AGENTS.md`: https://github.com/Rana-Essam-Amman/colorist/blob/main/AGENTS.md
- PWA product architecture: https://github.com/Rana-Essam-Amman/colorist/blob/main/docs/PWA_PRODUCT_ARCHITECTURE.md
- Architecture / ADRs: https://github.com/Rana-Essam-Amman/colorist/blob/main/docs/ARCHITECTURE.md
- Backend API contract: https://github.com/Rana-Essam-Amman/colorist/blob/main/docs/BACKEND_API_CONTRACT.md
- Backend security model: https://github.com/Rana-Essam-Amman/colorist/blob/main/docs/BACKEND_SECURITY_MODEL.md
- Mobile runtime governance: https://github.com/Rana-Essam-Amman/colorist/blob/main/.agents/skills/colorist-mobile-runtime/SKILL.md

### Android / Google Play official documentation

- Android build overview: https://developer.android.com/build
- Android Gradle Plugin release notes: https://developer.android.com/build/releases/gradle-plugin
- Gradle / AGP compatibility: https://developer.android.com/build/releases/gradle-plugin#updating-gradle
- Build from the command line: https://developer.android.com/build/building-cmdline
- Build variants: https://developer.android.com/build/build-variants
- Sign your app / Play App Signing: https://developer.android.com/studio/publish/app-signing
- Build for release: https://developer.android.com/build/build-for-release
- Android App Bundles: https://developer.android.com/guide/app-bundle
- Test an App Bundle: https://developer.android.com/guide/app-bundle/test
- Bundletool: https://developer.android.com/tools/bundletool
- App versioning: https://developer.android.com/studio/publish/versioning
- Runtime permissions: https://developer.android.com/training/permissions/requesting
- Android 13 notification permission: https://developer.android.com/develop/ui/views/notifications/notification-permission
- Target API level requirements: https://developer.android.com/google/play/requirements/target-sdk
- Build-managed devices: https://developer.android.com/studio/test/managed-devices
- Core app quality: https://developer.android.com/docs/quality-guidelines/core-app-quality
- Play internal testing: https://support.google.com/googleplay/android-developer/answer/9845334
- Prepare and roll out a Play release: https://support.google.com/googleplay/android-developer/answer/9859348

### Skills discovery

- skills.sh leaderboard: https://skills.sh/
- Skills CLI documentation: https://www.skills.sh/docs
- `find-skills` source: https://github.com/vercel-labs/skills/tree/main/skills/find-skills

## 20. Acceptance checklist

- [ ] Exact repository SHA and current instructions are recorded.
- [ ] ADR-001 is explicitly BLOCKED or has a formally approved update; no framework is silently selected.
- [ ] Existing PWA-first product decision is preserved until formally amended.
- [ ] Android project/module/toolchain exists and is verified before any Gradle command is claimed.
- [ ] JDK, Gradle wrapper, AGP, Kotlin, SDK, and dependencies are compatible and pinned.
- [ ] Application ID, environment separation, versionCode/versionName policy, and target API are approved.
- [ ] Build variants and merged manifests are inspected.
- [ ] Signing model, upload-key custody, backup/recovery, and certificate fingerprints are verified.
- [ ] Release AAB is built from the reviewed SHA and validated with current official tooling.
- [ ] Artifact SHA-256 and exact tested artifact are recorded.
- [ ] Permission inventory is minimal, contextual, and physically tested for grant/deny/revoke.
- [ ] Play target API and current policy requirements are rechecked on the release date.
- [ ] Physical-device install, update, lifecycle, identity, network, RTL, accessibility, and security tests pass.
- [ ] Internal testing is independently verified; no upload/tester install is assumed.
- [ ] CI credentials are protected and untrusted PR code cannot access signing or publishing secrets.
- [ ] The 2027 visual identity passes real-device Product Owner review and does not look AI-generated.
- [ ] Rollout stop/rollback and incident owners are documented.
- [ ] No production release, provider setup, backend deployment, migration, or feature gate is activated without separate approval.
- [ ] Missing evidence is explicitly UNKNOWN/BLOCKED; no CI, emulator, or documentation claim is mislabeled as device proof.

## 21. Required delivery report

For every task using this skill, report:

1. Repository, exact base/head SHA, branch, and changed-file scope.
2. ADR-001 status and the explicit approval authorizing any Android implementation.
3. Android module, application ID, toolchain versions, SDK levels, and dependency changes.
4. Build variant, Gradle tasks, test commands, and exact results.
5. Signing model, signer/upload certificate fingerprints, and secret-handling evidence (never secret values).
6. AAB location, SHA-256, signature/manifest inspection, and artifact provenance.
7. Permission inventory and merged-manifest diff.
8. Physical device model/OS/build, test steps, and raw evidence.
9. Internal test track, tester/install evidence, and feedback status if used.
10. Current Play policy/target API source and compliance evidence.
11. Visual/RTL/accessibility review and Product Owner decision.
12. CI checks against the exact latest PR head SHA.
13. Rollout/rollback readiness and explicit operational actions not performed.
14. Every UNKNOWN/BLOCKED item with the exact evidence or approval needed to unblock it.

A documentation skill, successful CI run, generated AAB, or internal upload is not proof of production Android readiness or a Play Store release.
