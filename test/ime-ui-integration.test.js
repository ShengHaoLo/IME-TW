import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');

test('IME app wires tested Shift, space, language and top-band helpers', async () => {
  const app = await read('../src/app.js');
  assert.match(app, /shiftBehavior\(state\.kbd, state\.layer\)/);
  assert.match(app, /candidateLanguage\(candidate, activeOrder\(\)\[0\], LANG_NAME\)/);
  assert.match(app, /shouldCommitSpaceTap\(/);
  assert.match(app, /topBandMode\(state\.buffer\)/);
  assert.doesNotMatch(app, /b\.textContent = 'English \(US\)'/);
});

test('Android IME editor bridge serializes InputConnection operations on main looper', async () => {
  const service = await read('../android/app/src/main/java/org/shenghaolo/imetw/ImeService.kt');
  assert.match(service, /private val mainHandler = Handler\(Looper\.getMainLooper\(\)\)/);
  assert.match(service, /mainHandler\.post \{ currentInputConnection\?\.setComposingText\(text, 1\) \}/);
  assert.match(service, /minimumHeight = \(332 \* density\)\.toInt\(\)/);
});

test('Android keyboard top band switches between options and candidates', async () => {
  const css = await read('../style.css');
  assert.match(css, /body\.ime-mode:not\(\.is-composing\) #candidate-strip \{ display: none; \}/);
  assert.match(css, /body\.ime-mode\.is-composing #function-row \{ display: none; \}/);
  assert.match(css, /body\.ime-mode:not\(\.is-composing\) #function-row/);
  assert.match(css, /body\.ime-mode\.is-composing #candidate-strip/);
});
