import test from 'node:test';
import assert from 'node:assert/strict';
import { createPlatformMessage, validatePlatformMessage } from '../src/platform-bridge.js';
import { createPlatformSessionController } from '../src/platform-session-controller.js';

function createHarness() {
  const state = { buffer: '', order: ['cmn'], selectedIndex: 0 };
  const sent = [];
  const dispatched = [];
  const committed = [];
  const queries = [];
  const contexts = [];
  let predictionCalls = 0;

  const session = {
    getSnapshot: () => ({ ...state }),
    dispatch(message, context) {
      dispatched.push(message.type);
      contexts.push({ type: message.type, ...context });
      if (message.type === 'key' || message.type === 'text') {
        if (message.payload.value === 'Backspace') state.buffer = [...state.buffer].slice(0, -1).join('');
        else state.buffer += message.payload.value;
      }
      if (message.type === 'candidate-move') {
        state.selectedIndex = Math.max(0, state.selectedIndex + message.payload.delta);
      }
      if (message.type === 'set-language') state.order = [message.payload.language, 'cmn'];
      if (message.type === 'delete-backward') state.buffer = [...state.buffer].slice(0, -1).join('');
      if (message.type === 'cancel') state.buffer = '';
    },
    commit(value, context) {
      committed.push(value);
      contexts.push({ type: 'commit', ...context });
      state.buffer = '';
      state.selectedIndex = 0;
    },
    cancel(context) {
      dispatched.push('cancel');
      contexts.push({ type: 'cancel', ...context });
      state.buffer = '';
      state.selectedIndex = 0;
    },
  };
  const engineService = {
    getCandidates({ buffer, order }) {
      queries.push({ buffer, order });
      if (!buffer) return [];
      return [
        { text: '臺灣', langs: ['cmn'], latin: 'taiwan' },
        { text: '台灣', langs: ['nan'], latin: 'tâi-uân' },
      ];
    },
    getPredictions() { predictionCalls += 1; return []; },
  };
  const controller = createPlatformSessionController({
    engineService,
    session,
    platform: 'test-host',
    capabilities: ['marked-text', 'candidate-window'],
    send: (message) => sent.push(message),
  });
  return { controller, session, state, sent, dispatched, committed, queries, contexts, get predictionCalls() { return predictionCalls; } };
}

test('requires an engine service, a complete session adapter, transport, and platform', () => {
  assert.throws(() => createPlatformSessionController({}), /engineService/);
  assert.throws(() => createPlatformSessionController({
    engineService: { getCandidates() {} }, session: {}, send() {}, platform: 'test',
  }), /session must implement/);
  assert.throws(() => createPlatformSessionController({
    engineService: { getCandidates() {} },
    session: { getSnapshot() {}, dispatch() {}, commit() {}, cancel() {} },
    platform: 'test',
  }), /send callback/);
});

test('initialization publishes empty composition, candidate window, and capabilities', async () => {
  const h = createHarness();
  const result = await h.controller.handle(createPlatformMessage('initialize', {
    platform: 'test-host', settings: { language: 'cmn' },
  }, 'init-1'));

  assert.equal(result.handled, true);
  assert.deepEqual(h.dispatched, ['initialize']);
  assert.deepEqual(h.sent.map((message) => message.type), [
    'composition-update', 'candidates-update', 'candidate-window', 'capabilities',
  ]);
  assert.equal(h.sent.every((message) => validatePlatformMessage(message).valid), true);
  assert.deepEqual(h.sent.at(-1).payload.features, ['marked-text', 'candidate-window']);
  assert.equal(h.sent[0].requestId, 'init-1');
  assert.deepEqual(h.controller.getState(), { focused: false, secure: false, initialized: true });
});

test('input events query the shared engine service and publish candidates', async () => {
  const h = createHarness();
  const result = await h.controller.handle(createPlatformMessage('key', { value: 'tai5' }, 'key-1'));

  assert.equal(result.handled, true);
  assert.equal(result.candidates.length, 2);
  assert.deepEqual(h.queries[0], { buffer: 'tai5', order: ['cmn'] });
  assert.deepEqual(h.sent.map((message) => message.type), [
    'composition-update', 'candidates-update', 'candidate-window',
  ]);
  assert.equal(h.sent[1].payload.candidates[1].text, '台灣');
  assert.equal(h.sent.every((message) => message.requestId === 'key-1'), true);
  assert.equal(h.sent.every((message) => validatePlatformMessage(message).valid), true);
});

test('candidate selection commits only a candidate from the current engine result', async () => {
  const h = createHarness();
  await h.controller.handle(createPlatformMessage('key', { value: 'tai5' }));
  h.sent.length = 0;

  const result = await h.controller.handle(createPlatformMessage('candidate-select', { index: 1 }, 'select-1'));

  assert.deepEqual(result, { handled: true, committed: '台灣' });
  assert.deepEqual(h.committed, ['台灣']);
  assert.equal(h.state.buffer, '');
  assert.deepEqual(h.sent.map((message) => message.type), [
    'commit', 'clear-marked-text', 'composition-update', 'candidates-update', 'candidate-window',
  ]);
  assert.equal(h.sent[0].payload.value, '台灣');
  assert.equal(h.sent.every((message) => message.requestId === 'select-1'), true);
  assert.equal(h.queries.length, 1, 'selection must use the candidate list that was published to the host');
  assert.equal(h.sent.every((message) => validatePlatformMessage(message).valid), true);
});

