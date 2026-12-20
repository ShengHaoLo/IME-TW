import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { rankCandidatesWithLinguistics, validateLinguisticRankingInput } from '../src/linguistic-ranking.js';

const fixture = JSON.parse(readFileSync(new URL('../fixtures/linguistic/mandarin-synthetic.json', import.meta.url), 'utf8'));
const candidates = [
  { text: '蘋果', langs: ['cmn'] },
  { text: '喜歡', langs: ['cmn'] },
  { text: 'apple', langs: ['eng'] }
];
const clone = value => JSON.parse(JSON.stringify(value));

test('syntax and semantic evidence re-rank only when explicitly supplied', () => {
  const ranked = rankCandidatesWithLinguistics(candidates, fixture);
  assert.deepEqual(ranked.map(item => item.text), ['喜歡', 'apple', '蘋果']);
  assert.equal(ranked[0].linguistic.syntax, 1);
  assert.equal(ranked[0].linguistic.semantic, 1);
  assert.equal(ranked[0].linguistic.total, 1.5);
  assert.equal(ranked[0].linguistic.annotationStatus, 'synthetic');
});

test('syntax and semantic contributions remain separately explainable', () => {
  const ranked = rankCandidatesWithLinguistics(candidates, fixture);
  const noun = ranked.find(item => item.text === '蘋果');
  assert.equal(noun.linguistic.syntaxContribution, -0.5);
  assert.equal(noun.linguistic.semanticContribution, 0.125);
  assert.equal(noun.linguistic.total, -0.375);
});

test('missing annotation is neutral and preserves stable relative order', () => {
  const input = { ...fixture, annotations: {} };
  const ranked = rankCandidatesWithLinguistics(candidates, input);
  assert.deepEqual(ranked.map(item => item.text), candidates.map(item => item.text));
  assert.ok(ranked.every(item => item.linguistic.total === 0));
  assert.ok(ranked.every(item => item.linguistic.annotationStatus === 'unknown'));
});

test('missing context is neutral rather than penalized', () => {
  const input = { ...fixture, context: null };
  const ranked = rankCandidatesWithLinguistics(candidates, input);
  assert.deepEqual(ranked.map(item => item.text), candidates.map(item => item.text));
  assert.ok(ranked.every(item => item.linguistic.total === 0));
});

test('language-scoped annotations do not score candidates from another language', () => {
  const ranked = rankCandidatesWithLinguistics(candidates, fixture);
  const english = ranked.find(item => item.text === 'apple');
  assert.equal(english.linguistic.total, 0);
  assert.equal(english.linguistic.annotationStatus, 'unknown');
});

test('ranking is deterministic and stable when scores tie', () => {
  const input = { ...fixture, profile: { ...fixture.profile, weights: { syntax: 0, semantic: 0 } } };
  const first = rankCandidatesWithLinguistics(candidates, input).map(item => item.text);
  const second = rankCandidatesWithLinguistics(candidates, input).map(item => item.text);
  assert.deepEqual(first, candidates.map(item => item.text));
  assert.deepEqual(second, first);
});

test('profile validation rejects malformed weights and unsupported UPOS labels', () => {
  const badWeights = clone(fixture);
  badWeights.profile.weights.syntax = 3;
  assert.throws(() => validateLinguisticRankingInput(badWeights), /weights/);
  const badUpostag = clone(fixture);
  badUpostag.context.upos = 'VERBISH';
  assert.throws(() => validateLinguisticRankingInput(badUpostag), /UPOS/);
});

test('profile validation rejects cross-language context and missing provenance', () => {
  const wrongLanguage = clone(fixture);
  wrongLanguage.context.language = 'nan';
  assert.throws(() => validateLinguisticRankingInput(wrongLanguage), /context language/);
  const missingSource = clone(fixture);
  delete missingSource.annotations['cmn|喜歡'].source;
  assert.throws(() => validateLinguisticRankingInput(missingSource), /provenance/);
});

