# Browser regression testing

IME-TW uses Playwright to verify real browser layout and basic input interactions.

## What is covered

- Chromium at 320px, 390px, and 1280px viewport widths.
- Keyboard rows remain flex rows with wrapping disabled.
- Every key remains visible inside keyboard bounds and keys do not overlap.
- Typing updates the composition buffer without changing keyboard key order.
- The symbol-layer slash key stays in its fixed slot immediately before Backspace.
- Browser runtime errors fail the suite.
- Screenshots and Playwright traces are saved under test-results/.

## Run locally

Terminal 1:

    python3 -m http.server 8080 --bind 127.0.0.1

Terminal 2:

    npm install --no-save --no-package-lock playwright@1.56.1
    npx playwright install chromium
    npm run test:e2e

The suite uses BASE_URL when provided; otherwise it tests http://127.0.0.1:8080.

## GitHub Actions

The Browser regression tests workflow runs on pushes to the harness branch and pull requests targeting integration/option-a-live-to-main. It runs existing unit tests and dictionary validation before browser tests. Screenshots and traces are uploaded as the ime-tw-browser-test-artifacts artifact for 14 days.

## Permissions and security

The workflow uses only GitHub Actions' read-only repository permission. It tests a local static server, does not need a Vercel token, does not access protected deployments, and does not change Vercel protection settings. No credentials or browser login state are stored in artifacts.
