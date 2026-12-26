import test from 'node:test';
import assert from 'node:assert/strict';
import { CONSONANT_SEQUENCES, RIME_SEQUENCES, createDoubleTap, variantsFor } from '../src/layout.js';
import { TONE_CLASSES, resolveSpacebarAction, spacebarToneMetadata } from '../src/phonology.js';

test('the six documented tone shapes retain their exact semantic mapping', () => {
  assert.deepEqual(TONE_CLASSES, {
    highLevel: { key: ' ', label: '高平／頂平調' },
    highRising: { key: 'ˊ', label: '高升調' },
    lowLevelOrRising: { key: 'ˇ', label: '低平／低升調' },
    highFalling: { key: 'ˋ', label: '高降調' },
    midLevel: { key: '˫', label: '中平調' },
    bottomLevelOrLowFalling: { key: '˪', label: '底平／低降調' },
  });
});

test('the Dachen tone key exposes mid-level then bottom-level variants', () => {
  assert.deepEqual(variantsFor('ˇ', ['nan', 'cmn']).map(({ text }) => text), ['˫', '˪']);
});

test('every documented consonant and rime cycle advances in order and stops without wrapping', () => {
  for (const [base, variants] of Object.entries({ ...CONSONANT_SEQUENCES, ...RIME_SEQUENCES })) {
    const cycle = createDoubleTap();
    assert.equal(cycle.press(base, 1).action, 'plain', base);
    for (let i = 0; i < variants.length; i++) {
      const result = cycle.press(base, i + 2);
      assert.equal(result.action, 'convert', base);
      assert.equal(result.target, variants[i], base);
    }
    assert.equal(cycle.pending(), null, base);
    assert.equal(cycle.press(base, variants.length + 2).action, 'plain', base);
  }
});

test('spacebar context and gesture precedence match the Dachen specification', () => {
  assert.equal(resolveSpacebarAction(), 'insert-space');
  assert.equal(resolveSpacebarAction({ composing: true }), 'enter-high-level-tone');
  assert.equal(resolveSpacebarAction({ composing: true, toneEntered: true }), 'select-candidate');
  assert.equal(resolveSpacebarAction({ composing: true, gesture: 'repeat' }), 'select-candidate');
  assert.equal(resolveSpacebarAction({ composing: true, gesture: 'swipe' }), 'browse-candidates');
  assert.equal(resolveSpacebarAction({ composing: false, gesture: 'swipe' }), 'insert-space');
});

test('the spacebar tone marker is descriptive and appears only for active Dachen tone composition', () => {
  assert.equal(spacebarToneMetadata(), null);
  assert.equal(spacebarToneMetadata({ keyboardMode: 'qwerty', composing: true, toneEntered: true }), null);
  assert.equal(spacebarToneMetadata({ keyboardMode: 'dachen', composing: false, toneEntered: true }), null);
  assert.deepEqual(spacebarToneMetadata({ keyboardMode: 'dachen', composing: true, toneEntered: true }), {
    category: 'high-level', notation: 'ˉ', source: 'spacebar',
  });
});
