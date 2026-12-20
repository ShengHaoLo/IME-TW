import { readFileSync, writeFileSync } from 'node:fs';
import { validateMandarinGoldset } from './validate-mandarin-goldset.mjs';
import { evaluateRankingCases } from './evaluate-candidate-ranking.mjs';

const fixturePath = new URL('../fixtures/evaluation/mandarin-goldset.json', import.meta.url);
const dataset = JSON.parse(readFileSync(fixturePath, 'utf8'));
const validation = validateMandarinGoldset(dataset);
if (validation.errors.length) throw new Error(validation.errors.join('\n'));
const metrics = validation.eligibleCases.length ? evaluateRankingCases(validation.eligibleCases, 5) : null;
const report = {
  schemaVersion: 1,
  datasetId: dataset.datasetId,
  language: dataset.language,
  dialect: dataset.dialect,
  profileId: dataset.profileId,
  provenance: dataset.provenance,
  coverage: validation.coverage,
  metricsStatus: metrics ? 'ready-for-evaluation' : 'blocked-no-adjudicated-cases',
  metrics
};
writeFileSync(new URL('../reports/mandarin-goldset-evaluation.json', import.meta.url), JSON.stringify(report, null, 2) + '\n');
const lines = [
  '# Mandarin Reviewed Gold-Set Evaluation',
  '',
  '> Headline metrics include adjudicated human-reviewed examples only. An empty set is blocked, not a zero-score result.',
  '',
  `Status: ${report.metricsStatus}`,
  `Dataset: ${report.datasetId} | Profile: ${report.profileId}`,
  `Total: ${report.coverage.total} | Draft: ${report.coverage.draft} | Double-annotated: ${report.coverage.doubleAnnotated} | Adjudicated: ${report.coverage.adjudicated} | Excluded: ${report.coverage.excluded}`,
  `By split: ${Object.entries(report.coverage.bySplit).map(([split, c]) => `${split}=${c.total} (draft ${c.draft}, double-annotated ${c.doubleAnnotated}, adjudicated ${c.adjudicated}, excluded ${c.excluded})`).join('; ')}`,
  ''
];
if (!metrics) {
  lines.push('No adjudicated cases are available. Do not claim Mandarin linguistic performance.');
} else {
  lines.push('| Language | Dialect | Profile | Cases | Baseline Top-1 | Candidate Top-1 | Baseline MRR | Candidate MRR | Baseline NDCG@5 | Candidate NDCG@5 |', '|---|---|---|---:|---:|---:|---:|---:|---:|---:|');
  for (const row of metrics.summaries) {
    lines.push(`|${row.language}|${row.dialect}|${row.profileId}|${row.caseCount}|${row.baseline.top1.toFixed(3)}|${row.candidate.top1.toFixed(3)}|${row.baseline.reciprocalRank.toFixed(3)}|${row.candidate.reciprocalRank.toFixed(3)}|${row.baseline.ndcgAtK.toFixed(3)}|${row.candidate.ndcgAtK.toFixed(3)}|`);
  }
}
writeFileSync(new URL('../reports/mandarin-goldset-evaluation.md', import.meta.url), lines.join('\n') + '\n');
console.log(`Mandarin gold-set status: ${report.metricsStatus}; ${report.coverage.adjudicated} adjudicated case(s).`);
