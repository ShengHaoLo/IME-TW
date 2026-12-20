# Offline Candidate-Ranking Evaluation Harness

**Status:** software-pipeline evaluator; synthetic fixture only.  
**No claim:** metrics from this fixture do not estimate real language quality.

## Metrics

- **Top-1:** whether the first candidate has positive relevance.
- **MRR:** reciprocal rank of the first positively relevant candidate.
- **NDCG@k:** discounted cumulative gain using graded relevance, normalized by the ideal ranking at cutoff `k`.

The evaluator compares a baseline order with a candidate order for each case. It emits case-level results and mean metrics grouped by the exact `language + dialect + profileId` tuple. Different language or dialect profiles are never pooled.

## Unknown-data safety

Cases marked `unknown` or `unreviewed` must have exactly the same baseline and candidate order. The evaluator fails if those cases are reordered, making the neutral-unknown contract executable.

## Fixture and reports

The fixture `fixtures/evaluation/candidate-ranking-synthetic.json` is authored solely to test the evaluation pipeline. It contains a synthetic positive-ranking case and unknown/unreviewed neutral cases.

Run:

```sh
npm run evaluate:ranking
```

Outputs:
- `reports/candidate-ranking-evaluation.json`
- `reports/candidate-ranking-evaluation.md`

The CI workflow regenerates both files and requires a clean diff, ensuring deterministic output on Node 20 and 22.

## Limitations

- The fixture does not contain real linguistic judgments or corpus sentences.
- The relevance grades are software test expectations, not a gold standard.
- Metrics validate calculation and reporting only; they do not validate POS, syntax, semantics, word senses, or candidate quality.
- A future real evaluation set requires exact source/version/license metadata, underlying text-rights review, native-speaker or language-specialist annotation, and a held-out split.
- No corpus import, model training, input-time network access, telemetry, auto-correction, or production deployment is included.
