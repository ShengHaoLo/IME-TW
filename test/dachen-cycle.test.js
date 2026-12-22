import test from 'node:test';
import assert from 'node:assert/strict';
import { createDoubleTap } from '../src/layout.js';

test('Dachen repeated-key cycle returns to the base key', () => {
  const cycle = createDoubleTap();
  assert.equal(cycle.press('ㄍ', 1, '').action, 'plain');
  assert.equal(cycle.press('ㄍ', 2, '').target, 'ㆣ');
  assert.equal(cycle.press('ㄍ', 3, '').target, 'ㆻ');
  assert.equal(cycle.press('ㄍ', 4, '').target, 'ㄍ');
});

test('Dachen key interruption starts a fresh cycle', () => {
  const cycle = createDoubleTap();
  cycle.press('ㄍ', 1, '');
  assert.equal(cycle.press('ㄅ', 2, '').action, 'plain');
  assert.equal(cycle.press('ㄍ', 3, '').action, 'plain');
  assert.equal(cycle.press('ㄍ', 4, '').target, 'ㆣ');
});

test('Dachen third-tap ㄓ cycle closes back to the original symbol', () => {
  const cycle = createDoubleTap();
  cycle.press('ㄓ', 1, '');
  assert.equal(cycle.press('ㄓ', 2, '').target, 'ㄭ');
  assert.equal(cycle.press('ㄓ', 3, '').target, 'ㄓㄓ');
  assert.equal(cycle.press('ㄓ', 4, '').target, 'ㄓ');
});
