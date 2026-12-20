import test from 'node:test';
import assert from 'node:assert/strict';
import { Dictionary as EngineDictionary } from '../src/engine.js';
import { Dictionary } from '../src/dictionary.js';

const entry = (text, key, f = 0) => ({ text, keys: [key], reading: '', src: 'fixture', f });

test('engine compatibility export is the extracted Dictionary class', () => {
  assert.equal(EngineDictionary, Dictionary);
});

test('exact lookup and prefix completions preserve established ordering', () => {
  const dict = new Dictionary([
    entry('台', 'tai'),
    entry('臺灣', 'taiwan'),
    entry('太', 'tai'),
    entry('泰', 'ta'),
  ]);
  assert.deepEqual(dict.lookup('tai').map((x) => x.text), ['台', '太', '臺灣']);
});

test('frequency application sorts homophones while preserving stable ties', () => {
  const dict = new Dictionary([
    entry('甲', 'jia'),
    entry('乙', 'jia'),
    entry('丙', 'jia')
  ]);
  dict.applyFreq(new Map([['乙', 30], ['甲', 30], ['丙', 5]]));
  assert.deepEqual(dict.lookup('jia').map((x) => x.text), ['甲', '乙', '丙']);
});

test('continuations return only longer prefix matches in frequency order', () => {
  const dict = new Dictionary([
    entry('台', 'tai'),
    entry('台灣', 'taiwan', 3),
    entry('台灣人', 'taiwanren', 8),
    entry('太陽', 'taiyang', 4)
  ]);
  assert.deepEqual(dict.continuations('台').map((x) => x.text), ['台灣人', '台灣']);
});

test('empty lookup remains an empty result', () => {
  const dict = new Dictionary([]);
  assert.deepEqual(dict.lookup(''), []);
});
