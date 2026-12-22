import test from 'node:test';
import assert from 'node:assert/strict';
import { createDoubleTap, doubleTapTarget } from '../src/layout.js';

test('doubleTapTarget exposes the first user-defined consonant and rime variant', () => {
  assert.equal(doubleTapTarget('ㄅ'), 'ㆠ');
  assert.equal(doubleTapTarget('ㄈ'), 'ㄪ');
  assert.equal(doubleTapTarget('ㄉ'), 'ㄉ̥');
  assert.equal(doubleTapTarget('ㄌ'), 'ㆹ');
  assert.equal(doubleTapTarget('ㄍ'), 'ㆣ');
  assert.equal(doubleTapTarget('ㄎ'), 'ㄫ');
  assert.equal(doubleTapTarget('ㄏ'), 'ㆸ');
  assert.equal(doubleTapTarget('ㄐ'), 'ㆢ');
  assert.equal(doubleTapTarget('ㄑ'), 'ㄬ');
  assert.equal(doubleTapTarget('ㄒ'), 'ㆺ');
  assert.equal(doubleTapTarget('ㄗ'), 'ㆡ');
  assert.equal(doubleTapTarget('ㄧ'), 'ㆪ');
  assert.equal(doubleTapTarget('ㄦ'), 'ㄭ');
});

test('same-key taps convert the previous symbol and stop at the last variant', () => {
  const dt = createDoubleTap();
  const first = dt.press('ㄅ', 0);
  assert.equal(first.action, 'plain');
  assert.equal(first.target, 'ㆠ');
  const second = dt.press('ㄅ', 3000);
  assert.deepEqual([second.action, second.from, second.target, second.previewTarget], ['convert','ㄅ','ㆠ','ㆴ']);
  const third = dt.press('ㄅ', 6000);
  assert.deepEqual([third.action, third.from, third.target, third.previewTarget], ['convert','ㆠ','ㆴ',null]);
  assert.equal(dt.pending(), null);
  assert.equal(dt.press('ㄅ', 9000).action, 'plain');
});

test('a different key interrupts a pending sequence', () => {
  const dt = createDoubleTap();
  dt.press('ㄏ', 0);
  assert.equal(dt.press('ㄚ', 1).action, 'plain');
  assert.equal(dt.press('ㄏ', 2).action, 'plain');
});

test('single-variant sequence stops immediately after conversion', () => {
  const dt = createDoubleTap();
  dt.press('ㄈ', 0);
  const result = dt.press('ㄈ', 1);
  assert.equal(result.target, 'ㄪ');
  assert.equal(dt.pending(), null);
});

test('tone marks are no longer silently repurposed as same-key variant cycles', () => {
  assert.equal(doubleTapTarget('ˊ'), null);
  assert.equal(doubleTapTarget('ˇ'), null);
  assert.equal(doubleTapTarget('ˋ'), null);
  assert.equal(doubleTapTarget('˫'), null);
  assert.equal(doubleTapTarget('˪'), null);
});
