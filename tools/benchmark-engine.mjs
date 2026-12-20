import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { candidates } from '../src/engine.js';
import { parseFreq, parseTsv } from '../src/dictdata.js';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const dicts = {
  nan: parseTsv(read('../data/nan.tsv'), 'nan'),
  hak: parseTsv(read('../data/hak.tsv'), 'hak'),
  cmn: parseTsv(read('../data/cmn.tsv'), 'cmn'),
  ind: parseTsv(read('../data/ind/ami.tsv'), 'ind'),
  eng: parseTsv(read('../data/eng.tsv'), 'eng')
};
const frequencies = parseFreq(read('../data/freq.tsv'));
for (const lang of ['nan', 'hak', 'cmn']) dicts[lang].applyFreq(frequencies);

const cases = [
  { id: 'cmn-taiwan', input: 'taiwan', order: ['cmn', 'nan', 'hak'], expected: '臺灣' },
  { id: 'nan-tsui', input: 'tsui2', order: ['nan', 'hak', 'cmn'], expected: '水' },
  { id: 'hak-shui', input: 'shui', order: ['hak', 'nan', 'cmn'], expected: '水' },
  { id: 'ami-cecay', input: 'cecay', order: ['ind', 'nan', 'hak', 'cmn'], expected: 'cecay' },
  { id: 'eng-hel', input: 'hel', order: ['eng', 'nan', 'hak', 'cmn'], expected: 'help' }
];

const percentile = (values, p) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * p))];
};
const results = [];
for (const item of cases) {
  const firstStart = performance.now();
  const first = candidates(item.input, dicts, item.order);
  const firstMs = performance.now() - firstStart;
  if (!first.some((candidate) => candidate.text === item.expected)) {
    throw new Error(`${item.id}: expected candidate "${item.expected}" was not returned`);
  }
  for (let i = 0; i < 25; i++) candidates(item.input, dicts, item.order);
  const samples = [];
  for (let i = 0; i < 150; i++) {
    const start = performance.now();
    candidates(item.input, dicts, item.order);
    samples.push(performance.now() - start);
  }
  results.push({
    id: item.id,
    input: item.input,
    expectedCandidate: item.expected,
    firstQueryMs: Number(firstMs.toFixed(3)),
    warmP50Ms: Number(percentile(samples, 0.50).toFixed(3)),
    warmP95Ms: Number(percentile(samples, 0.95).toFixed(3)),
    samples: samples.length
  });
}
console.log(JSON.stringify({
  benchmark: 'IME-TW engine lookup latency',
  note: 'First-query is measured after dictionary loading; this is not cold-start or full app launch latency.',
  runtime: process.version,
  results
}, null, 2));
