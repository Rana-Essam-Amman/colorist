---
name: colorist-ios-release-engineering
description: Govern evidence-based iOS project preparation, Xcode builds and tests, signing, IPA export, permissions and privacy declarations, versioning, TestFlight distribution, and release readiness for Colorist. Use before creating or changing any iOS release artifact or pipeline.
---

# Colorist iOS Release Engineering

**Skill status:** REVIEW_REQUIRED

## 1. Mission and scope

Define the controlled path for preparing and releasing a Colorist iOS application: project discovery, Xcode configuration, reproducible builds and tests, code signing, archive and IPA export, permissions and privacy declarations, version/build management, TestFlight, and release evidence.

This is a release-engineering policy. It does not create an iOS application, choose a mobile framework, enroll an Apple Developer account, create certificates or profiles, upload a build, invite testers, submit to App Review, deploy, or authorize a store release.

The release process must preserve:

- The approved web/PWA product boundary until a separate architecture decision authorizes native packaging.
- The existing API boundary and server-side tenant authorization.
- User privacy, salon/client confidentiality, consent, and safe handling of photos and consultation data.
- A polished, editorial 2027 luxury beauty experience, never a generic AI-generated template.
- Verifiable provenance from source commit to signed archive, exported IPA, TestFlight build, and eventual release.

## 2. Hard architecture gate: ADR-001 remains BLOCKED

**ADR-001 is BLOCKED. Capacitor is not selected, approved, implemented, or authorized.**

The current approved first-release product direction is an installable responsive PWA, not a separate native iOS or Android application. A native wrapper or a separate native client changes that product boundary.

Until ADR-001 is formally resolved by an approved ADR update and explicit Product Owner decision:

- Do not create an Xcode project, iOS target, Swift/Objective-C shell, Capacitor integration, native plugins, entitlements, app identifiers, provisioning profiles, signing certificates, IPA, TestFlight record, or App Store Connect release pipeline.
- Do not add a native framework or dependency as a workaround.
- Do not infer native approval from this skill, a successful web build, an iOS Simulator run, a CI workflow, or an Apple documentation example.
- Keep the existing PWA independently usable and preserve its documented offline/privacy limits.
- Treat all iOS project, signing, account, device, build, and release readiness claims as **UNKNOWN** unless independently verified against current repository/provider/device evidence.
- Stop the affected iOS implementation/release workstream while this gate remains blocked.

Unblocking requires all of the following, not merely a technical preference:

1. A reproducible POC for representative Colorist workflows.
2. A documented comparison of PWA-only, wrapper, and materially relevant alternatives.
3. Physical-device testing on supported iPhone and iPad hardware, including relevant lifecycle, camera, notification, storage, accessibility, RTL/LTR, and performance behavior.
4. Evidence that tenant privacy, consent, server authorization, and data retention remain intact.
5. Explicit Product Owner approval to amend the PWA-first decision.
6. A reviewed ADR recording the selected approach, constraints, and rollback/exit path.

## 3. Evidence-or-UNKNOWN release rule

Every material iOS release decision requires both:

- **Authority:** exact current repository evidence or a current official Apple/Xcode source applicable to the selected toolchain and OS versions.
- **Verification:** a reproducible test at the relevant boundary. Simulator evidence is acceptable for simulator-scoped behavior only; hardware-, permission-, camera-, notification-, signing-, or distribution-dependent claims require the relevant physical-device or Apple service evidence.

If either side is absent, contradictory, stale, or unavailable, mark the item **UNKNOWN** and **BLOCKED**. Do not infer success from conventional defaults, a skill, an old workflow, a screenshot, a build log excerpt, or a vendor claim.

For every release claim, record:

