// 方音符號 (TPS) <-> 羅馬字 key converters, per language.
// Spec: docs/roman-tps-hanzi-correspondence.md
// 大千 buffer -> candidate Latin keys (with typed tones kept for weighting).

export const TONE_SYMBOLS = 'ˊˇˋ˙˪˫˥˖ˆ';

// ---------- 臺語 ----------
const NAN_INITIAL = {
  'ㄅ': ['p'], 'ㄆ': ['ph'], 'ㆠ': ['b'], 'ㄇ': ['m'], 'ㄉ': ['t'], 'ㄊ': ['th'],
  'ㄋ': ['n'], 'ㄌ': ['l'], 'ㄍ': ['k'], 'ㄎ': ['kh'], 'ㆣ': ['g'], 'ㄫ': ['ng'], 'ㄏ': ['h'],
  'ㄗ': ['ts'], 'ㄘ': ['tsh'], 'ㄙ': ['s'], 'ㆡ': ['j'], 'ㆢ': ['j'],
  'ㄐ': ['ts'], 'ㄑ': ['tsh'], 'ㄒ': ['s'], // 輸入別名
};
// Longest first. eng=ㆤㆭ (distinct from ing=ㄧㄥ), ong=ㆲ, ung=ㄨㄥ.
const NAN_FINAL = [
  ['ㄧㆫ', 'iunn'], ['ㆤㆭ', 'eng'], ['ㄧㄚㄥ', 'iang'], ['ㄧㄛㄥ', 'iong'], ['ㄧㄨㄥ', 'iung'], ['ㄨㄚㄥ', 'uang'], ['ㄧㄠ', 'iau'], ['ㄨㄞ', 'uai'],
  ['ㄧㄚ', 'ia'], ['ㄧㄛ', 'io'], ['ㄧㄨ', 'iu'], ['ㄨㄚ', 'ua'], ['ㄨㆤ', 'ue'],
  ['ㄨㄝ', 'ue'], ['ㄨㄧ', 'ui'], ['ㄧㆬ', 'im'], ['ㄧㄣ', 'in'], ['ㄨㄣ', 'un'],
  ['ㄧㄥ', 'ing'], ['ㄨㄥ', 'ung'],
  ['ㆮ', 'ainn'], ['ㆯ', 'aunn'], ['ㆩ', 'ann'], ['ㆥ', 'enn'], ['ㆧ', 'onn'],
  ['ㆪ', 'inn'], ['ㆫ', 'unn'], ['ㆰ', 'am'], ['ㆱ', 'om'], ['ㆲ', 'ong'],
  ['ㄤ', 'ang'], ['ㄢ', 'an'], ['ㄞ', 'ai'], ['ㄠ', 'au'], ['ㆦ', 'oo'],
  ['ㆨ', 'ir'], ['ㆤ', 'e'], ['ㄝ', 'e'], ['ㄛ', 'o'], ['ㄜ', 'o'],
  ['ㄚ', 'a'], ['ㄧ', 'i'], ['ㄨ', 'u'], ['ㆭ', 'ng'], ['ㆬ', 'm'],
];
const NAN_CODA = { 'ㆴ': 'p', 'ㆵ': 't', 'ㆻ': 'k', 'ㆶ': 'k', 'ㆷ': 'h' }; // ㆶ 輸入別名, 顯示 ㆻ
const NAN_SYLLABIC = { 'ㆬ': 'm', 'ㆭ': 'ng' };
const NAN_TONE = { 'ˋ': 2, '˪': 3, 'ˊ': 5, '˫': 7, '˙': 8 };

