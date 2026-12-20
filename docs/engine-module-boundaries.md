# IME-TW engine module boundaries

Status: architecture baseline proposal. This phase must preserve current behavior.

## Current observed entry point

The integration branch exposes `src/engine.js` as the central input-engine module. It currently combines script conversion and dictionary lookup concerns and imports `src/tps.js`. Dictionary data is consumed through `src/dictdata.js`; browser/UI state and keyboard layout live outside the pure engine. The opt-in linguistic ranker is being developed separately in PR #74 and must remain disabled by default.

This is a preliminary map, not a complete call-graph audit. Each extraction must be preceded by repository-level import/export inspection and characterization tests.

## Target boundaries

1. **Input normalization** — Unicode normalization, tone stripping, script/key conversion and canonical input representation.
2. **Language adapters** — language-specific parsing/conversion rules; no cross-language grammar assumptions.
3. **Dictionary providers** — read-only lookup, source metadata and language/dialect partitioning.
4. **Candidate ranking** — legacy ranking as the compatibility default; opt-in linguistic ranking as an injected strategy.
5. **Composition/session state** — buffer, caret, candidate selection and commit lifecycle.
6. **Presentation adapter** — maps engine outputs to UI state; no DOM access in pure engine modules.

## Migration rules

- Add characterization tests before moving code.
- Extract one boundary per PR/commit; retain compatibility exports until callers migrate.
- Do not alter candidate order, language priority, tone handling, punctuation behavior or keyboard layout as part of structural extraction.
- Keep data immutable and avoid new runtime network access.
- Keep language and dialect profiles isolated.
- Keep optional linguistic ranking off unless the caller explicitly opts in.

## Required baseline

Before extraction, record:
- Node 20 and 22 unit-test results;
- current candidate-order fixtures for Mandarin, Taiwanese Hokkien, Hakka, Indigenous languages and English where available;
- browser regression at 320px, 390px and 1280px;
- reproducible input-to-candidate latency measurements with warm/cold conditions;
- bundle/file-size baseline for shipped runtime assets.

## Proposed sequence

1. Generate module/import map and identify public exports.
2. Add contract tests around existing engine functions.
3. Define typed-by-schema data contracts (plain JS objects with runtime validation).
4. Extract pure normalization helpers first.
5. Extract language adapters one at a time.
6. Separate dictionary provider interface without changing dictionary payload format.
7. Add ranking strategy interface; preserve legacy strategy as default.
8. Report candidate-order and latency deltas after each step.

## Stop conditions

Stop and split the change if any baseline candidate order changes, language/dialect data crosses profiles, offline behavior changes, browser layout regresses, or performance degrades beyond a documented threshold.

No production deployment or main/gh-pages changes are in scope.

## First extraction completed

The first low-risk extraction moves the `Dictionary` index/lookup class from `src/engine.js` into `src/dictionary.js`. The engine re-exports the same class for compatibility, while `src/dictdata.js` imports the implementation directly. Existing consumers can keep importing `Dictionary` from the engine entry point during migration.

New characterization tests cover:
- identical class identity through the compatibility export;
- exact lookup and prefix completion ordering;
- frequency ordering with stable ties;
- continuation ordering;
- empty lookup behavior.

This is a structural extraction only. Candidate ranking algorithms and dictionary row formats are unchanged. The extraction and normalization characterization tests now pass in Node 20/22; the latest Chromium regression also passes.

## Second extraction: input normalization

The mixed-input normalization helpers now live in `src/normalization.js`. The engine re-exports the same functions for compatibility, and `dictdata.js` imports normalization directly rather than depending on the engine module. This removes the previous dictionary-data → engine dependency edge.

The engine-only standard-Bopomofo detection remains in `engine.js`; language-specific parsing and candidate generation are not moved in this step.

## Benchmark harness

Run `npm run bench:engine` to measure five representative language paths (Mandarin, Hokkien, Hakka, Amis and English). The report includes first-query latency after dictionary loading and warm p50/p95 across 150 samples after warm-up. This is a repeatable local comparison harness, not full application cold-start latency and not a CI performance gate. Compare measurements on the same machine/runtime and investigate material regressions before accepting further extraction work.


The first recorded latency baseline is in `reports/engine-benchmark-baseline.md`. On GitHub-hosted runners, all five representative queries returned their expected candidates; warm p95 ranged from 0.160–0.483 ms on Node 20 and 0.257–0.664 ms on Node 22. These measurements occur after dictionary loading and are not mobile-device or cold-start guarantees.
