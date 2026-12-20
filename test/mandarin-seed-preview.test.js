import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseTsv, parseFreq } from '../src/dictdata.js';
import { buildMandarinSeedPreview } from '../tools/build-mandarin-seed-preview.mjs';

test('Mandarin seed preview uses at least 20 real runtime candidate lists and stays unreviewed', () => {
  const dict = parseTsv(readFileSync(new URL('../data/cmn.tsv', import.meta.url), 'utf8'), 'cmn');
  dict.applyFreq(parseFreq(readFileSync(new URL('../data/freq.tsv', import.meta.url), 'utf8')));
  const preview = buildMandarinSeedPreview(dict);
  assert.equal(preview.cases.length, 24, JSON.stringify(preview.generation.skipped));
  assert.ok(preview.cases.every(item => item.candidates.length >= 2));
  assert.ok(preview.cases.filter(item => item.split === 'test').length >= 4);
  assert.ok(preview.cases.filter(item => item.split === 'dev').length >= 3);
  assert.ok(preview.cases.every(item => item.annotationStatus === 'draft'));
  const groupSplits = new Map();
  for (const item of preview.cases) {
    if (groupSplits.has(item.leakageGroup)) assert.equal(item.split, groupSplits.get(item.leakageGroup));
    groupSplits.set(item.leakageGroup, item.split);
  }
  assert.ok(preview.cases.every(item => item.annotations.length === 0));
  assert.ok(preview.cases.every(item => item.baselineOrder.join('|') === item.candidateOrder.join('|')));
  assert.ok(preview.cases.every(item => !('relevance' in item) && !('goldOrder' in item)));
  assert.equal(preview.provenance.kind, 'project-authored');
  assert.match(preview.provenance.attribution, /CC BY-ND 3.0 Taiwan/);
});
