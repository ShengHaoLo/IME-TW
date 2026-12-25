import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  normalizeOneHand, normalizeOneHandWidth, normalizeGlide,
  isGlideStart, pathLetters, decodeGlide, resample,
  ONE_HAND_WIDTH_DEFAULT,
} from '../src/glide.js';
import { Dictionary } from '../src/engine.js';
import { parseTsv, parseFreq } from '../src/dictdata.js';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

// QWERTY geometry like a phone keyboard (36px key pitch, staggered rows).
const ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
const W = 36;
const centers = {};
ROWS.forEach((row, y) => [...row].forEach((c, x) => {
  centers[c] = { x: 20 + x * W + (y === 1 ? W / 2 : y === 2 ? W : 0), y: 24 + y * 48 };
}));
// A glide through the centres of `word`, with a little finger wobble.
const glidePath = (word) => [...word].map((c, i) => ({
  x: centers[c].x + ((i * 7) % 5) - 2,
  y: centers[c].y + ((i * 3) % 5) - 2,
}));

function dictOf(entries) {
  return new Dictionary(entries.map(([text, key, f]) => ({
    text, reading: key, keys: [key], f: f || 0,
  })));
}

test('one-hand settings normalise and clamp (#44)', () => {
  assert.equal(normalizeOneHand('left'), 'left');
  assert.equal(normalizeOneHand('right'), 'right');
  assert.equal(normalizeOneHand('off'), 'off');
  assert.equal(normalizeOneHand('floating'), 'off');
  assert.equal(normalizeOneHand(null), 'off');
  assert.equal(normalizeOneHandWidth(80), 80);
  assert.equal(normalizeOneHandWidth(30), 60);
  assert.equal(normalizeOneHandWidth(120), 95);
  assert.equal(normalizeOneHandWidth('75'), 75);
  assert.equal(normalizeOneHandWidth(null), ONE_HAND_WIDTH_DEFAULT);
  assert.equal(normalizeOneHandWidth('wide'), ONE_HAND_WIDTH_DEFAULT);
});

test('glide defaults on, only an explicit off disables it (#40)', () => {
  assert.equal(normalizeGlide(null), true);
  assert.equal(normalizeGlide(true), true);
  assert.equal(normalizeGlide(false), false);
});

test('a tap or small drift never becomes a glide; leaving the key does', () => {
  const start = centers.h;
  assert.equal(isGlideStart(start, { x: start.x + 4, y: start.y + 3 }, W), false);
  assert.equal(isGlideStart(start, { x: start.x + 20, y: start.y }, W), false);
  assert.equal(isGlideStart(start, centers.e, W), true);
  assert.equal(isGlideStart(null, centers.e, W), false);
});

test('path letters follow the finger in order, duplicates collapsed', () => {
  const letters = pathLetters(glidePath('hello'), centers, W);
  assert.equal(letters[0], 'h');
  assert.equal(letters[letters.length - 1], 'o');
  assert.ok(letters.includes('e') && letters.includes('l'));
  assert.deepEqual(pathLetters([], centers, W), []);
  assert.equal(resample([{ x: 0, y: 0 }, { x: 10, y: 0 }], 3).length, 3);
});

test('decode: English glide picks the word, alternatives follow', () => {
  const dicts = {
    eng: dictOf([['hello', 'hello', 1e6], ['hell', 'hell', 5e5], ['helo', 'helo', 10]]),
    nan: dictOf([['鞋', 'heko', 100]]),
  };
  const out = decodeGlide(glidePath('hello'), centers, W, dicts, ['nan', 'eng']);
  assert.equal(out[0].key, 'hello');
  assert.equal(out[0].lang, 'eng');
  assert.ok(out.length > 1, 'alternatives are offered');
});

test('decode: romanisation glide finds the toneless key', () => {
  const dicts = {
    cmn: dictOf([['臺灣', 'taiwan', 1e6], ['太原', 'taiyuan', 1e5]]),
    nan: dictOf([['台', 'tai', 1e5]]),
    eng: dictOf([['taiwan', 'taiwan', 100]]),
  };
  const out = decodeGlide(glidePath('taiwan'), centers, W, dicts, ['nan', 'cmn', 'eng']);
  assert.equal(out[0].key, 'taiwan');
});

test('decode: a path that visits fewer than two keys decodes to nothing', () => {
  const dicts = { eng: dictOf([['a', 'a', 1]]) };
  assert.deepEqual(decodeGlide([centers.a, centers.a], centers, W, dicts, ['eng']), []);
  assert.deepEqual(decodeGlide([], centers, W, dicts, ['eng']), []);
});

