# Dependency security review

**Reviewed:** 2026-11-28  
**Scope:** Colorist frontend and API build/test toolchain

## Findings and remediation

The first API-foundation CI run exposed six npm audit findings in development/build tooling:

- **Critical — Vitest:** fixed by updating Vitest to 4.1.12. The advisory affects versions before 4.1.12.
- **High — Vite:** fixed by updating Vite to 7.3.8. This is above the audited affected range through 7.3.6.
- **Moderate — glob and minimatch through Workbox:** Workbox 7.4.1 currently declares a glob 11 range that cannot select the patched glob 14.0.2+ line; a nested minimatch path also remains below 11.0.1. Upstream issue: https://github.com/GoogleChrome/workbox/issues/3599.
- **Moderate — workbox-build dependency tree:** remains tied to the same Workbox build-tool dependency chain.

## Why no transitive override is applied

Do not force glob 14 or minimatch 11 into Workbox 7.4.1 without a compatible upstream release. Workbox maintainers/community reports document compatibility concerns with forcing minimatch 11 under glob 11 and potential precache-manifest regressions. A blind override could silently break PWA asset generation.

These remaining findings are in the build-time Workbox toolchain; they are not shipped as application runtime modules. They still matter to CI and developer workstations, so they are explicitly tracked and must be revisited when Workbox publishes compatible dependency ranges.

## CI policy

- CI prints the resolved audit findings for visibility.
- CI blocks high and critical advisories using `npm audit --audit-level=high`.
- Moderate Workbox dependency findings are documented rather than hidden or blindly overridden.
- Re-run the audit whenever dependencies change and before a production release.

## References

- Vitest advisory: https://github.com/advisories/GHSA-5xrq-8626-4rwp
- Vite advisories: https://github.com/advisories/GHSA-4w7w-66w2-5vf9
- Glob advisory: https://github.com/advisories/GHSA-3g3m-2fjr-6pw4
- Minimatch advisory: https://github.com/advisories/GHSA-g3hv-75wg-m249
- Workbox dependency issue: https://github.com/GoogleChrome/workbox/issues/3599
