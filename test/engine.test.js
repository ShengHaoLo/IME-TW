import test from 'node:test';
import assert from 'node:assert/strict';
import { tlToTps, tlMarked, candidates, Dictionary, buildEntries } from '../src/engine.js';
// Small inline fixtures (the real dictionaries are MOE imports, covered
// by moe-data.test.js; data/dict.js is now just the overlay).
const dicts = {
  nan: new Dictionary(buildEntries(
    [['水', 'tsui2', 'fixture'], ['臺灣', 'tai5-uan5', 'fixture']], 'nan')),
  hak: new Dictionary(buildEntries([['客家', 'hag-ga', 'fixture']], 'hak')),
  cmn: new Dictionary(buildEntries(
    [['你', 'ㄋㄧˇ', 'fixture'], ['臺灣', 'ㄊㄞˊㄨㄢ', 'fixture']], 'cmn')),
};

test('TL to extended Bopomofo', () => {
  assert.equal(tlToTps('tai5-uan5'), 'ㄉㄞˊ ㄨㄢˊ');
  assert.equal(tlToTps('bue7'), 'ㆠㄨㆤ˫');
  assert.equal(tlToTps('khuann3'), 'ㄎㄨㆩ˪');
  assert.equal(tlToTps('tsiah8'), 'ㄗㄧㄚㆷ˙');
  assert.equal(tlToTps('ng5'), 'ㆭˊ');
  assert.equal(tlToTps('xyz'), null);
});

test('TL tone marks', () => {
  assert.equal(tlMarked('tai5-uan5'), 'tâi-uân');
  assert.equal(tlMarked('tsiu2'), 'tsiú');
  assert.equal(tlMarked('kui7'), 'kuī');
  assert.equal(tlMarked('goo7'), 'gōo');
  assert.equal(tlMarked('ng5'), 'n̂g');
  assert.equal(tlMarked('tsiah8'), 'tsia̍h');
});

test('Hokkien lookup ignores tones and offers scripts', () => {
  const c = candidates('nan', 'tsui2', dicts).map((x) => x.text);
  assert.equal(c[0], '水');
  assert.ok(c.includes('ㄗㄨㄧˋ'));
  assert.ok(c.includes('tsuí'));
});

test('Mandarin Zhuyin lookup ignores tone marks', () => {
  assert.equal(candidates('cmn', 'ㄋㄧˇ', dicts)[0].text, '你');
  assert.equal(candidates('cmn', 'ㄊㄞ', dicts)[0].text, '臺灣');
});

test('invalid TL tones return null instead of "undefined"', () => {
  assert.equal(tlToTps('tai9'), null);
  assert.equal(tlToTps('tai6'), null);
  assert.equal(tlToTps(''), '');
});

test('Hakka lookup works; tone digits give marked candidate', () => {
  const c = candidates('hak', 'hag-ga', dicts, { hakDialect: 'sixian' });
  assert.equal(c[0].text, '客家');
  assert.equal(c[0].status, undefined); // fixture built without meta
  const marked = candidates('hak', 'hag6-ga1', dicts, { hakDialect: 'sixian' });
  assert.ok(marked.some((x) => x.text === 'hagˋ-gaˊ'));
});

test('empty buffer yields no candidates in any mode', () => {
  for (const mode of ['nan', 'hak', 'cmn', 'ind']) {
    assert.deepEqual(candidates(mode, '', dicts), []);
  }
});