test('decode against the real dictionaries: hello / taiwan / hakga / tsiah', () => {
  const dicts = {};
  for (const l of ['nan', 'hak', 'cmn', 'eng']) dicts[l] = parseTsv(read(`data/${l}.tsv`), l);
  dicts.ind = parseTsv(read('data/ind/ami.tsv'), 'ind');
  const freq = parseFreq(read('data/freq.tsv'));
  for (const l of ['nan', 'hak', 'cmn']) dicts[l].applyFreq(freq);
  const order = ['nan', 'hak', 'cmn', 'ind', 'eng'];
  for (const word of ['hello', 'taiwan', 'keyboard', 'morning', 'gua', 'tsiah']) {
    const out = decodeGlide(glidePath(word), centers, W, dicts, order);
    assert.equal(out[0]?.key, word, `glide ${word} -> ${out.map((o) => o.key).join(',')}`);
  }
  // 客家 is hak-ga in Hakka romanisation; gliding h-a-k-k-a lands there.
  const hak = decodeGlide(glidePath('hakka'), centers, W, dicts, order);
  assert.equal(hak[0]?.key, 'hakga');
  assert.equal(hak[0]?.lang, 'hak');
});

test('app wires glide without breaking long-press, candidate strip or space', () => {
  const app = read('src/app.js');
  // Glide only on QWERTY letters, never with Shift (variant cycling).
  assert.match(app, /state\.glide && state\.kbd === 'qwerty' && state\.layer === 'abc'\n    && \/\^\[a-z\]\$\/\.test\(base\) && !state\.shift/);
  // Moving early cancels the long-press timer; once the popup opened the
  // press can never become a glide (slide-to-variant preserved).
  assert.match(app, /if \(opened\) \{[\s\S]*?itemAt\(e\.clientX, e\.clientY\)/);
  assert.match(app, /clearTimeout\(timer\); \/\/ moving early cancels the long-press popup/);
  // Candidate strip is a separate injected controller; space bar remains in the shell.
  const candidateController = read('src/candidate-strip-controller.js');
  assert.match(app, /setupCandidateStripController\(/);
  assert.match(candidateController, /export function setupCandidateStripController\(/);
  assert.match(candidateController, /\['pointerdown', onPointerDown\]/);
  assert.match(app, /function spaceKey\(\)/);
  // A second finger tapping mid-glide does not type.
  assert.match(app, /if \(!cancelled && glideOwner === null\) tapKey\(base, tap\)/);
  // Glide candidates drop away as soon as the buffer changes.
  assert.match(app, /state\.glideCands && state\.glideFor === state\.buffer/);
  // body[data-onehand] drives the CSS, so menu wiring must select
  // buttons only or every tap would re-apply the one-hand setting.
  assert.equal((app.match(/button\[data-onehand\]/g) || []).length, 2);
  assert.ok(!app.includes("querySelectorAll('[data-onehand]')"));
  // Settings persist and sync through the Android bridge.
  for (const token of ['getOneHand', 'setOneHand', 'getOneHandWidth', 'setOneHandWidth', 'getGlide', 'setGlide']) {
    assert.ok(app.includes(token), `app must use bridge ${token}`);
  }
});

test('menu, styles and SW cover one-hand + glide; version is v23', () => {
  const index = read('index.html');
  assert.match(index, /data-onehand="left"/);
  assert.match(index, /data-onehand="right"/);
  assert.match(index, /id="onehand-width" type="range" min="60" max="95"/);
  assert.match(index, /id="toggle-glide" aria-pressed="true">滑行輸入</);
  assert.match(index, /id="version">v23</);
  const css = read('style.css');
  assert.match(css, /body\[data-onehand="left"\][\s\S]*?margin-right: auto/);
  assert.match(css, /body\[data-onehand="right"\][\s\S]*?margin-left: auto/);
  assert.match(css, /#glide-trail \{/);
  const sw = read('sw.js');
  assert.match(sw, /ime-tw-v23/);
  assert.ok(sw.includes("'src/glide.js'"), 'service worker precaches glide.js');
});

test('Android settings mirror one-hand + glide through the bridge', () => {
  const store = read('android/app/src/main/java/org/shenghaolo/imetw/SettingsStore.kt');
  assert.match(store, /getString\("one_hand", "off"\)/);
  assert.match(store, /getInt\("one_hand_width", 80\)\.coerceIn\(60, 95\)/);
  assert.match(store, /getBoolean\("glide", true\)/);
  const svc = read('android/app/src/main/java/org/shenghaolo/imetw/ImeService.kt');
  for (const fn of ['getOneHand', 'setOneHand', 'getOneHandWidth', 'setOneHandWidth', 'getGlide', 'setGlide']) {
    assert.ok(svc.includes(`fun ${fn}(`), `bridge must expose ${fn}`);
  }
  const main = read('android/app/src/main/java/org/shenghaolo/imetw/MainActivity.kt');
  assert.match(main, /單手寬度/);
  assert.match(main, /滑行輸入/);
  assert.match(main, /"left" to "靠左"/);
});
