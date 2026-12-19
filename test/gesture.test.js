import test from 'node:test';
import assert from 'node:assert/strict';
import { isTap, TAP_MAX_DISTANCE_PX } from '../src/gesture.js';

test('tap: no or tiny movement commits', () => {
  assert.equal(isTap({ x: 100, y: 50 }, { x: 100, y: 50 }), true);
  assert.equal(isTap({ x: 100, y: 50 }, { x: 103, y: 54 }), true); // 5px diagonal
  assert.equal(isTap({ x: 100, y: 50 }, { x: 94, y: 42 }), true); // 10px diagonal, boundary
});

test('scroll: movement past the threshold does not commit', () => {
  assert.equal(isTap({ x: 100, y: 50 }, { x: 100 - TAP_MAX_DISTANCE_PX - 1, y: 50 }), false);
  assert.equal(isTap({ x: 100, y: 50 }, { x: 20, y: 52 }), false); // horizontal swipe
  assert.equal(isTap({ x: 100, y: 50 }, { x: 108, y: 58 }), false); // ~11.3px diagonal
});

test('tap: missing points never commit', () => {
  assert.equal(isTap(null, { x: 0, y: 0 }), false);
  assert.equal(isTap({ x: 0, y: 0 }, null), false);
  assert.equal(isTap(undefined, undefined), false);
});

test('tap: custom threshold is honoured', () => {
  assert.equal(isTap({ x: 0, y: 0 }, { x: 15, y: 0 }, 20), true);
  assert.equal(isTap({ x: 0, y: 0 }, { x: 15, y: 0 }, 10), false);
});
