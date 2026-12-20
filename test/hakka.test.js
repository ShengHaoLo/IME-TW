import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { candidates } from '../src/engine.js';
import { parseTsv, parseFreq } from '../src/dictdata.js';
import {
  HAK_DIALECTS, normalizeHakDialect, hakSymbolCategory,
  hakReadingCategories, hakToneDigits,
} from '../src/hakka.js';

const loadHak = (id) => {
  const file = HAK_DIALECTS.find((d) => d.id === id).file;
  return parseTsv(readFileSync(new URL(`../data/${file}.tsv`, import.meta.url), 'utf8'), 'hak');
};
const freq = parseFreq(readFileSync(new URL('../data/freq.tsv', import.meta.url), 'utf8'));
const dictsFor = (id) => {
  const hak = loadHak(id);
  hak.applyFreq(freq);
  return { hak };
};

test('six dialects registered, each with its own dictionary', () => {
  assert.deepEqual(HAK_DIALECTS.map((d) => d.id),
    ['sixian', 'nan-sixian', 'hailu', 'dapu', 'raoping', 'zhaoan']);
  assert.deepEqual(HAK_DIALECTS.map((d) => d.name),
    ['四縣腔', '南四縣腔', '海陸腔', '大埔腔', '饒平腔', '詔安腔']);
  for (const d of HAK_DIALECTS) assert.ok(loadHak(d.id).size > 17000, d.id);
  assert.equal(normalizeHakDialect('hailu'), 'hailu');
  assert.equal(normalizeHakDialect('nope'), 'sixian');
  assert.equal(normalizeHakDialect(null), 'sixian');
});

test('˥ is a 53-value alias resolved per dialect, not a shared category', () => {
  assert.equal(hakSymbolCategory('˥', 'hailu'), 'yinping'); // 海陸陰平 53
  assert.equal(hakSymbolCategory('˥', 'dapu'), 'qu'); // 大埔去聲 53
  assert.equal(hakSymbolCategory('˥', 'raoping'), 'shang'); // 饒平上聲 53
  assert.equal(hakSymbolCategory('˥', 'zhaoan'), 'yangping'); // 詔安陽平 53
  assert.equal(hakSymbolCategory('˥', 'sixian'), null); // 四縣無 53
  assert.equal(hakSymbolCategory('˥', 'nan-sixian'), null);
});

test('tone marks are read in the selected dialect, checked syllables split', () => {
  // 四縣 ˋ: 上聲 on舒聲, 陰入 after a checked coda
  assert.equal(hakSymbolCategory('ˋ', 'sixian', false), 'shang');
  assert.equal(hakSymbolCategory('ˋ', 'sixian', true), 'yinru');
  // 海陸 ˋ: 陰平 / 陽入
  assert.equal(hakSymbolCategory('ˋ', 'hailu', false), 'yinping');
  assert.equal(hakSymbolCategory('ˋ', 'hailu', true), 'yangru');
  assert.equal(hakSymbolCategory('ˊ', 'sixian'), 'yinping');
  assert.equal(hakSymbolCategory('ˊ', 'hailu'), 'shang');
  assert.equal(hakSymbolCategory('˫', 'hailu'), 'yangqu'); // ˫ = ˖
  assert.equal(hakSymbolCategory('˪', 'dapu'), 'shang'); // ˪ = ˆ (舒聲)
  assert.equal(hakSymbolCategory('˪', 'dapu', true), 'yinru');
  assert.deepEqual(hakReadingCategories('hag² ga²⁴', 'sixian'), ['yinru', 'yinping']);
  assert.deepEqual(hakReadingCategories('hag⁵ ga⁵³', 'hailu'), ['yinru', 'yinping']);
});

test('candidates show the dialect and filter tones precisely per dialect', () => {
  // 海陸 東 dung⁵³ (陰平): typed ˥ (53) puts it first among hak hits
  const hailu = candidates('ㄉㄨㄥ˥', dictsFor('hailu'), ['hak'], 40, () => 0, { hakDialect: 'hailu' });
  // Exact 53/陰平 group (中/東/冬 dung⁵³) before other tones (董 dung²⁴)
  assert.ok(hailu.findIndex((c) => c.text === '東') < hailu.findIndex((c) => c.text === '董'));
  assert.equal(hailu[0].dialect, '海陸腔');
  // 四縣 東 dung²⁴ (陰平 ˊ) likewise before 董 dung³¹
  const sixian = candidates('ㄉㄨㄥˊ', dictsFor('sixian'), ['hak'], 40, () => 0, { hakDialect: 'sixian' });
  assert.ok(sixian.findIndex((c) => c.text === '東') < sixian.findIndex((c) => c.text === '董'));
  assert.equal(sixian[0].dialect, '四縣腔');
  // Wrong tone demotes but never removes: ˋ (上聲) puts 董組 first, 東 still offered
  const wrong = candidates('ㄉㄨㄥˋ', dictsFor('sixian'), ['hak'], 40, () => 0, { hakDialect: 'sixian' });
  assert.equal(wrong[0].text, '董');
  assert.ok(wrong.some((c) => c.text === '東'));
});

test('dialect spellings come from the selected dialect dictionary', () => {
  const find = (buf, id, text) => candidates(buf, dictsFor(id), ['hak'], 40, () => 0, { hakDialect: id })
    .find((c) => c.text === text);
  assert.equal(find('sui', 'sixian', '水').dialect, '四縣腔');
  assert.equal(find('shui', 'hailu', '水').dialect, '海陸腔');
  assert.equal(find('fi', 'raoping', '水').dialect, '饒平腔');
  assert.equal(find('bbong', 'zhaoan', '黃').dialect, '詔安腔');
  // 四縣 spelling of 水 is sui; shui only reaches it as a typo correction
  assert.equal(find('shui', 'sixian', '水').typo, true);
});

test('Latin tone-category digits rank exact categories first', () => {
  assert.deepEqual(hakToneDigits('hag6-ga1'), { key: 'hagga', cats: ['yinru', 'yinping'] });
  assert.equal(hakToneDigits('hagga'), null);
  const dicts = dictsFor('sixian');
  const exact = candidates('hag6-ga1', dicts, ['hak'], 40, () => 0, { hakDialect: 'sixian' });
  assert.equal(exact[0].text, '客家');
  assert.equal(exact[0].dialect, '四縣腔');
  // ga1 (陰平 ga²⁴) vs ga4 (去聲 ga⁵⁵): exact category group leads each time
  const ga1 = candidates('ga1', dicts, ['hak'], 40, () => 0, { hakDialect: 'sixian' });
  assert.ok(ga1[0].label.includes('²⁴'));
  const ga4 = candidates('ga4', dicts, ['hak'], 40, () => 0, { hakDialect: 'sixian' });
  assert.ok(ga4[0].label.includes('⁵⁵'));
});