test('out-of-range candidate selection does not commit or mutate the session', async () => {
  const h = createHarness();
  await h.controller.handle(createPlatformMessage('key', { value: 'tai5' }));
  h.sent.length = 0;
  const before = { ...h.state };

  const result = await h.controller.handle(createPlatformMessage('candidate-select', { index: 9 }));

  assert.equal(result.handled, false);
  assert.equal(result.error.code, 'candidate-out-of-range');
  assert.deepEqual(h.state, before);
  assert.deepEqual(h.committed, []);
  assert.equal(h.sent.at(-1).type, 'error');
});

test('malformed and output-only messages are rejected before session dispatch', async () => {
  const h = createHarness();
  const malformed = await h.controller.handle(createPlatformMessage('key', { value: 4 }));
  const wrongDirection = await h.controller.handle(createPlatformMessage('commit', { value: '臺灣' }));
  const wrongDeleteDirection = await h.controller.handle(createPlatformMessage('delete-backward', {}));

  assert.equal(malformed.error.code, 'invalid-message');
  assert.equal(wrongDirection.error.code, 'unsupported-direction');
  assert.equal(wrongDeleteDirection.error.code, 'unsupported-direction');
  assert.deepEqual(h.dispatched, []);
  assert.equal(h.state.buffer, '');
  assert.deepEqual(h.sent.map((message) => message.type), ['error', 'error', 'error']);
});

test('secure-field state is passed to the session and predictions are never requested', async () => {
  const h = createHarness();
  await h.controller.handle(createPlatformMessage('secure-field', { secure: true }));
  await h.controller.handle(createPlatformMessage('key', { value: 'pass' }));
  await h.controller.handle(createPlatformMessage('blur', {}));

  assert.deepEqual(h.contexts.filter((entry) => entry.type === 'key').map((entry) => ({
    secure: entry.secure, focused: entry.focused,
  })), [{ secure: true, focused: false }]);
  assert.deepEqual(h.controller.getState(), { focused: false, secure: true, initialized: false });
  assert.equal(h.predictionCalls, 0);
});

test('focus, language, candidate movement, delete, and cancel are coordinated', async () => {
  const h = createHarness();
  await h.controller.handle(createPlatformMessage('focus', {}));
  await h.controller.handle(createPlatformMessage('set-language', { language: 'nan' }));
  await h.controller.handle(createPlatformMessage('key', { value: 'tai5' }));
  await h.controller.handle(createPlatformMessage('candidate-move', { delta: 1 }));
  assert.deepEqual(h.queries.at(-1).order, ['nan', 'cmn']);
  assert.equal(h.sent.filter((message) => message.type === 'candidates-update').at(-1).payload.selectedIndex, 1);

  await h.controller.handle(createPlatformMessage('key', { value: 'Backspace' }));
  assert.equal(h.state.buffer, 'tai');
  await h.controller.handle(createPlatformMessage('cancel', {}));
  assert.equal(h.state.buffer, '');
  assert.equal(h.sent.at(-1).type, 'candidate-window');
  assert.deepEqual(h.sent.at(-1).payload, { visible: false });
});


test('initialization rejects a mismatched platform identity before dispatch', async () => {
  const h = createHarness();
  const result = await h.controller.handle(createPlatformMessage('initialize', {
    platform: 'ios', settings: {},
  }));
  assert.equal(result.handled, false);
  assert.equal(result.error.code, 'platform-mismatch');
  assert.deepEqual(h.dispatched, []);
});

test('failed secure-field disable remains fail-closed', async () => {
  const h = createHarness();
  await h.controller.handle(createPlatformMessage('secure-field', { secure: true }));
  h.session.dispatch = () => { throw new Error('host refused secure-state update'); };

  const result = await h.controller.handle(createPlatformMessage('secure-field', { secure: false }));

  assert.equal(result.handled, false);
  assert.deepEqual(h.controller.getState(), { focused: false, secure: true, initialized: false });
});


test('serializes asynchronous host events in arrival order', async () => {
  const h = createHarness();
  let startFirst;
  let releaseFirst;
  const firstStarted = new Promise((resolve) => { startFirst = resolve; });
  const gate = new Promise((resolve) => { releaseFirst = resolve; });
  h.session.dispatch = async (message) => {
    if (message.type !== 'key') return;
    if (message.payload.value === 'a') {
      startFirst();
      await gate;
    }
    h.state.buffer += message.payload.value;
  };

  const first = h.controller.handle(createPlatformMessage('key', { value: 'a' }));
  await firstStarted;
  const second = h.controller.handle(createPlatformMessage('key', { value: 'b' }));
  releaseFirst();
  await Promise.all([first, second]);

  assert.equal(h.state.buffer, 'ab');
  assert.deepEqual(h.queries.map((query) => query.buffer), ['a', 'ab']);
});
