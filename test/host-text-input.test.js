import test from 'node:test';
import assert from 'node:assert/strict';
import { createHostTextInputAdapter } from '../src/host-text-input.js';

function textarea(value = '', start = value.length, end = start) {
  return {
    value, selectionStart: start, selectionEnd: end,
    setRangeText(text, from, to, mode) {
      this.value = this.value.slice(0, from) + text + this.value.slice(to);
      const next = mode === 'end' ? from + text.length : from;
      this.selectionStart = next;
      this.selectionEnd = next;
    },
    setSelectionRange(start, end) {
      this.selectionStart = start;
      this.selectionEnd = end;
    },
  };
}

test('browser adapter commits text at the current selection and dispatches input', () => {
  const editor = textarea('abc', 1, 2);
  let inputs = 0;
  const host = createHostTextInputAdapter({ textarea: editor, dispatchInput: () => inputs++ });
  host.commit('X');
  assert.equal(editor.value, 'aXc');
  assert.equal(editor.selectionStart, 2);
  assert.equal(inputs, 1);
});

test('browser adapter deletes selection or the previous grapheme', () => {
  const selected = textarea('abcd', 1, 3);
  const host1 = createHostTextInputAdapter({ textarea: selected });
  host1.deleteBeforeCaret();
  assert.equal(selected.value, 'ad');

  const grapheme = textarea('a👨‍👩‍👧‍👦', 'a👨‍👩‍👧‍👦'.length);
  const host2 = createHostTextInputAdapter({ textarea: grapheme });
  host2.deleteBeforeCaret();
  assert.equal(grapheme.value, 'a');
});

test('browser adapter supports bounded caret movement and text context queries', () => {
  const editor = textarea('hello', 2);
  const host = createHostTextInputAdapter({ textarea: editor });
  assert.equal(host.previousCharacter(), 'e');
  assert.equal(host.textBeforeCaret(), 'he');
  host.moveCaret(-9);
  assert.equal(editor.selectionStart, 0);
  host.moveCaret(99);
  assert.equal(editor.selectionStart, 5);
});

test('Android adapter forwards editor operations and optional lifecycle methods', () => {
  const calls = [];
  const bridge = {
    commit: (text) => calls.push(['commit', text]),
    deleteBefore: () => calls.push(['delete']),
    moveCaret: (delta) => calls.push(['move', delta]),
    setComposingText: (text) => calls.push(['compose', text]),
    finishComposingText: () => calls.push(['finish']),
    showInputMethodPicker: () => calls.push(['picker']),
    copyText: (text) => { calls.push(['copy', text]); return true; },
  };
  const host = createHostTextInputAdapter({ androidBridge: bridge });
  assert.equal(host.kind, 'android');
  host.commit('你好');
  host.deleteBeforeCaret();
  host.deleteBackwardUnits(2);
  host.moveCaret(-1);
  host.setComposingText('ㄅㄚ');
  host.finishComposingText();
  assert.equal(host.showInputMethodPicker(), true);
  assert.equal(host.copyTextAvailable, true);
  assert.equal(host.copyText('{}'), true);
  assert.deepEqual(calls, [
    ['commit', '你好'], ['delete'], ['delete'], ['delete'], ['move', -1],
    ['compose', 'ㄅㄚ'], ['finish'], ['picker'], ['copy', '{}'],
  ]);
});

test('adapter validates host contracts and input values', () => {
  assert.throws(() => createHostTextInputAdapter(), /textarea-like/);
  assert.throws(() => createHostTextInputAdapter({ androidBridge: {} }), /commit/);
  const editor = textarea();
  const host = createHostTextInputAdapter({ textarea: editor });
  assert.throws(() => host.commit(1), /committed text/);
  assert.throws(() => host.deleteBackwardUnits(-1), /non-negative/);
  assert.throws(() => host.moveCaret(1.5), /integer/);
});
