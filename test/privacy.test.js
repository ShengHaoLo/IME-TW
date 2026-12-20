import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  LEARNING_KEYS, isLearningAllowed, emptyLearning, buildLearningExport, clearLearningData,
} from '../src/privacy.js';

const read = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');

test('sensitive fields never learn', () => {
  assert.equal(isLearningAllowed(true), false);
  assert.equal(isLearningAllowed(false), true);
});

test('export contains exactly the on-device learning data, deep-copied', () => {
  const learn = { pref: { tai5: ['台'] }, uni: { 台: 3 }, bi: { 我: { 們: 2 } }, tri: {} };
  const out = buildLearningExport(learn, ['你好'], '2026-12-20T00:00:00.000Z');
  assert.deepEqual(out, {
    app: 'IME-TW', kind: 'learning-data', version: 1,
    exportedAt: '2026-12-20T00:00:00.000Z',
    learn, clip: ['你好'],
  });
  out.learn.uni.台 = 99;
  assert.equal(learn.uni.台, 3); // export must not alias live data
  assert.deepEqual(buildLearningExport(null, null).learn, emptyLearning());
  assert.deepEqual(buildLearningExport(null, null).clip, []);
});

test('clear wipes every learning key and the clipboard history', () => {
  const data = { pref: { a: 1 }, uni: { a: 1 }, bi: {}, tri: {}, clip: ['x'], order: ['nan'] };
  const store = { set: (k, v) => { data[k] = v; } };
  const fresh = clearLearningData(store);
  for (const k of LEARNING_KEYS) assert.deepEqual(data[k], {});
  assert.deepEqual(data.clip, []);
  assert.deepEqual(data.order, ['nan']); // settings are not learning data
  assert.deepEqual(fresh, emptyLearning());
});

test('Android detects password and no-personalized-learning fields', () => {
  const kt = read('../android/app/src/main/java/org/shenghaolo/imetw/ImeService.kt');
  for (const token of [
    'TYPE_TEXT_VARIATION_PASSWORD',
    'TYPE_TEXT_VARIATION_VISIBLE_PASSWORD',
    'TYPE_TEXT_VARIATION_WEB_PASSWORD',
    'TYPE_NUMBER_VARIATION_PASSWORD',
    'IME_FLAG_NO_PERSONALIZED_LEARNING',
    '__imeSetSensitive',
    'fun isSensitive()',
  ]) assert.ok(kt.includes(token), `ImeService must handle ${token}`);
  // Field changes are observed on both entry points, and reset on finish.
  assert.match(kt, /override fun onStartInput\(/);
  assert.match(kt, /override fun onStartInputView\(/);
  assert.match(kt, /override fun onFinishInputView\(/);
});

test('keyboard gates learning, personal ranking, suggestions and clipboard on sensitive', () => {
  const app = read('../src/app.js');
  assert.match(app, /function learnWord\(text\) \{\s*if \(!isLearningAllowed\(state\.sensitive\)\) return;/);
  assert.match(app, /text\.length > 1 && isLearningAllowed\(state\.sensitive\)/); // clipboard recording
  assert.match(app, /function personalise\(list\) \{\s*if \(state\.sensitive\) return list;/);
  assert.match(app, /function suggest\(\) \{\s*if \(state\.sensitive\) return \[\];/);
  assert.match(app, /window\.__imeSetSensitive/);
  assert.match(app, /buildLearningExport\(learn, store\.get\('clip'\)/);
  assert.match(app, /learn = clearLearningData\(store\)/);
});

test('privacy policy page and settings entry points exist', () => {
  const page = read('../privacy.html');
  for (const token of ['密碼欄不學習', '匯出', '清除', '更新檢查']) {
    assert.ok(page.includes(token), `privacy.html must mention ${token}`);
  }
  const index = read('../index.html');
  assert.match(index, /href="privacy\.html"/);
  assert.match(index, /id="dict-export"/);
  assert.match(index, /id="dict-clear"/);
  const main = read('../android/app/src/main/java/org/shenghaolo/imetw/MainActivity.kt');
  assert.ok(main.includes('隱私政策'));
  assert.ok(main.includes('密碼欄'));
});
