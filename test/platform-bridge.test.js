import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PLATFORM_PROTOCOL, PLATFORM_PROTOCOL_VERSION, createPlatformAdapter,
  createPlatformMessage, validatePlatformMessage, assertPlatformMessage,
} from '../src/platform-bridge.js';

test('platform messages carry a stable versioned envelope', () => {
  const message = createPlatformMessage('commit', { value: '臺灣' }, 'req-1');
  assert.deepEqual(message, {
    protocol: PLATFORM_PROTOCOL,
    version: PLATFORM_PROTOCOL_VERSION,
    type: 'commit',
    payload: { value: '臺灣' },
    requestId: 'req-1',
  });
  assert.equal(validatePlatformMessage(message).valid, true);
});

test('rejects unsupported protocol versions, types and malformed payloads', () => {
  assert.equal(validatePlatformMessage({ protocol: PLATFORM_PROTOCOL, version: 99, type: 'focus', payload: {} }).valid, false);
  assert.equal(validatePlatformMessage(createPlatformMessage('commit', { value: 3 })).valid, false);
  assert.equal(validatePlatformMessage(createPlatformMessage('candidate-select', { index: -1 })).valid, false);
  assert.throws(() => assertPlatformMessage(createPlatformMessage('candidate-move', { delta: 2 })), /delta/);
});

test('adapter maps native lifecycle and text actions to validated messages', () => {
  const sent = [];
  const adapter = createPlatformAdapter({ platform: 'test-host', capabilities: ['marked-text'], send: (m) => sent.push(m) });
  adapter.initialize({ language: 'nan', dialect: 'sixian' });
  adapter.composition('tai5');
  adapter.moveCandidate(1);
  adapter.selectCandidate(0);
  adapter.commit('臺灣');
  adapter.secureField(true);
  adapter.blur();
  assert.deepEqual(sent.map((m) => m.type), [
    'initialize', 'composition-update', 'candidate-move',
    'candidate-select', 'commit', 'secure-field', 'blur',
  ]);
  assert.equal(sent.every((m) => validatePlatformMessage(m).valid), true);
  assert.deepEqual(adapter.capabilities, ['marked-text']);
});

test('validates native candidate-window and marked-text responses', () => {
  assert.equal(validatePlatformMessage(createPlatformMessage('candidates-update', {
    candidates: [{ text: '臺灣', languages: ['nan', 'cmn'] }],
  })).valid, true);
  assert.equal(validatePlatformMessage(createPlatformMessage('set-marked-text', { text: 'tai5' })).valid, true);
  assert.equal(validatePlatformMessage(createPlatformMessage('candidate-window', { visible: true })).valid, true);
  assert.equal(validatePlatformMessage(createPlatformMessage('candidates-update', { candidates: '臺灣' })).valid, false);
  assert.equal(validatePlatformMessage(createPlatformMessage('candidate-window', { visible: 1 })).valid, false);
});

test('rejects invalid initialization, language, caret and spacebar payloads', () => {
  assert.equal(validatePlatformMessage(createPlatformMessage('initialize', { platform: 'ios', settings: [] })).valid, false);
  assert.equal(validatePlatformMessage(createPlatformMessage('set-language', { language: 7 })).valid, false);
  assert.equal(validatePlatformMessage(createPlatformMessage('move-caret', { delta: 0.5 })).valid, false);
  assert.equal(validatePlatformMessage(createPlatformMessage('spacebar', { gesture: 'unknown' })).valid, false);
  assert.equal(validatePlatformMessage(createPlatformMessage('candidates-update', {
    candidates: [{ value: 'not-text' }],
  })).valid, false);
});

test('adapter requires a transport and platform identity', () => {
  assert.throws(() => createPlatformAdapter({ platform: 'ios' }), /send callback/);
  assert.throws(() => createPlatformAdapter({ send() {} }), /platform name/);
});
