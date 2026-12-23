import test from 'node:test';
import assert from 'node:assert/strict';
import { CONSONANT_SEQUENCES, RIME_SEQUENCES, FULLWIDTH, createDoubleTap } from '../src/layout.js';
import { resolveSpacebarAction, languageSpacebarLabel, outputCandidate } from '../src/phonology.js';

test('all user-specified consonant sequences preserve their exact order', () => {
  assert.deepEqual(CONSONANT_SEQUENCES, {
    'ㄅ':['ㆠ','ㆴ'], 'ㄈ':['ㄪ'], 'ㄉ':['ㄉ̥','ㆵ'], 'ㄌ':['ㆹ'],
    'ㄍ':['ㆣ','ㆻ'], 'ㄎ':['ㄫ','ㆶ'], 'ㄏ':['ㆸ','ㆷ'],
    'ㄐ':['ㆢ'], 'ㄑ':['ㄬ'], 'ㄒ':['ㆺ'], 'ㄗ':['ㆡ'],
  });
});
test('every consonant sequence preserves its order after a vowel', () => {
  for (const [base, variants] of Object.entries(CONSONANT_SEQUENCES)) {
    const cycle = createDoubleTap();
    assert.equal(cycle.press(base, 1, 'ㄚ').action, 'plain', base);
    for (let i = 0; i < variants.length; i++) {
      const result = cycle.press(base, i + 2, 'ㄚ');
      assert.equal(result.action, 'convert', base);
      assert.equal(result.target, variants[i], base);
    }
    assert.equal(cycle.pending(), null, base);
  }
});
test('symbol full-width mapping emits one glyph per punctuation key', () => {
  const pairs = [
    ['@','＠'], ['#','＃'], ['
  assert.deepEqual(RIME_SEQUENCES, {
    'ㄧ':['ㆪ'], 'ㄨ':['ㆫ'], 'ㄩ':['ㆨ'], 'ㄚ':['ㆩ'], 'ㄛ':['ㆦ'],
    'ㄜ':['ㆧ'], 'ㄝ':['ㆤ'], 'ㄞ':['ㆮ'], 'ㄟ':['ㆥ'], 'ㄠ':['ㆯ'],
    'ㄡ':['ㆱ'], 'ㄢ':['ㆰ'], 'ㄣ':['ㆬ'], 'ㄤ':['ㆭ'], 'ㄥ':['ㆲ'], 'ㄦ':['ㄭ'],
  });
});
test('same-key activation advances through a sequence and stops at its terminal member', () => {
  const cycle = createDoubleTap();
  assert.equal(cycle.press('ㄏ', 1).action, 'plain');
  assert.equal(cycle.press('ㄏ', 2).target, 'ㆸ');
  assert.equal(cycle.press('ㄏ', 3).target, 'ㆷ');
  assert.equal(cycle.pending(), null);
  assert.equal(cycle.press('ㄏ', 4).action, 'plain');
});
test('single-variant sequences terminate after one conversion', () => {
  const cycle = createDoubleTap();
  cycle.press('ㄈ', 1);
  assert.equal(cycle.press('ㄈ', 2).target, 'ㄪ');
  assert.equal(cycle.pending(), null);
});
test('a different key interrupts a pending sequence', () => {
  const cycle = createDoubleTap();
  cycle.press('ㄍ', 1);
  cycle.press('ㄅ', 2);
  assert.equal(cycle.press('ㄍ', 3).action, 'plain');
});
test('spacebar policy: idle space, pre-tone first tone, post-tone candidate', () => {
  assert.equal(resolveSpacebarAction(), 'insert-space');
  assert.equal(resolveSpacebarAction({ composing:true }), 'enter-high-level-tone');
  assert.equal(resolveSpacebarAction({ composing:true, toneEntered:true }), 'select-candidate');
});
test('spacebar repeat selects while swipe only browses candidates', () => {
  assert.equal(resolveSpacebarAction({ composing:true, gesture:'repeat' }), 'select-candidate');
  assert.equal(resolveSpacebarAction({ composing:true, gesture:'swipe' }), 'browse-candidates');
});
test('spacebar label combines language and dialect without affecting layout', () => {
  assert.equal(languageSpacebarLabel({languageName:'客語',dialectName:'四縣腔'}), '客語・四縣腔');
});
test('output candidates distinguish transliteration from semantic translation', () => {
  const kana = outputCandidate({input:'oo-tóo-bái',value:'オートバイク',script:'kana',kind:'kana',language:'jpn'});
  const meaning = outputCandidate({input:'oo-tóo-bái',value:'機車',script:'han',kind:'semantic-equivalent',language:'nan'});
  assert.equal(kana.kind,'kana');
  assert.equal(meaning.kind,'semantic-equivalent');
  assert.throws(() => outputCandidate({input:'x',value:'y',script:'han',kind:'made-up',language:'nan'}));
});

test('every configured variant sequence reaches its final member without wrapping', () => {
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
,'＄'], ['%','％'], ['&','＆'], ['*','＊'],
    ['+','＋'], ['=','＝'], ['/','／'], [String.fromCharCode(92),'＼'], ['^','＾'], ['_','＿'],
  ];
  for (const [key, expected] of pairs) {
    assert.equal(FULLWIDTH[key], expected, key);
    assert.equal([...FULLWIDTH[key]].length, 1, key);
  }
});
test('all user-specified rime sequences preserve their exact order', () => {
  assert.deepEqual(RIME_SEQUENCES, {
    'ㄧ':['ㆪ'], 'ㄨ':['ㆫ'], 'ㄩ':['ㆨ'], 'ㄚ':['ㆩ'], 'ㄛ':['ㆦ'],
    'ㄜ':['ㆧ'], 'ㄝ':['ㆤ'], 'ㄞ':['ㆮ'], 'ㄟ':['ㆥ'], 'ㄠ':['ㆯ'],
    'ㄡ':['ㆱ'], 'ㄢ':['ㆰ'], 'ㄣ':['ㆬ'], 'ㄤ':['ㆭ'], 'ㄥ':['ㆲ'], 'ㄦ':['ㄭ'],
  });
});
test('same-key activation advances through a sequence and stops at its terminal member', () => {
  const cycle = createDoubleTap();
  assert.equal(cycle.press('ㄏ', 1).action, 'plain');
  assert.equal(cycle.press('ㄏ', 2).target, 'ㆸ');
  assert.equal(cycle.press('ㄏ', 3).target, 'ㆷ');
  assert.equal(cycle.pending(), null);
  assert.equal(cycle.press('ㄏ', 4).action, 'plain');
});
test('single-variant sequences terminate after one conversion', () => {
  const cycle = createDoubleTap();
  cycle.press('ㄈ', 1);
  assert.equal(cycle.press('ㄈ', 2).target, 'ㄪ');
  assert.equal(cycle.pending(), null);
});
test('a different key interrupts a pending sequence', () => {
  const cycle = createDoubleTap();
  cycle.press('ㄍ', 1);
  cycle.press('ㄅ', 2);
  assert.equal(cycle.press('ㄍ', 3).action, 'plain');
});
test('spacebar policy: idle space, pre-tone first tone, post-tone candidate', () => {
  assert.equal(resolveSpacebarAction(), 'insert-space');
  assert.equal(resolveSpacebarAction({ composing:true }), 'enter-high-level-tone');
  assert.equal(resolveSpacebarAction({ composing:true, toneEntered:true }), 'select-candidate');
});
test('spacebar repeat selects while swipe only browses candidates', () => {
  assert.equal(resolveSpacebarAction({ composing:true, gesture:'repeat' }), 'select-candidate');
  assert.equal(resolveSpacebarAction({ composing:true, gesture:'swipe' }), 'browse-candidates');
});
test('spacebar label combines language and dialect without affecting layout', () => {
  assert.equal(languageSpacebarLabel({languageName:'客語',dialectName:'四縣腔'}), '客語・四縣腔');
});
test('output candidates distinguish transliteration from semantic translation', () => {
  const kana = outputCandidate({input:'oo-tóo-bái',value:'オートバイク',script:'kana',kind:'kana',language:'jpn'});
  const meaning = outputCandidate({input:'oo-tóo-bái',value:'機車',script:'han',kind:'semantic-equivalent',language:'nan'});
  assert.equal(kana.kind,'kana');
  assert.equal(meaning.kind,'semantic-equivalent');
  assert.throws(() => outputCandidate({input:'x',value:'y',script:'han',kind:'made-up',language:'nan'}));
});

test('every configured variant sequence reaches its final member without wrapping', () => {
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
