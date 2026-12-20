# Option A integration audit — 2026-12-20

Scope: read-only audit of `integration/option-a-live-to-main` (created from `vigilant-adventure`) against the planned `main` integration. No application source has been merged into `main`; no deployment was triggered.

## Findings

### Blockers / high risk

1. **Android INTERNET permission conflicts with the original offline-only acceptance wording.**
   - `AndroidManifest.xml` declares INTERNET.
   - `UpdateChecker.kt` performs GitHub release version checks and APK downloads; WorkManager can schedule daily checks by default.
   - The IME WebView is separately restricted to bundled assets, and `test/network-isolation.test.js` checks this separation.
   - Decision needed in implementation: either retain opt-in/disableable update networking and explicitly revise the privacy acceptance criterion to “keyboard engine offline; updater network access disclosed and controllable”, or remove updater/network permission to meet a strict offline-app requirement. Do not describe the whole app as network-free while updater remains.

2. **Android release build is signed with the committed fixed debug key.**
   - `android/app/build.gradle` assigns the debug signing config to both debug and release.
   - `android/keystore/debug.p12.b64` is committed in the repository.
   - CI currently builds and publishes a debug APK. This may be acceptable for a clearly labelled test build, but it is not an acceptable production signing/release process. Production release signing must use a private secret-managed key, never a repository-stored debug key.

3. **Deploy workflow is branch-scoped to `vigilant-adventure`, but workflow_dispatch is also declared.**
   - Job-level `if` currently restricts the publish job to `refs/heads/vigilant-adventure`; retain that guard and ensure no integration PR event can publish to `gh-pages`.
   - Android workflow also publishes a release only on `vigilant-adventure`; preserve this guard until an explicit release/deployment migration is approved.

### Medium risk / implementation work

4. **The PR validation contract does not match the source package scripts.**
   - `package.json` currently defines `test` and `start`, but not `validate`.
   - The proposed acceptance checklist includes `npm run validate`; add a real validator or remove that command from the acceptance contract after agreeing on the replacement. Do not report it as passing before it exists.

5. **The live branch includes substantial dictionary data.**
   - `data/nan.tsv` currently has 16,694 lines.
   - Three Indigenous-language files that appeared empty in an earlier compare summary (`tsu.tsv`, `xnb.tsv`, `xsy.tsv`) are populated in the current branch snapshot (approximately 940, 949, 699 lines respectively).
   - Validate every TSV's actual row count, encoding, duplicate policy, parsing, source attribution and license before merging. File line counts are not proof of vocabulary coverage or quality.

6. **Keyboard layout stability needs explicit regression coverage.**
   - `src/layout.js` exports fixed logical rows and Dachen mapping; punctuation variants include slash.
   - `style.css` uses flex rows and flexible key sizing. Add DOM/browser layout tests at narrow and wide viewport widths and after candidate-row changes. Assert the slash key remains immediately to the right of period and key order never changes.

## Integration sequence

1. Add PR-triggered CI for this integration branch without enabling deploy/release jobs.
2. Compare and preserve main-only CI/docs/validation work; identify the correct MOE data pipeline and licensing representation rather than blindly copying either branch.
3. Integrate source in reviewable batches: core layout/engine/settings; data/build tooling; Android shell; workflows.
4. Add automated tests for privacy boundary, manifest permissions, release signing configuration, keyboard geometry, and data inventory.
5. Run Node tests, data validation, Android build and emulator smoke tests; inspect all workflow permissions and deployment conditions.
6. Request review and obtain explicit user approval before merging or deploying.

## Current status

- This audit is documentation only.
- No merge to `main`; no force push; no production deployment.
- Draft PR remains draft pending code integration and test evidence.