test('profile validation rejects malformed compatibility scores', () => {
  const malformed = clone(fixture);
  malformed.profile.semanticCompatibility['PERSON>FOOD'] = 10;
  assert.throws(() => validateLinguisticRankingInput(malformed), /semanticCompatibility/);
});


test('engine applies linguistic ranking only when the option is explicitly enabled', async () => {
  const { candidates: getCandidates, Dictionary } = await import('../src/engine.js');
  const dictionary = new Dictionary([
    { text: '蘋果', reading: 'ping-guo', keys: ['x'], src: 'synthetic' },
    { text: '喜歡', reading: 'xi-huan', keys: ['x'], src: 'synthetic' }
  ]);
  const dicts = { cmn: dictionary };
  const base = getCandidates('x', dicts, ['cmn'], 10, () => 0, { typo: false });
  const unchanged = getCandidates('x', dicts, ['cmn'], 10, () => 0, { typo: false });
  assert.deepEqual(unchanged, base);
  assert.equal(base[0].text, '蘋果');
  const enabled = getCandidates('x', dicts, ['cmn'], 10, () => 0, {
    typo: false,
    linguisticRanking: fixture
  });
  assert.equal(enabled[0].text, '喜歡');
  assert.ok(enabled[0].linguistic);
  assert.equal(base[0].linguistic, undefined);
});


test('unreviewed annotations are neutral and cannot influence candidate order', () => {
  const input = clone(fixture);
  input.annotations['cmn|喜歡'].source.reviewStatus = 'unreviewed';
  input.annotations['cmn|蘋果'].source.reviewStatus = 'unreviewed';
  const ranked = rankCandidatesWithLinguistics(candidates, input);
  assert.deepEqual(ranked.map(item => item.text), candidates.map(item => item.text));
  assert.ok(ranked.every(item => item.linguistic.total === 0));
  assert.ok(ranked.every(item => item.linguistic.annotationStatus === 'unknown'));
});


test('profile validation requires a supported schema version', () => {
  const input = clone(fixture);
  input.schemaVersion = 2;
  assert.throws(() => validateLinguisticRankingInput(input), /schemaVersion/);
});

test('profile validation prevents dialect annotations from crossing profiles', () => {
  const wrongContext = clone(fixture);
  wrongContext.context.dialect = 'different-variety';
  assert.throws(() => validateLinguisticRankingInput(wrongContext), /context dialect/);
  const wrongAnnotation = clone(fixture);
  wrongAnnotation.annotations['cmn|喜歡'].dialect = 'different-variety';
  assert.throws(() => validateLinguisticRankingInput(wrongAnnotation), /Annotation dialect/);
});

test('profile validation requires at least one linguistic annotation dimension', () => {
  const input = clone(fixture);
  delete input.annotations['cmn|喜歡'].upos;
  delete input.annotations['cmn|喜歡'].semanticTypes;
  assert.throws(() => validateLinguisticRankingInput(input), /requires UPOS or semanticTypes/);
});

test('ranker rejects malformed candidate shapes', () => {
  assert.throws(() => rankCandidatesWithLinguistics([null], fixture), /candidate requires text/);
  assert.throws(() => rankCandidatesWithLinguistics([{ text: 'x', langs: 'cmn' }], fixture), /candidate requires text/);
});


test('profile validation rejects unknown UPOS transition labels', () => {
  const input = clone(fixture);
  input.profile.syntaxTransitions['PRON>VERBISH'] = 1;
  assert.throws(() => validateLinguisticRankingInput(input), /Unsupported UPOS transition/);
});

test('reviewed annotations require traceable reviewer identity and timestamp', () => {
  const input = clone(fixture);
  input.annotations['cmn|喜歡'].source.reviewStatus = 'reviewed';
  assert.throws(() => validateLinguisticRankingInput(input), /reviewer identity and review timestamp/);
  input.annotations['cmn|喜歡'].source.reviewedBy = 'language-reviewer';
  input.annotations['cmn|喜歡'].source.reviewedAt = '2026-12-20T00:00:00Z';
  assert.equal(validateLinguisticRankingInput(input), true);
});
