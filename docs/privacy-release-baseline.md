# Privacy and release security baseline

Status: findings verified from the integration branch snapshot; remediation decisions remain open.

## Verified findings

| Severity | Finding | Evidence | Required decision/control |
| --- | --- | --- | --- |
| High | Android app requests `INTERNET` for the update checker | `android/app/src/main/AndroidManifest.xml`; `UpdateChecker.kt` uses GitHub HTTPS URLs and WorkManager | Describe the keyboard engine as offline, not the entire app. Decide whether automatic update checks remain opt-out or whether strict app-wide offline behavior is required. |
| High | Release build uses the fixed debug signing configuration | `android/app/build.gradle` maps both debug and release to `signingConfigs.debug`; debug key material is committed under `android/keystore/` | Restrict this key to test builds. Production signing must use a separately managed private key in CI secrets and must never be committed. |
| High | Publishing workflows are branch-sensitive | `.github/workflows/deploy-live.yml` and Android release workflow are intended to publish from `vigilant-adventure` | Retain explicit branch guards; integration branches and PR events must not publish to `gh-pages` or production Releases. |
| Medium | Update check defaults to enabled | `UpdateChecker.autoCheckEnabled()` defaults to true; periodic work runs daily when enabled | Expose clear opt-in/opt-out controls and explain exactly what endpoints are contacted. |
| Medium | Local learning data is stored in WebView localStorage | `src/app.js` stores preference, unigram, bigram and trigram maps locally | Document retention, clear/export controls and secure-input non-learning behavior; test that password fields do not update learning state. |

## Privacy wording

The current implementation supports this narrower statement only:

> The keyboard's composing and candidate-generation path uses bundled local resources. The Android app's optional update checker can contact GitHub to check for and download updates; no typing content is intended to be transmitted by that updater.

Do not claim the whole Android application has no network access while the manifest retains `INTERNET`.

## Release controls before production

- Separate debug/test signing from production signing.
- Store production signing material only in a protected secret store; restrict access and rotate if exposed.
- Require review and green CI before release.
- Keep Pages and Android publishing branch guards explicit and test them in workflow conditions.
- Do not let PR validation workflows inherit deployment credentials.
- Record artifact checksum, source commit, version code/name and release approval.
- Keep a rollback procedure and preserve the last known-good artifact.

## Scope limitation

This is a repository-level static review, not a penetration test or a complete Android privacy audit. Secure-field behavior, WebView bridge attack surface, backup/data retention, and actual network traffic still require dedicated tests on an emulator or device.
