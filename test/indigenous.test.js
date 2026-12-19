import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeIndigenous } from '../src/indigenous.js';
import { INDIGENOUS_LANGUAGES } from '../data/indigenous.js';
import { candidates } from '../src/engine.js';

test('16 recognised languages registered, none with fabricated lexicon', () => {
  assert.equal(INDIGENOUS_LANGUAGES.length, 16);
  for (const l of INDIGENOUS_LANGUAGES) {
    assert.equal(l.lexicon.length, 0, `${l.name} must not carry unreviewed data`);
    assert.equal(l.status, 'no-data');
  }
});

test('normalisation preserves glottal-stop apostrophes', () => {
  assert.equal(normalizeIndigenous("Ma'ana"), "ma'ana");
  assert.equal(normalizeIndigenous('a--b-'), 'a-b');
  assert.equal(normalizeIndigenous(''), '');
  assert.equal(normalizeIndigenous('abc123'), '');
});

test('ind candidates: typed text only, clearly labelled as no-lexicon', () => {
  const c = candidates('ind', "ma'ana", {});
  assert.deepEqual(c, [{ text: "ma'ana", label: '族語拼音（尚無詞庫）' }]);
  assert.deepEqual(candidates('ind', '', {}), []);
});