// ---------- 客語 ----------
const HAK_INITIAL = {
  'ㄅ': ['b'], 'ㄆ': ['p'], 'ㄇ': ['m'], 'ㄈ': ['f'], 'ㄪ': ['v'], 'ㆠ': ['bb'],
  'ㄉ': ['d'], 'ㄊ': ['t'], 'ㄋ': ['n'], 'ㄌ': ['l'], 'ㄍ': ['g'], 'ㄎ': ['k'],
  'ㄫ': ['ng'], 'ㄬ': ['ng'], 'ㄏ': ['h'],
  'ㄐ': ['j', 'zh'], 'ㄑ': ['q', 'ch'], 'ㄒ': ['x', 'sh'],
  'ㄗ': ['z'], 'ㄘ': ['c'], 'ㄙ': ['s'],
  'ㄓ': ['zh'], 'ㄔ': ['ch'], 'ㄕ': ['sh'], 'ㄖ': ['rh', 'r'],
};
const HAK_FINAL = [
  ['ㄧㄚㄥ', 'iang'], ['ㄧㄛㄥ', 'iong'], ['ㄧㄨㄥ', 'iung'], ['ㄨㄚㄥ', 'uang'], ['ㄧㄠ', 'iau'], ['ㄨㄞ', 'uai'],
  ['ㄧㄚ', 'ia'], ['ㄧㄛ', 'io'], ['ㄧㄝ', 'ie'], ['ㄧㄨ', 'iu'], ['ㄨㄚ', 'ua'],
  ['ㄨㄧ', 'ui'], ['ㄛㄧ', 'oi'], ['ㄝㄨ', 'eu'], ['ㆲ', 'ong'],
  ['ㄞ', 'ai'], ['ㄠ', 'au'], ['ㆤ', 'ee'], ['ㆦ', 'oo'], ['ㄭ', 'ii'],
  ['ㄧ', 'i'], ['ㄝ', 'e'], ['ㄚ', 'a'], ['ㄛ', 'o'], ['ㄨ', 'u'], ['ㄜ', 'er'],
];
// 韻尾: ㄣ/ㄥ 只補 n/ng (ㄧㄣ=in, ㄨㄣ=un, ㄧㄥ=ing, ㄨㄥ=ung, ㄚㄥ=ang)
const HAK_CODA = { 'ㄇ': 'm', 'ㆬ': 'm', 'ㄣ': 'n', 'ㄥ': 'ng', 'ㆴ': 'b', 'ㆵ': 'd', 'ㆻ': 'g', 'ㆶ': 'g' };
const HAK_SYLLABIC = { 'ㄇ': 'm', 'ㄋ': 'n', 'ㄫ': 'ng' };
// 聲調符號 -> 可能調值 (六腔; ˖/˫, ˆ/˪ 對應, ˥=53 高降別名)
const HAK_TONE_VALUES = {
  'ˊ': ['24', '55'], 'ˇ': ['31', '24', '53'], 'ˋ': ['11', '55'],
  '˖': ['55', '33', '24'], '˫': ['55', '33', '24'],
  'ˆ': ['11', '53'], '˪': ['11', '53'], '˥': ['53'],
  '˙': ['2', '5', '21', '54', '24', '43'],
};

const TABLES = {
  nan: { initial: NAN_INITIAL, final: NAN_FINAL, coda: NAN_CODA, syllabic: NAN_SYLLABIC },
  hak: { initial: HAK_INITIAL, final: HAK_FINAL, coda: HAK_CODA, syllabic: HAK_SYLLABIC },
};

// Parse a TPS buffer into syllable key variants.
// Returns [{ key, tones }] where tones are the typed tone symbols in order.
export function tpsToKeys(buffer, lang) {
  const table = TABLES[lang];
  if (!table) return [];
  const chars = [...buffer];
  const results = [];
  const seen = new Set();
  function walk(i, key, tones) {
    if (results.length >= 64) return;
    if (i >= chars.length) {
      if (key && !seen.has(key + '|' + tones.join(''))) {
        seen.add(key + '|' + tones.join(''));
        results.push({ key, tones });
      }
      return;
    }
    const c = chars[i];
    if (TONE_SYMBOLS.includes(c)) { walk(i + 1, key, [...tones, c]); return; }
    // syllabic nasal as whole syllable
    if (table.syllabic[c]) walk(i + 1, key + table.syllabic[c], tones);
    // initial (optional) + final + optional coda
    const initials = table.initial[c] ? table.initial[c].map((v) => [v, i + 1]) : [['', i]];
    for (const [ini, j] of initials) {
      for (const [sym, latin] of table.final) {
        if (chars.slice(j, j + sym.length).join('') !== sym) continue;
        const k = j + sym.length;
        walk(k, key + ini + latin, tones);
        const coda = table.coda[chars[k]];
        if (coda) walk(k + 1, key + ini + latin + coda, tones);
      }
      // 客語 ii 可省略: ㄗ alone -> zii
      if (lang === 'hak' && ini && ['z', 'c', 's', 'zh', 'ch', 'sh'].includes(ini)
        && (j >= chars.length || TONE_SYMBOLS.includes(chars[j]))) {
        walk(j, key + ini + 'ii', tones);
      }
    }
  }
  walk(0, '', []);
  return results;
}

