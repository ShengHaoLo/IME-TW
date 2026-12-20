# Candidate Ranking Evaluation (Synthetic Software Fixture)

> This report evaluates deterministic fixture behavior only. It is not a measure of real-world linguistic quality.

Cases: 3 | NDCG cutoff: 5

| Language | Dialect | Profile | Cases | Baseline Top-1 | Candidate Top-1 | Δ Top-1 | Baseline MRR | Candidate MRR | Baseline NDCG | Candidate NDCG |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
|cmn|illustrative-Taiwan-Mandarin|cmn-TW-synthetic-demo-v1|3|0.667|1.000|0.333|0.833|1.000|0.877|1.000|

## Case-level results

| Case | Status | Baseline (Top-1 / MRR / NDCG) | Candidate (Top-1 / MRR / NDCG) |
|---|---|---:|---:|
|cmn-demo-reviewed-order|synthetic|0.000 / 0.500 / 0.631|1.000 / 1.000 / 1.000|
|cmn-demo-unknown-neutral|unknown|1.000 / 1.000 / 1.000|1.000 / 1.000 / 1.000|
|cmn-demo-unreviewed-neutral|unreviewed|1.000 / 1.000 / 1.000|1.000 / 1.000 / 1.000|
