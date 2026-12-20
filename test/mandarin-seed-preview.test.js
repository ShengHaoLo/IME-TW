import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseTsv, parseFreq } from '../src/dictdata.js';
import { buildMandarinSeedPreview } from '../tools/build-mandarin-seed-preview.mjs';
test('Mandarin preview separates candidate generation from ranking and preserves missing targets',()=>{
 const dict=parseTsv(readFileSync(new URL('../data/cmn.tsv',import.meta.url),'utf8'),'cmn');
 dict.applyFreq(parseFreq(readFileSync(new URL('../data/freq.tsv',import.meta.url),'utf8')));
 const preview=buildMandarinSeedPreview(dict);
 assert.equal(preview.cases.length,24,JSON.stringify(preview.generation.skipped));
 assert.ok(preview.cases.every(item=>item.annotationStatus==='draft'));
 assert.ok(preview.cases.every(item=>item.baselineOrder.join('|')===item.candidateOrder.join('|')));
 assert.ok(preview.cases.every(item=>item.targetText&&['present','absent'].includes(item.targetMatchStatus)));
 assert.ok(preview.cases.every(item=>item.targetJudgmentStatus==='unreviewed'));
 assert.equal(preview.generation.metrics.all.judgmentCounts.unreviewed,24);
 assert.equal(preview.generation.metrics.all.judgmentCounts.ambiguous,0);
 assert.equal(preview.generation.metrics.all.prompts,24);
 assert.equal(preview.generation.targetPresentCount+preview.generation.targetMissingCount,24);
 assert.equal(preview.generation.metrics.all.targetPresenceRate,preview.generation.targetPresentCount/24);
 assert.equal(preview.generation.metrics.all.recallAtK[12],preview.generation.metrics.all.targetPresenceRate);
 assert.ok(preview.cases.filter(item=>item.split==='test').length>=4);
 assert.ok(preview.cases.filter(item=>item.split==='dev').length>=3);
 const groups=new Map(); for(const item of preview.cases){if(groups.has(item.leakageGroup))assert.equal(item.split,groups.get(item.leakageGroup));groups.set(item.leakageGroup,item.split);}
 assert.ok(preview.cases.every(item=>item.annotations.length===0));
 assert.ok(preview.cases.every(item=>!('relevance'in item)&&!('goldOrder'in item)));
 assert.equal(preview.provenance.kind,'project-authored');
 assert.match(preview.provenance.attribution,/CC BY-ND 3.0 Taiwan/);
});
test('generation metrics retain a target-absent prompt instead of dropping it',()=>{
 const dict=parseTsv(readFileSync(new URL('../data/cmn.tsv',import.meta.url),'utf8'),'cmn');
 dict.applyFreq(parseFreq(readFileSync(new URL('../data/freq.tsv',import.meta.url),'utf8')));
 const preview=buildMandarinSeedPreview(dict,[['ni3','project context','one-group','不存在的目標']]);
 assert.equal(preview.cases.length,1);assert.equal(preview.cases[0].targetMatchStatus,'absent');
 assert.equal(preview.generation.targetMissingCount,1);assert.equal(preview.generation.metrics.all.recallAtK[12],0);
});
