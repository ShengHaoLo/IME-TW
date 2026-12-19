// Measure dictionary parse cost/memory per language (issue #16).
import { readFileSync } from 'node:fs';
import { parseTsv } from '../src/dictdata.js';
for (const [lang, file] of [['nan','nan'],['hak','hak'],['cmn','cmn'],['eng','eng'],['ind','ind/ami']]) {
  const tsv = readFileSync(new URL(`../data/${file}.tsv`, import.meta.url), 'utf8');
  const before = process.memoryUsage().heapUsed;
  const t0 = performance.now();
  const dict = parseTsv(tsv, lang);
  const ms = performance.now() - t0;
  const mb = (process.memoryUsage().heapUsed - before) / 1048576;
  console.log(`${lang}: ${(tsv.length/1048576).toFixed(2)}MB tsv, parse ${ms.toFixed(0)}ms, heap +${mb.toFixed(1)}MB, entries ${dict.entries?.length ?? '?'}`);
}
