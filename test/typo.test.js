import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { candidates, typoVariants } from '../src/engine.js';
import { parseTsv, parseFreq } from '../src/dictdata.js';

const load = (lang) => parseTsv(readFileSync(new URL(`../data/${lang}.tsv`, import.meta.url), 'utf8'), lang);
const loadFile = (lang, file) => parseTsv(readFileSync(new URL(`../data/${file}.tsv`, import.meta.url), 'utf8'), lang);
const dicts = { nan: load('nan'), hak: load('hak'), cmn: load('cmn'), ind: loadFile('ind', 'ind/ami'), eng: loadFile('eng', 'eng') };
const freq = parseFreq(readFileSync(new URL('../data/freq.tsv', import.meta.url), 'utf8'));
for (const l of ['nan', 'hak', 'cmn']) dicts[l].applyFreq(freq);
const order = ['nan', 'hak', 'cmn', 'ind', 'eng'];

test('typoVariants covers delete/transpose/replace/insert', () => {
  const v = typoVariants('tai');
  for (const k of ['ti', 'tia', 'tqi', 'ttai', 'taai']) assert.ok(v.has(k), k);
  assert.ok(!v.has('tai'));
});

test('transposed tai5 (tia5) still offers 台 as a correction', () => {
  const c = candidates('tia5', dicts, order);
  const hit = c.find((x) => x.text === '台');
  assert.ok(hit, JSON.stringify(c.slice(0, 8)));
  assert.ok(hit.typo && hit.label.startsWith('校正'));
});

test('wrong letter tqi5 offers 台; omitted tone tai matches normally', () => {
  assert.ok(candidates('tqi5', dicts, order).some((x) => x.text === '台' && x.typo));
  const normal = candidates('tai', dicts, order);
  assert.ok(normal.some((x) => x.text === '台' && !x.typo));
  // Corrections never lead when normal candidates exist.
  assert.ok(!normal[0].typo);
});

test('english typo correction via frequency dictionary', () => {
  const c = candidates('helo', dicts, ['eng', 'nan', 'hak', 'cmn', 'ind']);
  assert.ok(c.some((x) => x.text === 'hello'), JSON.stringify(c.slice(0, 8).map((x) => x.text)));
});

test('typo correction can be turned off', () => {
  const c = candidates('tia5', dicts, order, 40, () => 0, { typo: false });
  assert.ok(!c.some((x) => x.typo));
});

test('typo search stays fast on a long key', () => {
  const t0 = performance.now();
  candidates('taiuanlangxyz', dicts, order);
  assert.ok(performance.now() - t0 < 500, 'typo search too slow');
});
