import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseTsv, parseTsvChunked, parseFreq } from '../src/dictdata.js';

const tsv = readFileSync(new URL('../data/cmn.tsv', import.meta.url), 'utf8');
const freq = parseFreq(readFileSync(new URL('../data/freq.tsv', import.meta.url), 'utf8'));

test('columnar + chunked cmn parse matches sync parse (issue #16)', async () => {
  const sync = parseTsv(tsv, 'cmn');
  const chunked = await parseTsvChunked(tsv, 'cmn', 5000);
  assert.equal(chunked.size, 156615);
  assert.equal(chunked.size, sync.size);
  assert.equal(chunked.sortedKeys.length, sync.sortedKeys.length);
  sync.applyFreq(freq);
  chunked.applyFreq(freq);
  for (const key of ['tai', 'ㄊㄞ', 'wo', 'ㄨㄛ', 'zhong', 'ㄓㄨㄥ', 'a']) {
    assert.deepEqual(
      chunked.lookup(key).map((e) => [e.text, e.reading, e.keys]),
      sync.lookup(key).map((e) => [e.text, e.reading, e.keys]),
      key,
    );
  }
  assert.deepEqual(
    chunked.continuations('臺').map((e) => e.text),
    sync.continuations('臺').map((e) => e.text),
  );
  assert.ok(chunked.lookup('ㄊㄞ').some((e) => e.text === '台'));
});