- Repository and exact source SHA.
- Xcode version and macOS runner/host version.
- SDK and deployment target.
- Scheme, configuration, destination, and build command.
- Test command, test plan, result bundle, and actual pass/fail/skip counts.
- Device model and iOS/iPadOS version for physical-device evidence.
- Bundle ID, marketing version, build number, signing team, signing identity type, and provisioning profile type (never secret contents).
- Archive identifier/checksum, export method, IPA checksum, and artifact provenance.
- App Store Connect build identifier and TestFlight processing/testing state, when applicable.
- Evidence artifact location and reviewer/owner.

A green CI run does not prove a physical-device test, successful signing with the production team, App Store Connect acceptance, TestFlight availability, or App Review approval.

## 4. Repository baseline inspected

Repository: `Rana-Essam-Amman/colorist`

Exact `main` SHA inspected for this skill:

`e7c73fec678399bc7dfeaed901fc2f1793ccdb1f`

Observed source facts at that revision:

- The approved product architecture describes the first client as an installable responsive PWA, not a separate native iOS application.
- The client uses React, TypeScript, Vite, and `vite-plugin-pwa`.
- The documented backend is Neon PostgreSQL + Neon Managed Auth + Hono on a Neon Function.
- The client must use the authenticated API boundary; it must not connect directly to PostgreSQL or contain privileged database credentials.
- The root repository listing contains web application, backend, docs, scripts, tests, and agent-skill content. No top-level Xcode project/workspace or native `ios/` project was present in that listing.
- The inspected `package.json` contains web build, test, typecheck, API build, and Playwright scripts; no iOS/Xcode build or test script was present.
- The repository's PWA architecture explicitly forbids service-worker caching of client profiles, consultation notes, photos, formula records, authentication responses, and outcome data.
- The architecture and mobile-runtime skills state ADR-001 is BLOCKED and Capacitor is not approved.

These are source observations at the recorded SHA only. Reinspect current `main` before any implementation. This baseline does not prove the absence of an iOS project in an external branch, a separate repository, a local workstation, or an Apple account. It does not prove that any Apple Developer Program membership, App Store Connect app record, signing identity, device, or TestFlight configuration exists.

## 5. Project discovery and toolchain integrity

Only after ADR-001 is formally unblocked:

1. Read `AGENTS.md`, `COLORIST-SYSTEM.md` if present, the current architecture/API/security authorities, release notes, and relevant CI workflows at the exact base SHA.
2. Inspect the repository tree before choosing a build path. Identify whether the project uses an Xcode project, workspace, Swift Package Manager, generated project (for example Tuist), or a reviewed cross-platform toolchain.
3. Discover schemes and targets from the project itself. Do not guess names:
   ```bash
   xcodebuild -list
   xcodebuild -showBuildSettings -scheme <discovered-scheme>
   xcrun simctl list devices available
   xcodebuild -version
   xcode-select -p
   ```
4. Pin and record the selected Xcode version, SDK, dependency resolution state, and runner image. Do not silently build with whichever Xcode happens to be preinstalled.
5. Resolve package dependencies from committed lockfiles/resolved files where supported. Do not introduce unpinned dependencies or update unrelated dependencies during release setup.
6. Confirm the deployment target and supported device families from approved product requirements and current Apple support documentation. If product support is not approved, mark it UNKNOWN/BLOCKED.
7. Keep generated project files reproducible. If project generation is used, record the generator version and exact generation command; never hand-edit generated output without updating its source definition.
8. Keep local secrets, signing material, provisioning profiles, API keys, and App Store Connect credentials out of Git, logs, artifacts, and chat.

## 6. Build and test workflow

### 6.1 Simulator build

Use the repository's actual project type and discovered scheme. Example for an Xcode workspace:

```bash
xcodebuild -workspace <workspace>.xcworkspace \
  -scheme <discovered-scheme> \
  -destination 'platform=iOS Simulator,id=<available-UDID>' \
  -derivedDataPath <isolated-derived-data-path> \
  build
```

For a project rather than a workspace, use `-project` only after confirming that is the actual repository structure. Do not invent a workspace, scheme, destination, or bundle identifier.

