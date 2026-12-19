import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isTap, isCommitPress,
  TAP_MAX_DISTANCE_PX, TAP_MIN_DURATION_MS, COMMIT_KEY_MIN_DURATION_MS,
} from '../src/gesture.js';

const at = (x, y, t) => ({ x, y, t });

test('tap: deliberate press with no or tiny movement commits', () => {
  assert.equal(isTap(at(100, 50, 0), at(100, 50, 150)), true);
  assert.equal(isTap(at(100, 50, 0), at(103, 54, 150)), true); // 5px diagonal
  assert.equal(isTap(at(100, 50, 0), at(108, 50, 150)), true); // 8px, boundary
});

test('tap: a brush shorter than the minimum duration does not commit', () => {
  assert.equal(isTap(at(100, 50, 0), at(100, 50, 30)), false); // graze
  assert.equal(isTap(at(100, 50, 0), at(100, 50, TAP_MIN_DURATION_MS - 1)), false);
  assert.equal(isTap(at(100, 50, 0), at(100, 50, TAP_MIN_DURATION_MS)), true); // boundary
});

test('scroll: movement past the threshold does not commit, however long', () => {
  assert.equal(isTap(at(100, 50, 0), at(100 - TAP_MAX_DISTANCE_PX - 1, 50, 300)), false);
  assert.equal(isTap(at(100, 50, 0), at(20, 52, 300)), false); // horizontal swipe
  assert.equal(isTap(at(100, 50, 0), at(106, 56, 300)), false); // ~8.5px diagonal
});

test('tap: missing points or timestamps never commit', () => {
  assert.equal(isTap(null, at(0, 0, 200)), false);
  assert.equal(isTap(at(0, 0, 0), null), false);
  assert.equal(isTap(undefined, undefined), false);
  assert.equal(isTap({ x: 0, y: 0 }, { x: 0, y: 0 }), false); // no t
});

test('tap: custom thresholds are honoured', () => {
  assert.equal(isTap(at(0, 0, 0), at(15, 0, 200), { maxDistance: 20 }), true);
  assert.equal(isTap(at(0, 0, 0), at(15, 0, 200), { maxDistance: 10 }), false);
  assert.equal(isTap(at(0, 0, 0), at(0, 0, 50), { minDuration: 40 }), true);
  assert.equal(isTap(at(0, 0, 0), at(0, 0, 50), { minDuration: 80 }), false);
});

test('commit press: sliding far off the key still counts on release', () => {
  // Space held, finger drifts well outside the key, then releases:
  // pointer capture delivers the release and the press still commits.
  assert.equal(isCommitPress(at(100, 50, 0), at(260, 140, 600)), true);
  assert.equal(isCommitPress(at(100, 50, 0), at(100, 50, 120)), true);
});

test('commit press: a graze shorter than the floor does not commit', () => {
  assert.equal(isCommitPress(at(100, 50, 0), at(100, 50, 20)), false);
  assert.equal(isCommitPress(at(100, 50, 0), at(100, 50, COMMIT_KEY_MIN_DURATION_MS - 1)), false);
  assert.equal(isCommitPress(at(100, 50, 0), at(100, 50, COMMIT_KEY_MIN_DURATION_MS)), true);
  assert.equal(isCommitPress(null, at(0, 0, 200)), false);
  assert.equal(isCommitPress({ x: 0, y: 0 }, { x: 0, y: 0 }), false); // no t
});

import { isScrollDrag, scrollVelocity, FLING_MIN_VELOCITY } from '../src/gesture.js';

test('scroll drag: past threshold is scrolling, within is not', () => {
  assert.equal(isScrollDrag(at(200, 50, 0), at(195, 52, 50)), false);
  assert.equal(isScrollDrag(at(200, 50, 0), at(150, 50, 100)), true);
  assert.equal(isScrollDrag(at(200, 50, 0), at(200, 75, 100)), true); // vertical drift
  assert.equal(isScrollDrag(null, at(0, 0, 0)), false);
});

test('scroll velocity: fast leftward drag flings, slow or stopped does not', () => {
  const fast = [at(300, 0, 0), at(250, 0, 40), at(200, 0, 80)];
  assert.ok(scrollVelocity(fast) > FLING_MIN_VELOCITY);
  const slow = [at(300, 0, 0), at(290, 0, 100)];
  assert.ok(Math.abs(scrollVelocity(slow)) < FLING_MIN_VELOCITY);
  // Moved fast, then held still 500ms before release: no fling.
  const stopped = [at(300, 0, 0), at(150, 0, 80), at(150, 0, 580)];
  assert.equal(scrollVelocity(stopped), 0);
  assert.equal(scrollVelocity([]), 0);
  assert.equal(scrollVelocity([at(0, 0, 0)]), 0);
});
