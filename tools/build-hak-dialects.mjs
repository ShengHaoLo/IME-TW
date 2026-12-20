// Builds the six Hakka dialect dictionaries from the MOE 臺灣客語辭典
// per-dialect rows as imported on the main branch (data/moe/hak-*.js,
// verbatim headword + reading, CC BY-ND 3.0 TW; see data/NOTICE.md).
//
//   node tools/build-hak-dialects.mjs <dir containing hak-sixian.js ...>
//
// Output: data/hak.tsv (四縣, the historical path) and
// data/hak/<dialect>.tsv for the other five. Rows:
// text <TAB> reading (superscript 調值) <TAB> toneless keys.
// Only format conversion: variant readings (又讀/俗音/文/白/特/合音...)
// become separate rows, tone digits become superscripts, lookup keys
// are derived (plus p/t/k spellings of checked -b/-d/-g codas).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { toLatinKey } from '../src/engine.js';

const [dir] = process.argv.slice(2);
if (!dir) {
  console.error('usage: node tools/build-hak-dialects.mjs <dir with hak-*.js>');
  process.exit(1);
}

const DIALECTS = ['sixian', 'nan-sixian', 'hailu', 'dapu', 'raoping', 'zhaoan'];
const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const superscript = (s) => s.replace(/[0-9]/g, (d) => SUP[Number(d)]);
const usable = (title) => title && [...title].length <= 6 && !/[\ue000-\uf8ff{}\u20de]/.test(title);
// Reading annotations that precede a variant pronunciation.
const PREFIX = /^(?:又俗音|又讀|俗音|特殊音|合音|特|文|白)/;

for (const dialect of DIALECTS) {
  const src = readFileSync(join(dir, `hak-${dialect}.js`), 'utf8');
  const rowsJson = /export const ROWS = (".*");?\s*$/s.exec(src)?.[1];
  if (!rowsJson) throw new Error(`hak-${dialect}.js: ROWS not found`);
  const seen = new Set();
  const rows = [];
  for (const line of JSON.parse(rowsJson).trim().split('\n')) {
    const [text, reading] = line.split('\t');
    if (!usable(text) || !reading) continue;
    // Split into whole-word variant readings: annotations restart the
    // syllable sequence, so group syllables by variant boundaries.
    const groups = [];
    let cur = [];
    for (const tok of reading.split(/[\u3000]+/).filter(Boolean)) {
      const annotated = PREFIX.test(tok);
      const clean = tok.replace(PREFIX, '');
      const syls = clean.split(/\s+/).filter(Boolean)
        .flatMap((s) => s.split(/[，,]/).filter(Boolean));
      if (annotated && cur.length) { groups.push(cur); cur = []; }
      cur.push(...syls);
      // A following annotated token starts a new variant; handled above.
      if (annotated) { groups.push(cur); cur = []; }
    }
    if (cur.length) groups.push(cur);
    for (const syls of groups) {
      if (!syls.length || !syls.every((s) => /^[a-z]+[0-9]+$/.test(s))) continue;
      const shown = syls.map(superscript).join(' ');
      const id = `${text}\t${shown}`;
      if (seen.has(id)) continue;
      seen.add(id);
      const plain = syls.map((s) => s.replace(/[0-9]+$/, '')).join('');
      const stops = syls.map((s) => s.replace(/[0-9]+$/, '')
        .replace(/(?<=[aeiouy])([bdg])$/, (c) => ({ b: 'p', d: 't', g: 'k' })[c])).join('');
      const keys = [...new Set([toLatinKey(plain), toLatinKey(stops)].filter(Boolean))];
      if (keys.length) rows.push({ text, reading: shown, keys });
    }
  }
  rows.sort((a, b) => [...a.text].length - [...b.text].length);
  const body = rows.map((r) => `${r.text}\t${r.reading}\t${r.keys.join(',')}`).join('\n');
  const out = dialect === 'sixian' ? 'data/hak.tsv' : `data/hak/${dialect}.tsv`;
  mkdirSync(new URL('../data/hak/', import.meta.url), { recursive: true });
  writeFileSync(new URL(`../${out}`, import.meta.url), `${body}\n`);
  console.log(out, rows.length);
}
