import test from 'node:test';
import assert from 'node:assert/strict';
import { validateMandarinGoldset } from '../tools/validate-mandarin-goldset.mjs';

const base = {
  schemaVersion: 1,
  datasetId: 'cmn-test',
  language: 'cmn',
  dialect: 'zh-TW',
  profileId: 'cmn-tw-v1',
  provenance: { kind: 'project-authored', licenseStatus: 'not-applicable', textRightsStatus: 'not-applicable', attribution: 'project-authored test fixture' },
  cases: []
};
const adjudicated = () => ({
  id: 'case-1',
  input: 'example input',
  candidates: [{ id: 'a', text: '候選甲' }, { id: 'b', text: '候選乙' }],
  baselineOrder: ['a', 'b'],
  candidateOrder: ['b', 'a'],
  goldOrder: ['b', 'a'],
  relevance: { a: 0, b: 3 },
  split: 'test',
  leakageGroup: 'group-1',
  annotationStatus: 'adjudicated',
  rationale: 'Candidate B fits the stated context.',
  annotations: [
    { annotatorId: 'annotator-1', completedAt: '2026-12-20', contextSufficient: true, ratings: { a: 0, b: 3 }, rationale: 'B matches the context.' },
    { annotatorId: 'annotator-2', completedAt: '2026-12-20', contextSufficient: true, ratings: { a: 1, b: 3 }, rationale: 'B is the best fit.' }
  ],
  review: { annotators: ['annotator-1', 'annotator-2'], adjudicator: 'reviewer-1', reviewedAt: '2026-12-20' }
});

test('empty rights-safe template validates but has no evaluation-eligible cases', () => {
  const result = validateMandarinGoldset(base);
  assert.deepEqual(result.errors, []);
  assert.equal(result.coverage.total, 0);
  assert.deepEqual(result.coverage.bySplit, {
    train: { total: 0, draft: 0, doubleAnnotated: 0, adjudicated: 0, excluded: 0 },
    dev: { total: 0, draft: 0, doubleAnnotated: 0, adjudicated: 0, excluded: 0 },
    test: { total: 0, draft: 0, doubleAnnotated: 0, adjudicated: 0, excluded: 0 }
  });
  assert.equal(result.eligibleCases.length, 0);
});

test('adjudicated case requires two annotators, adjudicator, timestamp and rationale', () => {
  const dataset = structuredClone(base);
  dataset.cases = [adjudicated()];
  const result = validateMandarinGoldset(dataset);
  assert.deepEqual(result.errors, []);
  assert.equal(result.eligibleCases.length, 1);
  assert.deepEqual(result.eligibleCases[0].candidateOrder, ['候選乙', '候選甲']);
});

test('unreviewed and double-annotated cases are excluded from headline metrics', () => {
  const dataset = structuredClone(base);
  const item = adjudicated();
  item.annotationStatus = 'double-annotated';
  delete item.goldOrder;
  delete item.relevance;
  item.review = { annotators: ['annotator-1', 'annotator-2'] };
  item.candidateOrder = item.baselineOrder;
  dataset.cases = [item];
  const result = validateMandarinGoldset(dataset);
  assert.deepEqual(result.errors, []);
  assert.equal(result.eligibleCases.length, 0);
  assert.equal(result.coverage.excluded, 1);
});

test('non-adjudicated cases cannot reorder baseline candidates', () => {
  const dataset = structuredClone(base);
  const item = adjudicated();
  item.annotationStatus = 'draft';
  item.candidateOrder = ['b', 'a'];
  dataset.cases = [item];
  assert.ok(validateMandarinGoldset(dataset).errors.some(e => e.includes('must preserve baseline order')));
});

test('external data requires separately verified annotation license and text rights', () => {
  const dataset = structuredClone(base);
  dataset.provenance = { kind: 'licensed-external', licenseStatus: 'verified', textRightsStatus: 'pending', attribution: 'source' };
  const result = validateMandarinGoldset(dataset);
  assert.ok(result.errors.some(e => e.includes('separately verified')));
  assert.ok(result.errors.some(e => e.includes('sourceUrl, exact release')));
});

test('adjudicated cases require independent annotators and review evidence', () => {
  const dataset = structuredClone(base);
  const item = adjudicated();
  item.review.annotators = ['same', 'same'];
  item.review.adjudicator = '';
  item.rationale = '';
  dataset.cases = [item];
  assert.ok(validateMandarinGoldset(dataset).errors.some(e => e.includes('requires two distinct annotators')));
});

test('leakage groups cannot cross train/dev/test splits', () => {
  const dataset = structuredClone(base);
  const a = adjudicated();
  const b = { ...adjudicated(), id: 'case-2', split: 'train' };
  dataset.cases = [a, b];
  assert.ok(validateMandarinGoldset(dataset).errors.some(e => e.includes('crosses dataset splits')));
});

test('duplicate candidate IDs are rejected', () => {
  const dataset = structuredClone(base);
  const item = adjudicated();
  item.candidates[1].id = 'a';
  dataset.cases = [item];
  assert.ok(validateMandarinGoldset(dataset).errors.some(e => e.includes('invalid or duplicate candidate')));
});

