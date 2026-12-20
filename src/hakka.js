// Hakka dialect (客語腔調) tone handling. No DOM access, testable in Node.
//
// Six dialects, each with its own dictionary file (四縣 = data/hak.tsv,
// the rest data/hak/<id>.tsv) and its own tone system. Tone categories
// and marks follow the MOE 臺灣客語拼音方案 聲調符號表; values are the
// 調值 printed in the MOE dictionary readings (e.g. 四縣 客家 hag² ga²⁴).
//
// Typed tone symbols are interpreted in the SELECTED dialect:
//   ˊ ˇ ˋ ˖/˫ ˆ/˪ are that dialect's tone marks (category by mark);
//   ˥ is only a "53 high-falling value" alias: it resolves to whichever
//   category carries value 53 in the selected dialect (海陸陰平,
//   大埔去聲, 饒平上聲, 詔安陽平) and matches nothing in 四縣/南四縣,
//   which have no 53. It is never a shared cross-dialect category.
// Latin input may carry a tone-category digit after each syllable:
//   1 陰平 2 陽平 3 上聲 4 陰去 5 陽去 6 陰入 7 陽入 8 超陰平 (大埔)
// e.g. hag6-ga1 in 四縣. Merged-去聲 dialects accept both 4 and 5.

export const HAK_DIALECTS = [
  { id: 'sixian', name: '四縣腔', file: 'hak', tones: {
    yinping: { mark: 'ˊ', values: ['24'] }, yangping: { mark: 'ˇ', values: ['11'] },
    shang: { mark: 'ˋ', values: ['31'] }, qu: { mark: '', values: ['55'] },
    yinru: { mark: 'ˋ', values: ['2'] }, yangru: { mark: '', values: ['5'] } } },
  { id: 'nan-sixian', name: '南四縣腔', file: 'hak/nan-sixian', tones: {
    // 美濃陰平 33; dictionary also prints a few 53/1 variants.
    yinping: { mark: 'ˊ', values: ['24', '33'] }, yangping: { mark: 'ˇ', values: ['11'] },
    shang: { mark: 'ˋ', values: ['31'] }, qu: { mark: '', values: ['55'] },
    yinru: { mark: 'ˋ', values: ['2'] }, yangru: { mark: '', values: ['5'] } } },
  { id: 'hailu', name: '海陸腔', file: 'hak/hailu', tones: {
    yinping: { mark: 'ˋ', values: ['53'] }, yangping: { mark: '', values: ['55'] },
    shang: { mark: 'ˊ', values: ['24'] }, yinqu: { mark: 'ˇ', values: ['11'] },
    yangqu: { mark: '˖', values: ['33'] },
    yinru: { mark: '', values: ['5'] }, yangru: { mark: 'ˋ', values: ['2'] } } },
  { id: 'dapu', name: '大埔腔', file: 'hak/dapu', tones: {
    chaoyinping: { mark: 'ˊ', values: ['35'] }, yinping: { mark: '˖', values: ['33'] },
    yangping: { mark: 'ˇ', values: ['113'] }, shang: { mark: 'ˆ', values: ['31'] },
    qu: { mark: 'ˋ', values: ['53'] },
    yinru: { mark: 'ˆ', values: ['21'] }, yangru: { mark: 'ˋ', values: ['54'] } } },
  { id: 'raoping', name: '饒平腔', file: 'hak/raoping', tones: {
    // 新竹饒平; 陰去歸上聲.
    yinping: { mark: 'ˇ', values: ['11'] }, yangping: { mark: '', values: ['55'] },
    shang: { mark: 'ˋ', values: ['53'] }, yangqu: { mark: 'ˊ', values: ['24'] },
    yinru: { mark: 'ˋ', values: ['2'] }, yangru: { mark: '', values: ['5'] } } },
  { id: 'zhaoan', name: '詔安腔', file: 'hak/zhaoan', tones: {
    // 陰去歸上聲.
    yinping: { mark: 'ˇ', values: ['11'] }, yangping: { mark: 'ˋ', values: ['53'] },
    shang: { mark: 'ˆ', values: ['31'] }, yangqu: { mark: '', values: ['55'] },
    yinru: { mark: 'ˊ', values: ['24'] }, yangru: { mark: 'ˋ', values: ['43'] } } },
];

