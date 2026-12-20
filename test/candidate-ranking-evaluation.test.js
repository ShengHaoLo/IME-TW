import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { evaluateRankingCases, rankingMetrics, renderEvaluationMarkdown } from '../tools/evaluate-candidate-ranking.mjs';

const fixture = JSON.parse(readFileSync(new URL('../fixtures/evaluation/candidate-ranking-synthetic.json', import.meta.url), 'utf8'));

test('Top-1 and reciprocal rank use the first relevant candidate', () => {
  const result = rankingMetrics(['wrong', 'right'], { right: 2, wrong: 0 }, 5);
  assert.equal(result.top1, 0);
  assert.equal(result.reciprocalRank, 0.5);
});

test('NDCG uses graded relevance and the requested cutoff', () => {
  const result = rankingMetrics(['low', 'high'], { high: 3, low: 1 }, 1);
  assert.ok(Math.abs(result.ndcgAtK - (1 / 7)) < 1e-12);
  const full = rankingMetrics(['high', 'low'], { high: 3, low: 1 }, 2);
  assert.equal(full.ndcgAtK, 1);
});

test('ideal ranking has NDCG 1 and empty relevant set has zero metrics', () => {
  assert.equal(rankingMetrics(['a', 'b'], { a: 2, b: 1 }).ndcgAtK, 1);
  assert.deepEqual(rankingMetrics([], { a: 1 }), { top1: 0, reciprocalRank: 0, ndcgAtK: 0 });
  assert.deepEqual(rankingMetrics(['x'], {}), { top1: 0, reciprocalRank: 0, ndcgAtK: 0 });
});

test('metrics reject duplicate candidates and invalid relevance values', () => {
  assert.throws(() => rankingMetrics(['a', 'a'], { a: 1 }), /unique/);
  assert.throws(() => rankingMetrics(['a'], { a: -1 }), /non-negative/);
  assert.throws(() => rankingMetrics(['a'], { a: 1 }, 0), /positive integer/);
});

test('fixture evaluation separates language, dialect and profile partitions', () => {
  const report = evaluateRankingCases(fixture.cases, 5);
  assert.equal(report.caseCount, 3);
  assert.equal(report.summaries.length, 1);
  assert.equal(report.summaries[0].caseCount, 3);
  assert.equal(report.summaries[0].language, 'cmn');
  assert.equal(report.summaries[0].dialect, 'illustrative-Taiwan-Mandarin');
});

test('candidate ordering improves synthetic Top-1, MRR and NDCG for the reviewed fixture case', () => {
  const report = evaluateRankingCases(fixture.cases, 5);
  const item = report.cases.find(row => row.id === 'cmn-demo-reviewed-order');
  assert.equal(item.baseline.top1, 0);
  assert.equal(item.candidate.top1, 1);
  assert.ok(item.delta.reciprocalRank > 0);
  assert.ok(item.delta.ndcgAtK > 0);
});

test('unknown and unreviewed cases must preserve baseline order', () => {
  const bad = structuredClone(fixture.cases);
  bad[1].candidateOrder.reverse();
  assert.throws(() => evaluateRankingCases(bad), /must preserve baseline order/);
});

test('evaluation case IDs must be unique', () => {
  const bad = structuredClone(fixture.cases);
  bad[1].id = bad[0].id;
  assert.throws(() => evaluateRankingCases(bad), /duplicate evaluation case id/);
});

test('empty evaluation is deterministic and has no group summaries', () => {
  const report = evaluateRankingCases([]);
  assert.equal(report.caseCount, 0);
  assert.deepEqual(report.summaries, []);
  assert.equal(renderEvaluationMarkdown(report), renderEvaluationMarkdown(report));
});

test('Markdown report is deterministic and clearly labels synthetic scope', () => {
  const report = evaluateRankingCases(fixture.cases, 5);
  const markdown = renderEvaluationMarkdown(report);
  assert.match(markdown, /Synthetic Software Fixture/);
  assert.match(markdown, /not a measure of real-world linguistic quality/);
  assert.match(markdown, /cmn-demo-unknown-neutral/);
});


test('different language and dialect profiles are never pooled', () => {
  const extra = {
    ...structuredClone(fixture.cases[1]),
    id: 'nan-demo-unknown-neutral',
    language: 'nan',
    dialect: 'Tâi-lô-demo',
    profileId: 'nan-demo-profile'
  };
  const report = evaluateRankingCases([...fixture.cases, extra]);
  assert.equal(report.summaries.length, 2);
  assert.deepEqual(report.summaries.map(row => row.language), ['cmn', 'nan']);
});
