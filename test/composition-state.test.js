import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createCompositionState } from '../src/composition-state.js';

test('starts with an empty, neutral composition snapshot', () => {
  const composition = createCompositionState();
  assert.deepEqual(composition.snapshot(), {
    buffer: '', toneEntered: false, selectionArmed: false,
  });
});

test('appends and replaces composing text without interpreting its contents', () => {
  const composition = createCompositionState();
  composition.append('ㄅㄚ');
  composition.append('ˊ');
  assert.equal(composition.buffer, 'ㄅㄚˊ');
  composition.setBuffer('tai5');
  assert.equal(composition.snapshot().buffer, 'tai5');
});

test('tracks implicit first tone separately from serialized buffer text', () => {
  const composition = createCompositionState({ buffer: 'ㄅㄚ' });
  composition.setToneEntered(true);
  assert.deepEqual(composition.snapshot(), {
    buffer: 'ㄅㄚ', toneEntered: true, selectionArmed: false,
  });
  assert.equal(composition.buffer.includes('ˉ'), false);
});

test('tracks candidate selection arming independently from composition text', () => {
  const composition = createCompositionState({ buffer: 'ㄅㄚ' });
  composition.setSelectionArmed(true);
  assert.equal(composition.buffer, 'ㄅㄚ');
  assert.equal(composition.selectionArmed, true);
});

test('clear resets buffer and all composition-only flags', () => {
  const composition = createCompositionState({
    buffer: 'tai5', toneEntered: true, selectionArmed: true,
  });
  assert.deepEqual(composition.clear(), {
    buffer: '', toneEntered: false, selectionArmed: false,
  });
});

test('validates state inputs and rejects malformed flags', () => {
  assert.throws(() => createCompositionState({ buffer: 42 }), /buffer/);
  assert.throws(() => createCompositionState({ toneEntered: 'yes' }), /flags/);
  assert.throws(() => createCompositionState({ selectionArmed: 1 }), /flags/);
  const composition = createCompositionState();
  assert.throws(() => composition.append(42), /input/);
  assert.throws(() => composition.setToneEntered('yes'), /boolean/);
  assert.throws(() => composition.setSelectionArmed(1), /boolean/);
  assert.throws(() => composition.setBuffer(null), /buffer/);
});

test('snapshots are immutable point-in-time values', () => {
  const composition = createCompositionState({ buffer: 'a' });
  const before = composition.snapshot();
  composition.append('b');
  assert.equal(before.buffer, 'a');
  assert.equal(composition.buffer, 'ab');
  assert.equal(Object.isFrozen(before), true);
});

test('application shell delegates composition ownership to the platform-neutral module', async () => {
  const app = await readFile(new URL('../src/app.js', import.meta.url), 'utf8');
  assert.match(app, /const compositionState = createCompositionState\(\)/);
  assert.match(app, /get buffer\(\) \{ return compositionState\.buffer; \}/);
  assert.match(app, /get dachenToneEntered\(\) \{ return compositionState\.toneEntered; \}/);
  assert.match(app, /get spacebarSelectionArmed\(\) \{ return compositionState\.selectionArmed; \}/);
  assert.match(app, /compositionState\.append\(text\)/);
  assert.match(app, /compositionState\.append\(c\)/);
  assert.match(app, /compositionState\.append\(key\)/);
  assert.doesNotMatch(app, /state\.buffer\s*=(?!=|>)/);
  assert.doesNotMatch(app, /state\.(?:dachenToneEntered|spacebarSelectionArmed)\s*=/);
});
