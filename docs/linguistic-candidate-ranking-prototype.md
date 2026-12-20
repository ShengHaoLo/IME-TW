# Opt-in Offline Linguistic Candidate Ranking Prototype

**Status:** experimental prototype; not a production language profile.  
**Scope:** candidate ordering only; no input rewriting, correction, network access or telemetry.

## Design

The existing dictionary, tone, language-priority and personal-context ranking remains the default. The linguistic scorer is called only when a caller explicitly passes `opts.linguisticRanking` to `candidates()`.

The scorer is a pure function in `src/linguistic-ranking.js`. It consumes:
- a language-scoped, versioned profile;
- optional context annotations (UPOS and semantic types);
- candidate annotations keyed by `language|candidate text`;
- provenance for every candidate annotation.

The profile contains independent syntax-transition and semantic-compatibility maps. Scores are bounded to [-2, 2], weights to [0, 2]. The scorer reports raw and weighted contributions separately, plus the profile identity and annotation review state.

## Example

```js
import { candidates } from './src/engine.js';
import fixture from './fixtures/linguistic/mandarin-synthetic.json' with { type: 'json' };

const ranked = candidates(buffer, dicts, order, 40, prefer, {
  linguisticRanking: fixture
});
```

The fixture is deliberately project-authored synthetic data. Its labels and weights exist to exercise the software interface; they are **not** a statement that the example is a validated Mandarin grammar rule or semantic fact.

## Data contract

- `schemaVersion: 1`, `profile.id`, positive integer `version`, and `language` are mandatory.
- Optional `dialect` identifies a specific variety; it must not be silently inherited by another language or dialect.
- `weights.syntax` and `weights.semantic` are independent bounded weights.
- `syntaxTransitions` keys use `UPOS>UPOS` (for example, `PRON>VERB`).
- `semanticCompatibility` keys use `TYPE>TYPE`.
- Context and candidate annotations must match the profile language and exact dialect scope. A general profile (no dialect) cannot silently consume dialect-specific annotations.
- Candidate annotations require a UPOS and/or semantic type plus provenance (`kind`, `reference`, `reviewStatus`).
- Review states are `synthetic`, `unreviewed` and `reviewed`; `reviewed` records must include `reviewedBy` and a parseable `reviewedAt` timestamp. These fields provide traceability, not independent proof of reviewer qualifications.

## Ranking semantics

For each candidate:

```text
syntaxContribution   = syntaxTransitionScore * weights.syntax
semanticContribution = mean(known semantic pair scores) * weights.semantic
total                 = syntaxContribution + semanticContribution
```

Only explicitly present rules contribute. Missing context, missing candidate annotations, language mismatch, unreviewed annotations, or absent compatibility entries contribute zero. Synthetic annotations are accepted only to exercise test fixtures; real profiles should use specialist-reviewed annotations. Zero-score candidates retain their original relative order (stable tie-break). Unknown data is neutral, not a negative signal.

The optional scorer runs after the existing local context-LM ordering and before non-dictionary extras. It does not change dictionary records or persist annotations.

## Safety and validation boundaries

1. Structural validation checks schema version, language/dialect scope, UPOS labels and transitions, score ranges, provenance, and reviewer audit fields.
2. Unit tests check deterministic ordering, stable ties, unknown neutrality, language isolation and explainable contributions.
3. These checks do not establish grammatical correctness, semantic truth, annotation quality or corpus representativeness.
4. The included Mandarin fixture is synthetic and explicitly marked not linguistically validated.
5. Real profiles require source/version/license review and native-speaker or language-specialist review before default use.
6. Do not copy UD, Sinica, NAER, Hakka or Indigenous corpus sentences into fixtures without a dataset-specific rights review.
7. No parser/model is bundled; no input-time network access, telemetry, automatic correction or deployment is introduced.

## Acceptance test command

`npm test`

The feature remains opt-in. Calls without `opts.linguisticRanking` follow the existing ranking path unchanged.
