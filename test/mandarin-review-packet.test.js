import test from 'node:test';
import assert from 'node:assert/strict';
import { buildMandarinReviewPacket } from '../tools/build-mandarin-review-packet.mjs';

const source = {
  schemaVersion: 1,
  datasetId: 'blind-test',
  language: 'cmn',
  dialect: 'zh-TW',
  cases: [{
    id: 'case-1',
    input: 'input',
    context: 'project-authored context',
    candidates: [{ id: 'rank-1', text: '甲' }, { id: 'rank-2', text: '乙' }, { id: 'rank-3', text: '丙' }],
    baselineOrder: ['rank-1', 'rank-2', 'rank-3'],
    candidateOrder: ['rank-3', 'rank-2', 'rank-1'],
    goldOrder: ['rank-2', 'rank-3', 'rank-1'],
    relevance: { 'rank-1': 0, 'rank-2': 3, 'rank-3': 2 },
    split: 'test',
    leakageGroup: 'group-1',
    annotationStatus: 'adjudicated',
    review: { annotators: ['a', 'b'], adjudicator: 'c', reviewedAt: '2026-12-20' }
  }]
};

test('review packet excludes system rankings, labels, split and review metadata', () => {
  const packet = buildMandarinReviewPacket(source, 'annotator-a');
  const serialized = JSON.stringify(packet);
  for (const forbidden of ['baselineOrder', 'candidateOrder', 'goldOrder', 'relevance', 'adjudicator', 'leakageGroup', 'test']) {
    assert.ok(!serialized.includes(forbidden), `packet leaked ${forbidden}`);
  }
  assert.deepEqual(packet.cases[0].annotation.ratings, {});
  assert.equal(packet.cases[0].annotation.contextSufficient, null);
});

test('candidate order is stable per annotator and differs by annotator seed', () => {
  const a1 = buildMandarinReviewPacket(source, 'annotator-a');
  const a2 = buildMandarinReviewPacket(source, 'annotator-a');
  const b = buildMandarinReviewPacket(source, 'annotator-b');
  assert.deepEqual(a1, a2);
  assert.notDeepEqual(a1.cases[0].candidates.map(c => c.id), b.cases[0].candidates.map(c => c.id));
});

test('source case and candidate data remain unchanged', () => {
  const before = structuredClone(source);
  buildMandarinReviewPacket(source, 'annotator-a');
  assert.deepEqual(source, before);
});

test('invalid reviewer identity and duplicate candidate IDs are rejected', () => {
  assert.throws(() => buildMandarinReviewPacket(source, ' '), /annotator ID/);
  const broken = structuredClone(source);
  broken.cases[0].candidates[1].id = broken.cases[0].candidates[0].id;
  assert.throws(() => buildMandarinReviewPacket(broken, 'annotator-a'), /unique/);
});