export const hakDialect = (id) => HAK_DIALECTS.find((d) => d.id === id) || HAK_DIALECTS[0];
export const normalizeHakDialect = (id) => hakDialect(id).id;

const CATEGORY_DIGIT = { 1: 'yinping', 2: 'yangping', 3: 'shang', 4: 'yinqu', 5: 'yangqu', 6: 'yinru', 7: 'yangru', 8: 'chaoyinping' };

// Resolve a category name in a dialect, folding 陰去/陽去 into merged 去聲.
function resolveCategory(dialect, category) {
  if (!category) return null;
  if (dialect.tones[category]) return category;
  if ((category === 'yinqu' || category === 'yangqu') && dialect.tones.qu) return 'qu';
  return null;
}

// Typed tone symbol -> tone category in this dialect, or null when the
// symbol names no category here (˥ in 四縣, ˖ in 四縣, ...). Checked
// syllables share marks with舒聲 in several dialects (四縣 ˋ = 上聲 or
// 陰入); `checked` picks the 入聲 category when the syllable ends -b/-d/-g.
export function hakSymbolCategory(symbol, dialectId, checked = false) {
  const dialect = hakDialect(dialectId);
  const sym = { '˫': '˖', '˪': 'ˆ', '+': '˖', '^': 'ˆ' }[symbol] || symbol;
  if (sym === '˥') {
    // 53-value alias: whichever category carries 53 in this dialect.
    return Object.keys(dialect.tones).find((c) => dialect.tones[c].values.includes('53')) || null;
  }
  const hits = Object.keys(dialect.tones).filter((c) => dialect.tones[c].mark === sym && sym !== '');
  if (!hits.length) return null;
  if (hits.length === 1) return hits[0];
  const ru = hits.find((c) => c === 'yinru' || c === 'yangru');
  const shu = hits.find((c) => c !== 'yinru' && c !== 'yangru');
  return checked ? (ru || shu) : (shu || ru);
}

// Dictionary reading -> per-syllable tone categories in this dialect.
// Readings carry superscript 調值 (hag² ga²⁴); unknown values (sandhi
// spellings like 1155) yield null for that syllable, never a mismatch.
export function hakReadingCategories(reading, dialectId) {
  const dialect = hakDialect(dialectId);
  const byValue = {};
  for (const [cat, t] of Object.entries(dialect.tones)) {
    for (const v of t.values) byValue[v] = cat;
  }
  const sup = '⁰¹²³⁴⁵⁶⁷⁸⁹';
  return (reading.match(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g) || [])
    .map((s) => byValue[[...s].map((d) => sup.indexOf(d)).join('')] || null);
}

// Score an entry against typed tone symbols (大千 buffer), in the
// selected dialect. Exact category per syllable: +2, mismatch: -1,
// unresolvable symbol/value: 0 for that syllable. `checkedFlags[i]`
// says whether typed syllable i ended in a checked coda.
export function hakToneScore(entry, tones, dialectId, checkedFlags = []) {
  if (!tones.length) return 0;
  const got = hakReadingCategories(entry.reading, dialectId);
  let score = 0;
  tones.forEach((t, i) => {
    const want = hakSymbolCategory(t, dialectId, checkedFlags[i]);
    if (!want || !got[i]) return;
    score += got[i] === want ? 2 : -1;
  });
  return score;
}

// Parse Latin tone-category-digit input: hag6-ga1 / hag6ga1 -> categories
// [yinru, yinping] plus the toneless key. Returns null when the buffer
// is not fully syllable+digit shaped (plain toneless typing).
export function hakToneDigits(buffer) {
  const s = buffer.toLowerCase().replace(/[-'\s]/g, '');
  if (!/^(?:[a-z]+[1-8])+$/.test(s)) return null;
  const cats = [];
  let key = '';
  for (const m of s.matchAll(/([a-z]+)([1-8])/g)) {
    key += m[1];
    cats.push(CATEGORY_DIGIT[m[2]]);
  }
  return { key, cats };
}

// Score an entry against tone-category digits, in the selected dialect.
export function hakDigitScore(entry, cats, dialectId) {
  const dialect = hakDialect(dialectId);
  const got = hakReadingCategories(entry.reading, dialectId);
  let score = 0;
  cats.forEach((c, i) => {
    const want = resolveCategory(dialect, c);
    if (!want || !got[i]) return;
    score += got[i] === want ? 2 : -1;
  });
  return score;
}
