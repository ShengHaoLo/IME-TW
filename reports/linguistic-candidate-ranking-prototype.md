# Linguistic Candidate Ranking Prototype — Validation Report

**Status:** experimental, opt-in prototype; Draft PR #74.  
**Base:** `integration/option-a-live-to-main`.  
**Head reviewed:** `32067951dac2bb5ec5c62e6a2a008ccfc022fbc8` (2026-12-20).  
**No merge to `main` or `gh-pages`; no production deployment.**

## Scope delivered

- Pure deterministic syntax/semantic score helper.
- Explicit `opts.linguisticRanking` engine opt-in; absent option leaves the existing ranking path unchanged.
- Separate raw and weighted syntax/semantic contributions in each scored candidate.
- Versioned schema, language and exact dialect scope, bounded scores and weights.
- Neutral handling for missing context, missing annotations and unreviewed annotations.
- Provenance required for annotations; `reviewed` status additionally requires reviewer identity and a parseable timestamp.
- Synthetic Mandarin fixture only; no third-party corpus, parser or model imported.
- Dedicated Node 20/22 workflow for this prototype branch and PR target.

## Internal review findings and actions

| Finding | Action |
|---|---|
| Schema version was not enforced | Require `schemaVersion: 1` |
| Dialect-specific annotations could cross profiles | Require exact dialect match for context and annotations |
| UPOS transition map could contain unknown uppercase labels | Validate both transition endpoints against the supported UPOS set |
| Annotation could contain no POS or semantic information | Require at least one annotation dimension |
| Reviewed status lacked traceable audit metadata | Require `reviewedBy` and parseable `reviewedAt` |
| Malformed candidate shapes could fail unclearly | Validate candidate text and optional language array |
| CI did not explicitly target the prototype branch | Add a dedicated Node 20/22 CI workflow |

## Automated validation

All checks passed for head `32067951dac2bb5ec5c62e6a2a008ccfc022fbc8`:

- Repository CI, Node 20/22: [run 50621703523](https://github.com/ShengHaoLo/IME-TW/actions/runs/50621703523).
- Prototype CI, Node 20/22 + dictionary validation: [run 50621703556](https://github.com/ShengHaoLo/IME-TW/actions/runs/50621703556).
- Playwright Chromium browser regression: [run 50621703544](https://github.com/ShengHaoLo/IME-TW/actions/runs/50621703544).
- Browser screenshots and traces: [artifact 17364206872](https://github.com/ShengHaoLo/IME-TW/actions/runs/50621703544/artifacts/17364206872), 14-day retention.

The browser regression validates the existing keyboard interface at its configured viewport sizes. It does not validate linguistic correctness or real Android IME behavior.

## Known limitations / remaining gates

1. The included example is synthetic and is not evidence of a correct Mandarin grammar or semantic relation.
2. `reviewedBy` and `reviewedAt` are traceability fields, not independent verification of reviewer identity or qualifications.
3. No real POS, morphological, dependency, semantic-role or word-sense annotation corpus is integrated.
4. No ranking weights have been calibrated against a held-out, language-reviewed dataset.
5. The current engine uses a broad `ind` runtime bucket; language-specific Indigenous profiles require an explicit runtime language identifier before they can be safely distinguished.
6. Native-speaker / language-specialist review is required before any real profile is enabled by default.
7. Any external corpus import requires release-specific license and underlying text-rights review.

## Deployment note

Vercel's automatic Preview deployment attempt for this PR was rejected by the Hobby plan's daily deployment limit (more than 100 deployments/day). No retry, protection change or production deployment was attempted. The latest source is validated by GitHub Actions, but a fresh Vercel Preview for this head is not available yet.

## Decision

**Keep PR #74 Draft.** Automated engineering checks pass, but linguistic validation, reviewed real annotations and independent review remain open. Do not merge to `main`, change `gh-pages`, enable real-language ranking by default, or deploy based only on these tests.