### 6.2 Automated tests

```bash
xcodebuild test \
  -workspace <workspace>.xcworkspace \
  -scheme <discovered-scheme> \
  -destination 'platform=iOS Simulator,id=<available-UDID>' \
  -resultBundlePath <unique-test-results>.xcresult
```

- Run the repository's focused unit, integration, and UI tests appropriate to the changed surface.
- Preserve the result bundle and record actual test counts and failures.
- Run static analysis and release-configuration builds where the project supports them.
- Validate clean checkout reproducibility; do not rely on untracked local generated files.
- Do not mark the release ready if required tests are absent, skipped, flaky without disposition, or run against a different commit.

### 6.3 Physical-device validation

A Simulator is not a physical iPhone or iPad. Before claiming device readiness, test the actual supported device families and OS versions. Record model, OS version, app build, signing method, steps, expected and actual results, and screenshots/log evidence.

At minimum, test:

- Fresh install, upgrade install, launch, relaunch, background/foreground, interruption, process termination, and session expiry.
- Authentication, sign-out, expired credentials, tenant switching, and server-side authorization failures.
- Camera/photo selection and cancellation, denied/restricted permission, permission revocation, and failure recovery where the app legitimately uses these capabilities.
- Push-notification authorization, registration, delivery, tap/deep-link behavior, and disabled/revoked states if push is approved and implemented.
- RTL Arabic and LTR English, text scaling, VoiceOver, keyboard/focus, safe areas, orientation/window changes, and accessibility settings.
- Network loss/recovery, API errors, stale sessions, and no leakage of private data into caches, logs, notifications, or local files.
- Representative salon staff tasks under realistic one-handed use.

A simulator test may support simulator-only acceptance criteria. It cannot satisfy a physical-device criterion.

## 7. Signing, identifiers, and entitlements

Only after ADR-001 approval and confirmed Apple Developer Program authority:

1. Confirm the legal app owner, Apple Developer team, App Store Connect access roles, and bundle identifier with the authorized account owner.
2. Treat the bundle identifier as a durable product identity. Apple documents that the identifier cannot be changed after the first build upload; obtain explicit approval before registering it.
3. Prefer Xcode automatic signing when it is compatible with the approved team workflow. If manual signing is required, document why and manage certificates/profiles through Apple's supported account controls.
4. Match the App ID, bundle identifier, signing team, distribution certificate, provisioning profile, entitlements, and distribution method. Validate every target and embedded extension independently.
5. Enable only capabilities required by an approved product feature. An entitlement is not a substitute for user consent, server authorization, or feature approval.
6. Use least privilege for Apple account roles and CI credentials. Prefer short-lived or narrowly scoped credentials where supported.
7. Store signing certificates/private keys, provisioning profiles, and App Store Connect API private keys only in approved secret storage. Never commit them or print them in logs. Do not ask the user to paste secrets into chat.
8. Document certificate/profile ownership, expiry monitoring, renewal, revocation, and recovery. Do not create or rotate production signing assets without explicit authorization.
9. Inspect the final signed archive's code signature, entitlements, embedded profiles, bundle identifiers, and nested frameworks. Fail closed on mismatches.

Official Apple sources:
- Preparing an app for distribution: https://developer.apple.com/documentation/xcode/preparing-your-app-for-distribution
- App Store Connect provisioning profile: https://developer.apple.com/help/account/provisioning-profiles/create-an-app-store-provisioning-profile/
- Distributing apps to development devices: https://developer.apple.com/documentation/xcode/distributing-apps-to-your-development-devices

## 8. Archive and IPA export

Only after architecture, account, signing, and device gates pass:

