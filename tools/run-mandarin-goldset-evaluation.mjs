import { readFileSync, writeFileSync } from 'node:fs';
import { validateMandarinGoldset } from './validate-mandarin-goldset.mjs';
import { evaluateRankingCases, renderEvaluationMarkdown } from './evaluate-candidate-ranking.mjs';

const fixturePath = new URL('../fixtures/evaluation/mandarin-goldset.json', import.meta.url);
const dataset = JSON.parse(readFileSync(fixturePath, 'utf8'));
const validation = validateMandarinGoldset(dataset);
if (validation.errors.length) throw new Error(validation.errors.join('\n'));
const metrics = validation.eligibleCases.length ? evaluateRankingCases(validation.eligibleCases, 5) : null;
const report = {
  schemaVersion: 1,
  datasetId: dataset.datasetId,
  provenance: dataset.provenance,
  coverage: validation.coverage,
  metricsStatus: metrics ? 'ready-for-evaluation' : 'blocked-no-adjudicated-cases',
  metrics
};
writeFileSync(new URL('../reports/mandarin-goldset-evaluation.json', import.meta.url), JSON.stringify(report, null, 2) + '\n');
const markdown = [
  '# Mandarin Reviewed Gold-Set Evaluation',
  '',
  '> This report contains only adjudicated human-reviewed examples. An empty set is blocked, not a zero-score result.',
  '',
  `Status: ${report.metricsStatus}`,
  `Total cases: ${report.coverage.total}; adjudicated: ${report.coverage.adjudicated}; excluded: ${report.coverage.excluded}`,
  '',
  metrics ? renderEvaluationMarkdown(metrics) : 'No adjudicated cases are available. Do not claim Mandarin linguistic performance.'
].join('\n');
writeFileSync(new URL('../reports/mandarin-goldset-evaluation.md', import.meta.url), markdown);
console.log(`Mandarin gold-set status: ${report.metricsStatus}; ${report.coverage.adjudicated} adjudicated case(s).`);
