import test from 'node:test';
import assert from 'node:assert/strict';
import { hakMarked, hakkaTone, HAKKA_DIALECTS } from '../src/hakka.js';
import { candidates, Dictionary, buildEntries } from '../src/engine.js';

test('six dialects are registered', () => {
  assert.deepEqual(HAKKA_DIALECTS.map((d) => d.id),
    ['sixian', 'nan-sixian', 'hailu', 'dapu', 'raoping', 'zhaoan']);
});

test('MOE example: 客家 hagˋ gaˊ in 四縣', () => {
  assert.equal(hakMarked('hag6-ga1', 'sixian'), 'hagˋ-gaˊ');
});

test('same tone categories, different marks per dialect', () => {
  // 陰平: 四縣 ˊ24, 海陸 ˋ53, 饒平 ˇ11
  assert.equal(hakMarked('ga1', 'sixian'), 'gaˊ');
  assert.equal(hakMarked('ga1', 'hailu'), 'gaˋ');
  assert.equal(hakMarked('ga1', 'raoping'), 'gaˇ');
  // 陽入: 四縣 no mark (5), 海陸 ˋ (2)
  assert.equal(hakMarked('hag7', 'sixian'), 'hag');
  assert.equal(hakMarked('hag7', 'hailu'), 'hagˋ');
});

test('merged 去聲 dialects accept both 4 and 5; 海陸 distinguishes them', () => {
  assert.equal(hakMarked('ga4', 'sixian'), 'ga');
  assert.equal(hakMarked('ga5', 'sixian'), 'ga');
  assert.equal(hakMarked('ga4', 'hailu'), 'gaˇ');
  assert.equal(hakMarked('ga5', 'hailu'), 'ga+');
});

test('超陰平 (8) exists only in 大埔', () => {
  assert.equal(hakMarked('ga8', 'dapu'), 'gaˊ');
  assert.equal(hakMarked('ga8', 'sixian'), null);
  assert.equal(hakkaTone('hailu', 8), null);
});

test('no digit passes through; malformed input is null', () => {
  assert.equal(hakMarked('hak-ga', 'sixian'), 'hak-ga');
  assert.equal(hakMarked('', 'sixian'), '');
  assert.equal(hakMarked('ga9', 'sixian'), null);
  assert.equal(hakMarked('ga1', 'nope'), null);
});

test('strictChecked rejects 入聲 on non-checked syllables', () => {
  assert.equal(hakMarked('ga6', 'sixian', { strictChecked: true }), null);
  assert.equal(hakMarked('hag6', 'sixian', { strictChecked: true }), 'hagˋ');
  assert.equal(hakMarked('ga6', 'sixian'), 'gaˋ'); // lenient for typing
});

test('candidates: dialect-tagged entries rank first, marked pinyin offered', () => {
  const dicts = {
    hak: new Dictionary(buildEntries([
      ['客家', 'hak-ga', 'seed', { status: 'seed-unreviewed' }],
      ['客家', 'hag-ga', 'moe', { status: 'imported-unreviewed', dialect: 'sixian' }],
    ], 'hak')),
  };
  const c = candidates('hak', 'hag6-ga1', dicts, { hakDialect: 'sixian' });
  // lookup key is letters-only, so hagga matches the MOE-spelling entry
  assert.equal(c[0].label, 'hag-ga・四縣腔');
  assert.ok(c.some((x) => x.text === 'hagˋ-gaˊ'));
  assert.equal(candidates('hak', '', dicts).length, 0);
});
