# IME-TW architecture and quality boundaries

Status: baseline documentation for the quality initiative. This document describes the current integration branch; it is not a proposal to refactor runtime code in this change.

## Runtime flow

```text
Keyboard UI (index.html, style.css, src/app.js)
  ├─ Layout and interaction definitions (src/layout.js, src/gesture.js)
  ├─ Input conversion and candidate ranking (src/engine.js, src/tps.js)
  ├─ Dictionary loading/parsing (src/dictdata.js)
  │    └─ Generated language data (data/*.tsv, data/ind/*.tsv)
  └─ Settings and local learning (src/settings.js + app.js local storage)
       └─ Android bridge (window.AndroidIME)
            ├─ InputMethodService / WebView host
            └─ Native settings persistence (SharedPreferences)
```

## Current responsibility map

| Area | Current files | Responsibility | Boundary to preserve |
| --- | --- | --- | --- |
| UI and composing | `index.html`, `style.css`, `src/app.js` | Render keyboard/candidates, manage composing buffer, commit/delete text | Browser DOM and Android bridge must remain outside pure conversion logic |
| Layout and gestures | `src/layout.js`, `src/gesture.js` | QWERTY/Dachen rows, symbol variants, language-priority ordering, gesture thresholds | Logical key order must not depend on viewport width or candidate count |
| Input engine | `src/engine.js`, `src/tps.js` | Normalize input, convert scripts, lookup/rank candidates | Keep deterministic functions testable in Node without DOM or Android APIs |
| Dictionary access | `src/dictdata.js` | Fetch bundled TSVs, parse rows, build Dictionary instances | Data parsing must validate format and report missing/empty resources |
| Data production | `tools/build-*.mjs`, `data/*.tsv`, `data/NOTICE.md` | Convert upstream corpora into runtime TSV files and document provenance | Preserve source snapshots/attribution; do not silently transform restricted source text |
| Web/PWA | `sw.js`, `manifest.webmanifest` | Installability and asset caching | Cache versioning must not mix application and dictionary versions |
| Android shell | `android/app/src/main/**` | InputMethodService, WebView, app settings and update UI | IME network isolation, secure-field behavior and bridge input validation need explicit tests |
| CI/release | `.github/workflows/**` | Node/browser/Android checks and publishing | Integration PRs must never publish Pages or production APKs |

## Refactoring sequence

1. Freeze the current behavior with unit, browser and Android regression tests.
2. Extract a typed/validated language-module contract from existing engine behavior; do not move conversion rules until parity tests exist.
3. Separate dictionary metadata (source, language, dialect, license, version, checksum, build command) from runtime rows.
4. Keep platform adapters thin: WebView/Android host translates platform events to the shared engine; it must not duplicate language rules.
5. Measure bundle size, dictionary load time, memory and candidate latency before introducing lazy loading or compiled indexes.

## Non-goals for this baseline

- No runtime refactor or behavior change.
- No claim that every listed language has a complete or production-ready lexicon.
- No neural model or cloud prediction.
- No main/gh-pages merge or production deployment.