// ---------- 聲調加權 ----------
const NAN_MARK_TONE = { '\u0301': 2, '\u0300': 3, '\u0302': 5, '\u0304': 7, '\u030D': 8 };
export function toneScore(entry, lang, tones) {
  if (!tones.length) return 0;
  if (lang === 'nan') {
    const want = tones.map((t) => NAN_TONE[t]).filter(Boolean);
    const got = [...entry.reading.normalize('NFD')]
      .map((c) => NAN_MARK_TONE[c]).filter(Boolean);
    return want.filter((t, i) => got[i] === t).length * 2 - want.length;
  }
  if (lang === 'hak') {
    const got = entry.reading.match(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g)?.map((s) =>
      s.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, (d) => '0123456789'['⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(d)])) || [];
    let matches = 0;
    tones.forEach((t, i) => {
      const vals = HAK_TONE_VALUES[t] || [];
      if (got[i] && vals.includes(got[i])) matches++;
    });
    return matches * 2 - tones.length;
  }
  if (lang === 'cmn') {
    const got = [...entry.reading].filter((c) => 'ˊˇˋ˙'.includes(c));
    return tones.filter((t, i) => got[i] === t).length * 2 - tones.length;
  }
  return 0;
}

// ---------- 族語注音輔助 (近似發音提示, 不宣稱精確) ----------
// 羅馬字 -> 近似方音顯示
const IND_APPROX = [
  ['dh', 'ㆡ'], ['dj', 'ㆢ'], ['dr', 'ㄖ'], ['hl', 'ㆷㄌ'], ['lh', 'ㄌㆷ'],
  ['lj', 'ㄌㆢ'], ['lr', 'ㄌㄖ'], ['tj', 'ㄐ'], ['tr', 'ㄓ'],
  ["'", '·'], ['ʼ', '·'], ['^', 'ˇ'], ['ʉ', 'ㆨ'], ['ɨ', 'ㄭ'],
  ['ṟ', 'ㄖㄦ'], ['q', 'ㄍㄦ'], [':', 'ˊ'], ['é', 'ㄝ'], ['ē', 'ㄝ'],
];
export function indApprox(word) {
  let s = word.toLowerCase();
  for (const [from, to] of IND_APPROX) s = s.split(from).join(to);
  return s;
}
// 近似方音 buffer -> 折疊羅馬字 key 變體 (查 ind 詞庫; key 本身已折疊)
const IND_BACK = [
  ['ㆷㄌ', ['hl']], ['ㄌㆷ', ['lh']], ['ㄌㆢ', ['lj']], ['ㄌㄖ', ['lr']],
  ['ㄖㄦ', ['r']], ['ㄍㄦ', ['q']],
  ['·', ['']], ['ˇ', ['']], ['ㆨ', ['u']], ['ㄭ', ['i']],
  ['ㆡ', ['dh', 'dj']], ['ㆢ', ['dj', 'dh']], ['ㄖ', ['dr', 'r']],
  ['ㄐ', ['tj']], ['ㄓ', ['tr']],
];
const BPMF_FOLD = {
  'ㄅ': 'b', 'ㄆ': 'p', 'ㄇ': 'm', 'ㄈ': 'f', 'ㄉ': 'd', 'ㄊ': 't', 'ㄋ': 'n', 'ㄌ': 'l',
  'ㄍ': 'k', 'ㄎ': 'k', 'ㄏ': 'h', 'ㄑ': 'c', 'ㄒ': 's', 'ㄔ': 'c', 'ㄕ': 's',
  'ㄗ': 'z', 'ㄘ': 'c', 'ㄙ': 's', 'ㄚ': 'a', 'ㄛ': 'o', 'ㄜ': 'e', 'ㄝ': 'e',
  'ㄞ': 'ai', 'ㄟ': 'ei', 'ㄠ': 'au', 'ㄡ': 'ou', 'ㄢ': 'an', 'ㄣ': 'n', 'ㄤ': 'ang',
  'ㄥ': 'ng', 'ㄦ': 'r', 'ㄧ': 'i', 'ㄨ': 'u', 'ㄩ': 'u', 'ㄫ': 'ng', 'ˊ': '',
};
export function indApproxKeys(buffer) {
  let variants = [''];
  let i = 0;
  const chars = [...buffer];
  while (i < chars.length) {
    const pair = chars.slice(i, i + 2).join('');
    const hit = IND_BACK.find(([from]) => from === pair) ||
      IND_BACK.find(([from]) => from === chars[i]);
    if (hit) {
      variants = variants.flatMap((v) => hit[1].map((x) => v + x)).slice(0, 32);
      i += hit[0].length;
    } else if (BPMF_FOLD[chars[i]] !== undefined) {
      variants = variants.map((v) => v + BPMF_FOLD[chars[i]]);
      i++;
    } else if (/[a-z]/i.test(chars[i])) {
      variants = variants.map((v) => v + chars[i].toLowerCase());
      i++;
    } else i++;
  }
  return [...new Set(variants)].filter(Boolean);
}