test('relevance grades must cover candidate IDs and stay within 0..3', () => {
  const dataset = structuredClone(base);
  const item = adjudicated();
  item.relevance = { a: 4, b: 0 };
  dataset.cases = [item];
  assert.ok(validateMandarinGoldset(dataset).errors.some(e => e.includes('relevance must map')));
});

test('duplicate case IDs are rejected', () => {
  const dataset = structuredClone(base);
  const a = adjudicated();
  const b = { ...adjudicated(), split: 'train', leakageGroup: 'other' };
  dataset.cases = [a, b];
  assert.ok(validateMandarinGoldset(dataset).errors.some(e => e.includes('unique non-empty id')));
});

test('independent annotator records are retained and must agree with reviewer IDs', () => {
  const dataset = structuredClone(base);
  const item = adjudicated();
  dataset.cases = [item];
  const result = validateMandarinGoldset(dataset);
  assert.deepEqual(result.errors, []);
  assert.equal(result.eligibleCases.length, 1);
  assert.equal(item.annotations.length, 2);
  assert.equal(item.annotations[0].ratings.a, 0);
  assert.equal(item.annotations[1].ratings.a, 1);
});

test('adjudicated case is rejected if independent ratings are missing or reviewer IDs mismatch', () => {
  const dataset = structuredClone(base);
  const item = adjudicated();
  item.annotations[1].ratings = { a: 1 };
  item.review.annotators = ['annotator-1', 'other-person'];
  dataset.cases = [item];
  const errors = validateMandarinGoldset(dataset).errors;
  assert.ok(errors.some(e => e.includes('incomplete or invalid independent annotation')));
  assert.ok(errors.some(e => e.includes('requires two distinct annotators')));
});

test('malformed ranking IDs never crash adjudicated-case conversion', () => {
  const dataset = structuredClone(base);
  const item = adjudicated();
  item.candidateOrder = ['missing', 'b'];
  dataset.cases = [item];
  const result = validateMandarinGoldset(dataset);
  assert.ok(result.errors.some(e => e.includes('ranking contains duplicate or unknown')));
  assert.equal(result.eligibleCases.length, 0);
});

test('null independent annotation is reported as invalid rather than throwing', () => {
  const dataset = structuredClone(base);
  const item = adjudicated();
  item.annotations[1] = null;
  dataset.cases = [item];
  const result = validateMandarinGoldset(dataset);
  assert.ok(result.errors.some(e => e.includes('incomplete or invalid independent annotation')));
  assert.equal(result.eligibleCases.length, 0);
});

test('draft cases need real candidates and baseline order but no gold labels or annotations', () => {
  const dataset = structuredClone(base);
  const item = {
    id: 'draft-1', input: 'ni3', context: 'Project-authored context.',
    candidates: [{ id: 'a', text: '你' }, { id: 'b', text: '妳' }],
    baselineOrder: ['a', 'b'], candidateOrder: ['a', 'b'],
    split: 'dev', leakageGroup: 'draft-group', annotationStatus: 'draft',
    annotations: [], review: {}
  };
  dataset.cases = [item];
  const result = validateMandarinGoldset(dataset);
  assert.deepEqual(result.errors, []);
  assert.equal(result.coverage.draft, 1);
  assert.equal(result.coverage.excluded, 1);
  assert.equal(result.eligibleCases.length, 0);
});

test('draft cases reject ranking changes and pre-filled gold labels', () => {
  const dataset = structuredClone(base);
  const item = {
    id: 'draft-2', input: 'hao3', candidates: [{ id: 'a', text: '好' }, { id: 'b', text: '號' }],
    baselineOrder: ['a', 'b'], candidateOrder: ['b', 'a'],
    split: 'train', leakageGroup: 'draft-group-2', annotationStatus: 'draft',
    annotations: [], review: {}, relevance: { a: 3, b: 0 }
  };
  dataset.cases = [item];
  const errors = validateMandarinGoldset(dataset).errors;
  assert.ok(errors.some(e => e.includes('must preserve baseline order')));
  assert.ok(errors.some(e => e.includes('must not contain adjudicated relevance labels')));
});

test('coverage reports total and annotation lifecycle by train/dev/test split', () => {
  const dataset = structuredClone(base);
  const reviewed = adjudicated();
  const draft = {
    id: 'draft-dev', input: 'ni3', candidates: [{ id: 'a', text: '你' }, { id: 'b', text: '妳' }],
    baselineOrder: ['a', 'b'], candidateOrder: ['a', 'b'], split: 'dev', leakageGroup: 'dev-group',
    annotationStatus: 'draft', annotations: [], review: {}
  };
  const double = adjudicated();
  double.id = 'double-train';
  double.split = 'train';
  double.leakageGroup = 'train-group';
  double.annotationStatus = 'double-annotated';
  delete double.goldOrder;
  delete double.relevance;
  double.candidateOrder = double.baselineOrder;
  double.review = { annotators: ['annotator-1', 'annotator-2'] };
  dataset.cases = [reviewed, draft, double];
  const result = validateMandarinGoldset(dataset);
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.coverage.bySplit, {
    train: { total: 1, draft: 0, doubleAnnotated: 1, adjudicated: 0, excluded: 1 },
    dev: { total: 1, draft: 1, doubleAnnotated: 0, adjudicated: 0, excluded: 1 },
    test: { total: 1, draft: 0, doubleAnnotated: 0, adjudicated: 1, excluded: 0 }
  });
});
