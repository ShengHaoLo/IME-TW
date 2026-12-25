import test from 'node:test';
import assert from 'node:assert/strict';
import { setupCandidateStripController } from '../src/candidate-strip-controller.js';

class FakeClassList {
  values = new Set();
  add(value) { this.values.add(value); }
  remove(value) { this.values.delete(value); }
  contains(value) { return this.values.has(value); }
}
class FakeList {
  listeners = new Map();
  scrollLeft = 0;
  scrollWidth = 400;
  clientWidth = 100;
  pressed = null;
  addEventListener(type, handler) {
    const handlers = this.listeners.get(type) || new Set();
    handlers.add(handler);
    this.listeners.set(type, handlers);
  }
  removeEventListener(type, handler) { this.listeners.get(type)?.delete(handler); }
  querySelector(selector) { return selector === '.pressed' ? this.pressed : null; }
  contains() { return true; }
  dispatch(type, event = {}) {
    for (const handler of this.listeners.get(type) || []) {
      handler({
        pointerId: 1, pointerType: 'touch', clientX: 10, clientY: 10,
        timeStamp: 0, target: { closest: () => null },
        preventDefault() {}, stopPropagation() {},
        ...event,
      });
    }
  }
}
function candidate(text, kind = 'cand', index = 0) {
  return {
    dataset: { index: String(index), kind },
    classList: new FakeClassList(),
  };
}
function fixture(overrides = {}) {
  const list = new FakeList();
  const state = {
    buffer: 'ㄅㄚ', cands: [{ text: '爸' }], sugg: [],
    candidateDetailVisible: false, candidateDetailPinned: false,
    candidateDetailIndex: null,
  };
  const calls = { commits: [], suggestions: [], details: [], renders: 0 };
  const timers = new Map();
  const frames = new Map();
  let timerId = 0, frameId = 0, clock = 0;
  const cleanup = setupCandidateStripController({
    list, getState: () => state,
    showCandidateDetail: (...args) => calls.details.push(args),
    renderCandidateDetail: () => calls.renders++,
    commit: (index) => calls.commits.push(index),
    acceptSuggestion: (item) => calls.suggestions.push(item.text),
    capture: () => {},
    setTimer: (fn) => { const id = ++timerId; timers.set(id, fn); return id; },
    clearTimer: (id) => timers.delete(id),
    requestFrame: (fn) => { const id = ++frameId; frames.set(id, fn); return id; },
    cancelFrame: (id) => frames.delete(id),
    now: () => clock,
    ...overrides,
  });
  return { list, state, calls, timers, frames, cleanup, advance: (ms) => { clock += ms; } };
}

test('stationary touch tap commits the candidate on release', () => {
  const f = fixture();
  const li = candidate('爸');
  f.list.pressed = li;
  f.list.dispatch('pointerdown', { target: { closest: () => li }, timeStamp: 0 });
  f.list.dispatch('pointerup', { target: { closest: () => li }, timeStamp: 60 });
  assert.deepEqual(f.calls.commits, [0]);
  f.cleanup();
});

test('scroll gesture never commits and updates horizontal scroll position', () => {
  const f = fixture();
  const li = candidate('爸');
  f.list.pressed = li;
  f.list.dispatch('pointerdown', { target: { closest: () => li }, clientX: 80, timeStamp: 0 });
  f.list.dispatch('pointermove', { clientX: 40, timeStamp: 60 });
  f.list.dispatch('pointerup', { clientX: 40, timeStamp: 80 });
  assert.deepEqual(f.calls.commits, []);
  assert.equal(f.list.scrollLeft, 40);
  f.cleanup();
});

test('cancelled pointer sequence never commits', () => {
  const f = fixture();
  const li = candidate('爸');
  f.list.pressed = li;
  f.list.dispatch('pointerdown', { target: { closest: () => li }, timeStamp: 0 });
  f.list.dispatch('pointercancel', { target: { closest: () => li }, timeStamp: 80 });
  assert.deepEqual(f.calls.commits, []);
  f.cleanup();
});

test('long press shows pinned candidate detail without committing', () => {
  const f = fixture();
  const li = candidate('爸');
  f.list.pressed = li;
  f.list.dispatch('pointerdown', { target: { closest: () => li }, timeStamp: 0 });
  const callback = [...f.timers.values()][0];
  callback();
  f.list.dispatch('pointerup', { target: { closest: () => li }, timeStamp: 500 });
  assert.deepEqual(f.calls.details, [[0, true]]);
  assert.deepEqual(f.calls.commits, []);
  f.cleanup();
});

test('touch that stops momentum is consumed and does not commit', () => {
  const f = fixture();
  const li = candidate('爸');
  f.list.pressed = li;
  f.list.dispatch('pointerdown', { target: { closest: () => li }, clientX: 100, timeStamp: 0 });
  f.list.dispatch('pointermove', { clientX: 40, timeStamp: 50 });
  f.list.dispatch('pointerup', { clientX: 40, timeStamp: 70 });
  assert.equal(f.frames.size, 1);
  f.list.dispatch('pointerdown', { target: { closest: () => li }, clientX: 40, timeStamp: 80 });
  f.list.dispatch('pointerup', { target: { closest: () => li }, clientX: 40, timeStamp: 150 });
  assert.deepEqual(f.calls.commits, []);
  f.cleanup();
  assert.equal(f.frames.size, 0);
});

test('cleanup removes listeners and cancels pending long-press timer', () => {
  const f = fixture();
  const li = candidate('爸');
  f.list.pressed = li;
  f.list.dispatch('pointerdown', { target: { closest: () => li }, timeStamp: 0 });
  assert.equal(f.timers.size, 1);
  f.cleanup();
  assert.equal(f.timers.size, 0);
  for (const handlers of f.list.listeners.values()) assert.equal(handlers.size, 0);
});

test('candidate identity is re-resolved after a list refresh during the press', () => {
  const f = fixture();
  const li = candidate('爸');
  f.list.pressed = li;
  f.list.dispatch('pointerdown', { target: { closest: () => li }, timeStamp: 0 });
  f.state.cands = [{ text: '爹' }, { text: '爸' }];
  f.list.dispatch('pointerup', { target: { closest: () => li }, timeStamp: 60 });
  assert.deepEqual(f.calls.commits, [1]);
  f.cleanup();
});

test('suggestion tap dispatches the matching suggestion when composition is empty', () => {
  const f = fixture();
  f.state.buffer = '';
  f.state.cands = [];
  f.state.sugg = [{ text: '早安' }];
  const li = candidate('早安', 'sugg');
  f.list.pressed = li;
  f.list.dispatch('pointerdown', { target: { closest: () => li }, timeStamp: 0 });
  f.list.dispatch('pointerup', { target: { closest: () => li }, timeStamp: 60 });
  assert.deepEqual(f.calls.suggestions, ['早安']);
  f.cleanup();
});
