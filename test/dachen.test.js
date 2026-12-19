import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { candidates, bpmfToLatinKey } from '../src/engine.js';
import { parseTsv, parseFreq } from '../src/dictdata.js';
import { DACHEN_ROWS, variantsFor } from '../src/layout.js';

const load = (lang) => parseTsv(readFileSync(new URL(`../data/${lang}.tsv`, import.meta.url), 'utf8'), lang);
const loadFile = (lang, file) => parseTsv(readFileSync(new URL(`../data/${file}.tsv`, import.meta.url), 'utf8'), lang);
const dicts = { nan: load('nan'), hak: load('hak'), cmn: load('cmn'), ind: loadFile('ind', 'ind/ami'), eng: loadFile('eng', 'eng') };
const freq = parseFreq(readFileSync(new URL('../data/freq.tsv', import.meta.url), 'utf8'));
for (const l of ['nan', 'hak', 'cmn']) dicts[l].applyFreq(freq);

test('bpmf sequence converts to latin key', () => {
  assert.equal(bpmfToLatinKey('ㄊㄞ'), 'thai');
  assert.equal(bpmfToLatinKey('ㆠㄚ'), 'ba');
});

test('dachen mode candidates across languages', () => {
  const c = candidates('ㄉㄞ', dicts, ['nan', 'hak', 'cmn', 'ind', 'eng']);
  assert.ok(c.some((x) => x.text === '台'), JSON.stringify(c.slice(0, 8).map((x) => x.text)));
  const cmn = candidates('ㄋㄧ', dicts, ['cmn', 'nan', 'hak', 'ind', 'eng']);
  assert.ok(cmn.some((x) => x.text === '你'));
});

test('extended Bopomofo reachable from dachen keys except ㆳㆸ-ㆿ (removed from cycles)', () => {
  const keys = DACHEN_ROWS.join('');
  const reachable = new Set([...keys, ...[...keys].flatMap((k) => variantsFor(k).map((v) => v.text))].join(''));
  const missing = [];
  for (let c = 0x31a0; c <= 0x31bf; c++) {
    if (c === 0x31b3 || c >= 0x31b8) continue; // ㆳㆸ-ㆿ 移出循環
    if (!reachable.has(String.fromCharCode(c))) missing.push('U+' + c.toString(16));
  }
  assert.deepEqual(missing, []);
});