1. Archive the approved release scheme for a generic iOS device destination using the pinned Xcode toolchain. Do not archive for a Simulator when preparing a store distribution artifact.
2. Validate the archive in Xcode Organizer or the corresponding supported validation workflow before export/upload.
3. Export with the distribution method that matches the approved destination. An App Store Connect/TestFlight upload and a registered-device IPA export are different distribution paths.
4. If using `ExportOptions.plist`, generate and review it against the current Xcode export schema and actual signing setup. Do not copy stale export options blindly.
5. Confirm the exported artifact is an iOS `.ipa`, inspect its contents and signature, and calculate a cryptographic checksum.
6. Preserve the archive, export options, build logs, test result bundle, and checksum as controlled release evidence. Avoid publishing debug symbols or sensitive build metadata in public artifacts.
7. Never state that an IPA was produced unless the artifact exists and its signature, bundle ID, version/build, and checksum were inspected.

Apple documents that an archive is the input to distribution and that export/upload choices determine the resulting distribution path:
- https://developer.apple.com/documentation/xcode/distributing-your-app-for-beta-testing-and-releases
- https://help.apple.com/xcode/mac/current/en.lproj/dev23ea8b877.html

## 9. Permissions, privacy manifests, and data handling

Permission requests must be feature-driven, contextual, least-privilege, and tested on hardware. Never request a permission just because a framework supports it.

For every protected resource actually used:

- Identify the feature, data accessed, purpose, retention, destination, and server-side authorization requirements.
- Add only the corresponding purpose/usage-description keys required by Apple's current documentation.
- Write clear, specific, user-facing purpose strings in Arabic and English where both locales are supported. Do not use vague strings such as “for a better experience”.
- Request permission at the moment the user invokes the feature, not indiscriminately at first launch.
- Handle not-determined, granted, denied, restricted, and revoked states without dead ends or deceptive prompts.
- Test permission grant/deny/revoke flows on a physical device and verify that no access occurs before authorization.
- Do not use permissions to bypass tenant consent or application policy.

Privacy review must include:

- App privacy disclosures in App Store Connect, based on actual app and SDK behavior, not guesses.
- `PrivacyInfo.xcprivacy` for the app and relevant third-party SDKs when required.
- Required-reason API declarations that accurately reflect actual code and SDK usage.
- SDK inventory, data collection, tracking, diagnostics, photo handling, retention/deletion, and network destinations.
- No client profiles, consultation notes, photos, formula records, authentication responses, or outcome data in service-worker caches or unapproved local persistence.
- No sensitive salon/client content in push payloads, analytics, crash reports, screenshots, test fixtures, or logs.
- No real client/salon data in test or beta builds without the approved identity, tenant isolation, consent, retention/deletion, and release gates.

Official Apple sources:
- Protected resources and purpose strings: https://developer.apple.com/documentation/bundleresources/protected-resources
- Camera and media authorization: https://developer.apple.com/documentation/avfoundation/requesting-authorization-to-capture-and-save-media
- App Review purpose strings: https://developer.apple.com/help/app-review/guideline-reference/5-1-1-purpose-strings
- Privacy manifests: https://developer.apple.com/documentation/bundleresources/privacy-manifest-files
- Required-reason APIs: https://developer.apple.com/documentation/bundleresources/describing-use-of-required-reason-api

## 10. Versioning and build identity

Use the two Apple bundle version fields deliberately:

- `CFBundleShortVersionString`: user-visible marketing/release version.
- `CFBundleVersion`: build identifier for a particular iteration.

The repository's release policy must define who increments each value, where it is sourced, how CI enforces uniqueness/monotonicity, and how the values map to App Store Connect. Do not invent a version scheme from the existing web package version.

Before each distribution upload:

- Confirm the marketing version matches the intended App Store Connect version record.
- Increment the build value according to the approved policy and Apple's current format requirements.
- Confirm all app extensions and embedded targets have compatible version/build metadata.
- Verify the values in the built archive and exported IPA, not only in source settings.
- Prevent accidental reuse of a build number for a new upload.
- Record the source SHA and artifact checksum against the version/build pair.

