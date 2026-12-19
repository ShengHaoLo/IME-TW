import test from 'node:test';
import assert from 'node:assert/strict';
import { createDoubleTap, doubleTapTarget } from '../src/layout.js';

test('voiced and nasalized targets', () => {
  assert.equal(doubleTapTarget('ㄅ'), 'ㆠ');
  assert.equal(doubleTapTarget('ㄍ'), 'ㆣ');
  assert.equal(doubleTapTarget('ㄗ'), 'ㆡ');
  assert.equal(doubleTapTarget('ㄚ'), 'ㆩ');
  assert.equal(doubleTapTarget('ㄨ'), 'ㆫ');
  assert.equal(doubleTapTarget('ㄋ'), null);
});

test('double tap within window converts, preview armed after first', () => {
  const dt = createDoubleTap(600);
  const first = dt.press('ㄅ', 1000);
  assert.equal(first.action, 'plain');
  assert.equal(first.target, 'ㆠ'); // UI previews this on the key
  assert.equal(dt.pending().target, 'ㆠ');
  const second = dt.press('ㄅ', 1300);
  assert.equal(second.action, 'convert');
  assert.equal(second.target, 'ㆠ');
  assert.equal(dt.pending(), null);
});

test('timeout or another key keeps plain symbol', () => {
  const dt = createDoubleTap(600);
  dt.press('ㄚ', 0);
  assert.equal(dt.press('ㄚ', 900).action, 'plain'); // too late: new plain
  const dt2 = createDoubleTap(600);
  dt2.press('ㄅ', 0);
  assert.equal(dt2.press('ㄚ', 100).action, 'plain');
  assert.equal(dt2.pending().key, 'ㄚ');
  dt2.expire(1000);
  assert.equal(dt2.pending(), null);
});
