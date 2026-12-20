import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeMandarinAgreement } from '../tools/analyze-mandarin-agreement.mjs';
function dataset(annotations) { return { datasetId: 'agreement-fixture', cases: [{ id: 'case-1', annotationStatus: 'double-annotated', candidates: [{ id: 'a' }, { id: 'b' }, { id: 'c' }], annotations }] }; }
test('computes exact, near and severe disagreement without adjudicating', () => {
  const report = analyzeMandarinAgreement(dataset([{ ratings: { a: 3, b: 2, c: 0 } }, { ratings: { a: 3, b: 1, c: 3 } }]));
  assert.equal(report.pairedRatingCount, 3); assert.equal(report.exactAgreement, 1 / 3);
  assert.equal(report.withinOnePointAgreement, 2 / 3); assert.equal(report.severeDisagreementRate, 1 / 3);
  assert.equal(typeof report.quadraticWeightedCohenKappa, 'number'); assert.equal(typeof report.krippendorffOrdinalAlpha, 'number');
  assert.match(report.note, /not correctness/);
  assert.equal(report.candidateSummaries.length, 3);
  assert.equal(report.candidateSummaries.find(row => row.candidateId === 'a').exactAgreement, 1);
});
test('empty and degenerate samples are undefined, not zero', () => {
  const empty = analyzeMandarinAgreement({ datasetId: 'empty', cases: [] });
  assert.equal(empty.status, 'insufficient-paired-ratings'); assert.equal(empty.exactAgreement, null);
  assert.equal(empty.quadraticWeightedCohenKappa, null); assert.equal(empty.krippendorffOrdinalAlpha, null);
  const constant = analyzeMandarinAgreement(dataset([{ ratings: { a: 2, b: 2, c: 2 } }, { ratings: { a: 2, b: 2, c: 2 } }]));
  assert.equal(constant.exactAgreement, 1); assert.equal(constant.quadraticWeightedCohenKappa, null); assert.equal(constant.krippendorffOrdinalAlpha, null);
});
test('draft and incomplete pairs are excluded', () => {
  const report = analyzeMandarinAgreement({ datasetId: 'mixed', cases: [
    { id: 'draft', annotationStatus: 'draft', candidates: [{ id: 'a' }], annotations: [] },
    { id: 'partial', annotationStatus: 'double-annotated', candidates: [{ id: 'a' }, { id: 'b' }], annotations: [{ ratings: { a: 3 } }, { ratings: { a: 2, b: 1 } }] }
  ] });
  assert.equal(report.pairedRatingCount, 1); assert.equal(report.caseCount, 1);
  assert.deepEqual(report.candidateSummaries.map(row => row.candidateId), ['a']);
});
test('perfectly matching ordinal ratings produce one for both chance-corrected coefficients', () => {
  const report = analyzeMandarinAgreement(dataset([{ ratings: { a: 0, b: 3, c: 0 } }, { ratings: { a: 0, b: 3, c: 0 } }]));
  assert.equal(report.quadraticWeightedCohenKappa, 1);
  assert.equal(report.krippendorffOrdinalAlpha, 1);
});
test('agreement analysis never mutates adjudicated source labels', () => {
  const input = dataset([{ ratings: { a: 1, b: 2, c: 3 } }, { ratings: { a: 1, b: 2, c: 3 } }]);
  input.cases[0].annotationStatus = 'adjudicated'; const before = structuredClone(input);
  analyzeMandarinAgreement(input); assert.deepEqual(input, before);
});
