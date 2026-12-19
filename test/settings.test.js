import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeOrder, normalizeOff, moveItem } from '../src/settings.js';
const LANGS = ['nan', 'hak', 'cmn', 'ind', 'eng'];
test('normalizeOrder keeps saved order, drops unknown, appends missing', () => {
  assert.deepEqual(normalizeOrder(['hak', 'cmn', 'xxx', 'hak'], LANGS), ['hak', 'cmn', 'nan', 'ind', 'eng']);
  assert.deepEqual(normalizeOrder(null, LANGS), LANGS);
});
test('normalizeOff never disables every language', () => {
  assert.deepEqual(normalizeOff(LANGS, LANGS), LANGS.slice(0, 4));
  assert.deepEqual(normalizeOff(['eng', 'eng', 'zz'], LANGS), ['eng']);
});
test('moveItem swaps neighbours and clamps at edges', () => {
  assert.deepEqual(moveItem(['a', 'b', 'c'], 1, -1), ['b', 'a', 'c']);
  assert.deepEqual(moveItem(['a', 'b', 'c'], 0, -1), ['a', 'b', 'c']);
  assert.deepEqual(moveItem(['a', 'b', 'c'], 2, 1), ['a', 'b', 'c']);
});