Official references:
- https://developer.apple.com/documentation/xcode/preparing-your-app-for-distribution
- https://developer.apple.com/documentation/bundleresources/information-property-list/cfbundleshortversionstring
- https://developer.apple.com/documentation/bundleresources/information-property-list/cfbundleversion

## 11. TestFlight workflow

TestFlight is not authorized while ADR-001 is BLOCKED. After approval:

1. Confirm the Apple Developer Program membership and App Store Connect app record are active and owned by the correct team.
2. Confirm the app record bundle ID matches the signed archive exactly.
3. Validate the archive, upload the approved build, and wait for Apple's processing result.
4. Record the App Store Connect build ID, version/build, processing state, export compliance state, and any validation warnings/errors.
5. Start with internal testers and a controlled test plan. Add external testers only after required beta review and explicit release-owner approval.
6. Define tester cohorts, expiry/feedback process, crash monitoring, known limitations, and stop/rollback criteria before inviting testers.
7. Test the actual TestFlight-installed build on physical devices. A successful upload or “Ready to Test” state is not proof of functional acceptance.
8. Confirm no sensitive customer data is included in beta accounts or fixtures unless the separate privacy/security gates authorize it.
9. Do not submit to App Review or release publicly without explicit Product Owner approval.

Apple's current distribution overview:
https://developer.apple.com/documentation/xcode/distributing-your-app-for-beta-testing-and-releases

## 12. CI/CD and release provenance

Do not add an iOS workflow until ADR-001 is unblocked and an actual native build project exists.

When authorized, the workflow must:

- Run on a reviewed macOS/Xcode image with a pinned Xcode selection and explicit SDK/destination.
- Trigger only from reviewed pull requests/branches and a protected release path.
- Use least-privilege repository permissions and protected environments for signing/upload steps.
- Keep signing assets and App Store Connect credentials in protected secrets; never echo, upload, or cache them.
- Separate unsigned validation/testing from signing and distribution steps.
- Build and test the exact reviewed commit; do not rebuild an unreviewed mutable branch for release.
- Archive test results, build logs, source SHA, Xcode version, artifact checksums, and signing metadata without exposing secrets.
- Require explicit approval before TestFlight upload or App Store submission.
- Fail closed on missing signing configuration, unexpected entitlements, privacy-manifest errors, test failures, stale build identity, or provenance mismatch.
- Keep rollback/stop procedures documented. TestFlight build expiry and tester availability are not equivalent to a production rollback plan.
- Never assume GitHub-hosted macOS runners, Xcode versions, Apple credentials, or signing capabilities are available or free; verify current provider limits and account configuration before committing to a pipeline.

Use the repository's established CI/CD conventions only after confirming that they apply to Apple builds. The installed Vercel deployment skill is not an Apple signing or App Store Connect authority.

## 13. 2027 luxury product-quality gate

The iOS experience must look and behave like a mature, premium professional beauty product—not a generic AI-generated UI, developer console, or generic SaaS template.

Acceptance requires:

- Editorial, restrained, tactile, calm, and confident visual language consistent with the approved Colorist design system.
- High-quality Arabic-first RTL and English LTR typography, correct shaping, deliberate hierarchy, and consistent numeral/date/currency presentation.
- Purposeful spacing, carefully composed content density, premium interaction feedback, and polished loading/empty/error/blocked states.
- Authentic, rights-cleared product/salon imagery only. Never fabricate product photography, client portraits, manufacturer assets, or salon outcomes.
- No generic AI gradients, purple/blue glow, decorative glassmorphism, repetitive card grids, fake metrics, placeholder data, or ornamental animation.
- Native platform conventions used intentionally without losing the approved Colorist identity.
- Accessible contrast, Dynamic Type/text scaling, VoiceOver semantics, keyboard/focus behavior, reduced motion, and touch targets.
- Real-device screenshots and task-based review for supported iPhone/iPad sizes and orientations.
- Arabic RTL and English LTR review by a qualified reviewer; screenshots alone do not prove usability.

