import { readFileSync, writeFileSync } from 'node:fs';
import { evaluateRankingCases, renderEvaluationMarkdown } from './evaluate-candidate-ranking.mjs';

const fixturePath = new URL('../fixtures/evaluation/candidate-ranking-synthetic.json', import.meta.url);
const fixture = JSON.parse(readFileSync(fixturePath, 'utf8'));
if (fixture.schemaVersion !== 1 || !fixture.provenance?.kind || !fixture.provenance?.reference) {
  throw new Error('Evaluation fixture requires schemaVersion 1 and provenance');
}
const report = evaluateRankingCases(fixture.cases, 5);
const json = JSON.stringify({
  schemaVersion: report.schemaVersion,
  fixture: fixture.provenance,
  purpose: fixture.purpose,
  ...report
}, null, 2) + '\n';
writeFileSync(new URL('../reports/candidate-ranking-evaluation.json', import.meta.url), json);
writeFileSync(new URL('../reports/candidate-ranking-evaluation.md', import.meta.url), renderEvaluationMarkdown(report));
process.stdout.write(`Evaluated ${report.caseCount} synthetic ranking cases across ${report.summaries.length} language/profile partitions.\n`);
