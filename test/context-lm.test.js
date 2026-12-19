import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { candidates } from '../src/engine.js';
import { parseTsv, parseFreq } from '../src/dictdata.js';

const load = (lang) => parseTsv(readFileSync(new URL(`../data/${lang}.tsv`, import.meta.url), 'utf8'), lang);
const loadFile = (lang, file) => parseTsv(readFileSync(new URL(`../data/${file}.tsv`, import.meta.url), 'utf8'), lang);
const dicts = { nan: load('nan'), hak: load('hak'), cmn: load('cmn'), ind: loadFile('ind', 'ind/ami'), eng: loadFile('eng', 'eng') };
const freq = parseFreq(readFileSync(new URL('../data/freq.tsv', import.meta.url), 'utf8'));
for (const l of ['nan', 'hak', 'cmn']) dicts[l].applyFreq(freq);
const order = ['nan', 'hak', 'cmn', 'ind', 'eng'];

test('compound continuation: after 台, uan ranks 灣 first', () => {
  const plain = candidates('uan', dicts, order);
  const ctx = candidates('uan', dicts, order, 40, () => 0, { context: '台' });
  assert.equal(ctx[0].text, '灣', JSON.stringify(ctx.slice(0, 5).map((c) => c.text)));
  assert.ok(plain.some((c) => c.text === '灣'));
});

test('personal bigram re-ranks homophones', () => {
  const bigram = { '我': { '愛': 20 } };
  const ctx = candidates('ai', dicts, order, 40, () => 0, { context: '我', bigram });
  assert.equal(ctx[0].text, '愛', JSON.stringify(ctx.slice(0, 5).map((c) => c.text)));
});

test('trigram outweighs bigram', () => {
  const bigram = { '灣': { '人': 1 } };
  const trigram = { '台 灣': { '人': 10 } };
  const ctx = candidates('lang', dicts, order, 40, () => 0,
    { context: '灣', prev2: '台 灣', bigram, trigram });
  assert.ok(ctx.slice(0, 3).some((c) => c.text === '人'), JSON.stringify(ctx.slice(0, 5).map((c) => c.text)));
});

test('context ranking stays fast', () => {
  const t0 = performance.now();
  candidates('tai', dicts, order, 40, () => 0, { context: '臺灣', bigram: { '臺灣': { '台': 5 } } });
  assert.ok(performance.now() - t0 < 500);
});