If any screen appears AI-generated, template-driven, fabricated, or inconsistent with the brand, mark that screen **BLOCKED** until reviewed and corrected. Do not claim “2027-ready” from a design description alone.

## 14. Release acceptance checklist

Every item is required unless explicitly marked not applicable with a reason and reviewer.

| Gate | Required evidence | Missing evidence |
|---|---|---|
| ADR-001 | Approved ADR update and Product Owner decision | BLOCKED |
| Native project | Current repository path, project type, schemes, targets, pinned toolchain | UNKNOWN / BLOCKED |
| Bundle identity | Approved App ID and matching App Store Connect record | BLOCKED |
| Build | Reproducible archive from exact reviewed SHA | BLOCKED |
| Tests | Required automated tests with result bundles and no unresolved failures | BLOCKED |
| Physical devices | Device/OS matrix with real-device results | BLOCKED |
| Signing | Valid matching identity, profile, entitlements, and signature inspection | BLOCKED |
| IPA | Exported artifact, checksum, metadata, and signature verification | BLOCKED |
| Permissions | Feature map, purpose strings, deny/revoke hardware tests | BLOCKED |
| Privacy | Data inventory, privacy manifest, SDK review, App Store disclosures | BLOCKED |
| Versioning | Verified marketing/build values and uniqueness | BLOCKED |
| TestFlight | App Store Connect processing and physical-device test evidence | BLOCKED |
| Visual quality | 2027 design review, RTL/LTR, accessibility, task evidence | BLOCKED |
| Operations | Monitoring, tester support, stop/rollback plan, release owner | BLOCKED |
| Approval | Explicit Product Owner release authorization | BLOCKED |

Final readiness must be exactly one of:

- **READY WITH EVIDENCE** — every required gate passes with linked evidence.
- **CONDITIONALLY READY** — only named non-blocking conditions remain, with owner and deadline.
- **NOT READY — BLOCKED** — one or more required gates are UNKNOWN, failed, or lack evidence.

Do not convert a BLOCKED or UNKNOWN item into a conditional pass.

## 15. Related skills and authority

Apply these skills within their actual scope:

- `ios-build-test`: Xcode project/scheme discovery, Simulator builds, test execution, and result capture. It does not prove physical-device behavior or Apple distribution readiness.
- `ios-debugger-agent`: reproducible iOS Simulator debugging and evidence collection. Its stated scope excludes physical devices.
- `deployments-cicd`: general CI/CD safety and provenance principles. It is Vercel-oriented and is not authority for Apple signing, Xcode, or App Store Connect.
- `pre-release-review`: release-scope, validation, operational-risk, and rollback review.
- `find-skills`: skill discovery only. A discovered skill is untrusted guidance until its source, applicability, and instructions are inspected.

The current repository architecture, `AGENTS.md`, approved ADRs, and official Apple documentation take precedence over third-party skill content.

## 16. Official Apple documentation index

- Distributing apps for beta testing and releases: https://developer.apple.com/documentation/xcode/distributing-your-app-for-beta-testing-and-releases
- Preparing an app for distribution: https://developer.apple.com/documentation/xcode/preparing-your-app-for-distribution
- Distributing to development devices: https://developer.apple.com/documentation/xcode/distributing-apps-to-your-development-devices
- Testing a release build: https://developer.apple.com/documentation/xcode/testing-a-release-build
- Xcode build settings: https://developer.apple.com/documentation/xcode/build-settings-reference
- App Store Connect provisioning profiles: https://developer.apple.com/help/account/provisioning-profiles/create-an-app-store-provisioning-profile/
- Privacy manifests: https://developer.apple.com/documentation/bundleresources/privacy-manifest-files
- Required-reason APIs: https://developer.apple.com/documentation/bundleresources/describing-use-of-required-reason-api
