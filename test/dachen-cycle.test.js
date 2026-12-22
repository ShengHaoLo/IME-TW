import test from 'node:test';
import assert from 'node:assert/strict';
import { createDoubleTap } from '../src/layout.js';

test('Dachen repeated-key cycle returns to the base key', () => {
  const cycle = createDoubleTap();
  assert.equal(cycle.press('ㄍ', 1, '').action, 'plain');
  assert.equal(cycle.press('ㄍ', 2, '').target, 'ㆣ');
  assert.equal(cycle.press('ㄍ', 3, '').target, 'ㆻ');
  assert.equal(cycle.press('ㄍ', 4, '').target, 'ㄍ');
  assert.equal(cycle.press('ㄍ', 5, '').target, 'ㆣ');
  assert.equal(cycle.press('ㄍ', 6, '').target, 'ㆻ');
  assert.equal(cycle.press('ㄍ', 7, '').target, 'ㄍ');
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

test('Dachen keys with multiple extended variants cycle and restart after base', () => {
  const cycle = createDoubleTap();
  assert.equal(cycle.press('ㄇ', 1, '').target, 'ㆬ');
  assert.equal(cycle.press('ㄇ', 2, '').target, 'ㆬ');
  assert.equal(cycle.press('ㄇ', 3, '').target, 'ㆱ');
  assert.equal(cycle.press('ㄇ', 4, '').target, 'ㄇ');
  assert.equal(cycle.press('ㄇ', 5, '').target, 'ㆬ');
});

test('Dachen three-variant keys traverse every extended symbol before looping', () => {
  const cycle = createDoubleTap();
  assert.equal(cycle.press('ㄋ', 1, '').target, 'ㆭ');
  assert.equal(cycle.press('ㄋ', 2, '').target, 'ㆭ');
  assert.equal(cycle.press('ㄋ', 3, '').target, 'ㄫ');
  assert.equal(cycle.press('ㄋ', 4, '').target, 'ⁿ');
  assert.equal(cycle.press('ㄋ', 5, '').target, 'ㄋ');
  assert.equal(cycle.press('ㄋ', 6, '').target, 'ㆭ');
});
