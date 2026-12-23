import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { candidates, tlToTps } from '../src/engine.js';
import { tpsToKeys, indApprox, indApproxKeys } from '../src/tps.js';
import { parseTsv, parseFreq } from '../src/dictdata.js';

const load = (lang, file = lang) => parseTsv(readFileSync(new URL(`../data/${file}.tsv`, import.meta.url), 'utf8'), lang);
const dicts = { nan: load('nan'), hak: load('hak'), cmn: load('cmn'), ind: load('ind', 'ind/ami'), eng: load('eng') };
const freq = parseFreq(readFileSync(new URL('../data/freq.tsv', import.meta.url), 'utf8'));
for (const l of ['nan', 'hak', 'cmn']) dicts[l].applyFreq(freq);

const keys = (buf, lang) => tpsToKeys(buf, lang).map((v) => v.key);

test('臺語韻母整體轉換: eng=ㆤㆭ, ing=ㄧㄥ, ong=ㆲ, ung=ㄨㄥ', () => {
  assert.deepEqual(keys('ㄙㆤㆭ', 'nan'), ['seng']);
  assert.deepEqual(keys('ㄒㄧㄥ', 'nan'), ['sing']);
  assert.deepEqual(keys('ㆲ', 'nan'), ['ong']);
  assert.deepEqual(keys('ㄨㄥ', 'nan'), ['ung']);
  assert.deepEqual(keys('ㄧㄣ', 'nan'), ['in']);
  assert.deepEqual(keys('ㄨㄣ', 'nan'), ['un']);
  assert.equal(tlToTps('seng1'), 'ㄙㆤㆭ');
  assert.equal(tlToTps('sing1'), 'ㄙㄧㄥ');
  assert.equal(tlToTps('ong5'), 'ㆲˊ');
  assert.equal(tlToTps('hak8'), 'ㄏㄚㆻ˙'); // -k 顯示 ㆻ
  assert.deepEqual(keys('ㄏㄚㆶ', 'nan'), ['hak']); // ㆶ 輸入別名
});

test('客語專屬轉換: ㄪㄬㄭ, ee=ㆤ, oo=ㆦ, -g=ㆻ/ㆶ', () => {
  assert.deepEqual(keys('ㄪㆲ', 'hak'), ['vong']);
  assert.deepEqual(keys('ㄪㄚ', 'hak'), ['va']);
  assert.ok(candidates('ㄪㄚ', dicts, ['hak', 'nan', 'cmn', 'ind', 'eng'])
    .slice(0, 12).some((candidate) => ['挖', '蛙', '哇'].includes(candidate.text)),
  'Hakka ㄪ + ㄚ should surface dictionary-backed v- initial candidates');
  assert.deepEqual(keys('ㄉㄨㄥ', 'hak'), ['dung']);
  assert.ok(keys('ㄗ', 'hak').includes('zii')); // ii 可省略
  assert.deepEqual(keys('ㄗㄭ', 'hak'), ['zii']);
  assert.deepEqual(keys('ㆤ', 'hak'), ['ee']);
  assert.deepEqual(keys('ㆦ', 'hak'), ['oo']);
  assert.deepEqual(keys('ㄏㄛㆻ', 'hak'), ['hog']);
  assert.deepEqual(keys('ㄏㄛㆶ', 'hak'), ['hog']);
  assert.deepEqual(keys('ㄬㄧ', 'hak'), ['ngi']);
});

test('大千候選: 漢字查得到, 聲調加權', () => {
  const top = (buf, order) => candidates(buf, dicts, order).slice(0, 5).map((c) => c.text);
  assert.ok(top('ㄉㄞˊ', ['nan', 'hak', 'cmn', 'ind', 'eng']).includes('台'));
  assert.ok(top('ㆠㄨㄣˊ', ['nan', 'hak', 'cmn', 'ind', 'eng']).includes('文'));
  assert.ok(top('ㄉㄨㄥ', ['hak', 'nan', 'cmn', 'ind', 'eng']).includes('東'));
  assert.ok(top('ㄪㆲ', ['hak', 'nan', 'cmn', 'ind', 'eng']).includes('黃'));
  assert.equal(candidates('ㄋㄧˇ', dicts)[0].text, '你');
  // 台 (cmn ㄊㄞˊ) must be reachable near the top, not buried by tone weight
  assert.ok(candidates('ㄊㄞˊ', dicts, ['nan', 'hak', 'cmn', 'ind', 'eng']).slice(0, 20).some((c) => c.text === '台'));
});

test('族語注音輔助近似對應 (定案: 只用注音+擴充注音)', () => {
  assert.equal(indApprox('q'), 'ㆶ');
  assert.equal(indApprox("a'"), 'ㄚㆷ');
  assert.equal(indApprox('^'), 'ㆻ');
  assert.equal(indApprox('ʉ'), 'ㆨ');
  assert.equal(indApprox('ɨ'), 'ㄭ');
  assert.equal(indApprox('ṟ'), 'ㆵ');
  assert.equal(indApprox('dha'), 'ㆡㄚ');
  assert.equal(indApprox('a:'), 'ㄚㄚ'); // 長音雙寫
  assert.ok(indApproxKeys('ㆶㄚ').includes('qa'));
  assert.ok(indApproxKeys('ㄚㆷ').includes('a'));
  assert.ok(indApproxKeys('ㆨ').includes('u'));
  assert.ok(indApproxKeys('ㄚㄚ').includes('a'));
});
