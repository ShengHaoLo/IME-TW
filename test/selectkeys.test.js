import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { candidateIndexForDigit, candidateNumber, SELECT_DIGITS } from '../src/selectkeys.js';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('digits 1-9 pick the numbered candidate while composing', () => {
  for (const [i, d] of [...SELECT_DIGITS].entries()) {
    assert.equal(candidateIndexForDigit(d, { enabled: true, composing: true, count: 20 }), i);
  }
  assert.equal(candidateIndexForDigit('1', { composing: true, count: 1 }), 0);
});

test('not composing: digit keeps ordinary input meaning (QWERTY digit / 大千 symbol)', () => {
  assert.equal(candidateIndexForDigit('1', { enabled: true, composing: false, count: 20 }), null);
  assert.equal(candidateIndexForDigit('8', { enabled: true, composing: false, count: 20 }), null);
});

test('setting off restores tone digits and the 大千 number row', () => {
  assert.equal(candidateIndexForDigit('5', { enabled: false, composing: true, count: 20 }), null);
  assert.equal(candidateNumber(0, { enabled: false, composing: true }), null);
});

test('0 and digits beyond the candidate count fall through to input, not dead keys', () => {
  assert.equal(candidateIndexForDigit('0', { composing: true, count: 20 }), null);
  assert.equal(candidateIndexForDigit('6', { composing: true, count: 3 }), null);
  assert.equal(candidateIndexForDigit('a', { composing: true, count: 20 }), null);
  assert.equal(candidateIndexForDigit('!', { composing: true, count: 20 }), null);
});

test('only the first nine composing candidates are numbered', () => {
  assert.deepEqual(
    Array.from({ length: 12 }, (_, i) => candidateNumber(i, { composing: true })),
    ['1', '2', '3', '4', '5', '6', '7', '8', '9', null, null, null],
  );
  assert.equal(candidateNumber(0, { composing: false }), null); // suggestions unnumbered
});

test('app wires numbering, physical-key selection before 大千 map, and the toggle', () => {
  const app = read('src/app.js');
  assert.match(app, /candidateNumber\(i, \{ enabled: state\.numSelect, composing: Boolean\(state\.buffer\) \}\)/);
  assert.match(app, /className = 'num'/);
  // Selection is checked before the 大千 symbol map, so composing digits
  // select and non-composing digits fall through to ㄅㄉˇˋ… input.
  const pick = app.indexOf("state.kbd === 'dachen' && !e.shiftKey && pickByDigit(e.key)");
  const map = app.indexOf("state.kbd === 'dachen' && !e.shiftKey && DACHEN_MAP[e.key]");
  assert.ok(pick >= 0 && map > pick, 'pickByDigit must precede DACHEN_MAP in the keydown handler');
  assert.match(app, /function typePlain\(c\) \{\n  state\.cycle = null;\n  if \(pickByDigit\(c\)\) return;/);
  assert.match(app, /toggle-numselect/);
  assert.match(app, /numSelect: false,/); // default off: tai5 tone digit must keep working (smoke test)
  assert.match(app, /getNumSelect/);
  assert.match(app, /setNumSelect/);
});

test('menu toggle, help text, styles and SW asset list cover the feature', () => {
  const index = read('index.html');
  assert.match(index, /id="toggle-numselect" aria-pressed="false">數字選字 1–9</);
  assert.match(index, /沒在組字時數字鍵照常輸入（大千模式輸入該鍵注音，如 1 是 ㄅ）/);
  assert.match(read('style.css'), /#cands li \.num \{/);
  assert.match(read('sw.js'), /'src\/selectkeys\.js'/);
});

test('Android settings mirror the toggle through the bridge', () => {
  assert.match(read('android/app/src/main/java/org/shenghaolo/imetw/SettingsStore.kt'), /getBoolean\("num_select", false\)/);
  const svc = read('android/app/src/main/java/org/shenghaolo/imetw/ImeService.kt');
  assert.match(svc, /fun getNumSelect\(\): Boolean/);
  assert.match(svc, /fun setNumSelect\(on: Boolean\)/);
  assert.match(read('android/app/src/main/java/org/shenghaolo/imetw/MainActivity.kt'), /數字選字 1–9/);
});
