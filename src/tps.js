// 方音符號 (TPS) <-> 羅馬字 key converters, per language.
// Spec: docs/roman-tps-hanzi-correspondence.md
// 大千 buffer -> candidate Latin keys (with typed tones kept for weighting).

import { hakToneScore } from './hakka.js';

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
  // 鼻化韻 (詔安 ann/tiunn/painn...): same symbols as 臺語鼻化
  ['ㄧㆫ', 'iunn'], ['ㆮ', 'ainn'], ['ㆯ', 'aunn'], ['ㆩ', 'ann'], ['ㆥ', 'enn'],
  ['ㆧ', 'onn'], ['ㆪ', 'inn'], ['ㆫ', 'unn'], ['ㄣ', 'n'], ['ㄇ', 'm'], // hm/hn 成音節鼻音 (詔安/大埔)
  ['ㄧㄚ', 'ia'], ['ㄧㄛ', 'io'], ['ㄧㄝ', 'ie'], ['ㄧㄨ', 'iu'], ['ㄨㄚ', 'ua'],
  ['ㄨㄧ', 'ui'], ['ㄛㄧ', 'oi'], ['ㄝㄨ', 'eu'], ['ㆲ', 'ong'],
  ['ㄞ', 'ai'], ['ㄠ', 'au'], ['ㆤ', 'ee'], ['ㆦ', 'oo'], ['ㄭ', 'ii'],
  ['ㄧ', 'i'], ['ㄝ', 'e'], ['ㄚ', 'a'], ['ㄛ', 'o'], ['ㄨ', 'u'], ['ㄜ', 'er'],
];
// 韻尾: ㄣ/ㄥ 只補 n/ng (ㄧㄣ=in, ㄨㄣ=un, ㄧㄥ=ing, ㄨㄥ=ung, ㄚㄥ=ang)
const HAK_CODA = { 'ㄇ': 'm', 'ㆬ': 'm', 'ㄣ': 'n', 'ㄥ': 'ng', 'ㆴ': 'b', 'ㆵ': 'd', 'ㆻ': 'g', 'ㆶ': 'g' };
const HAK_SYLLABIC = { 'ㄇ': 'm', 'ㄋ': 'n', 'ㄫ': 'ng' };
// 客語聲調符號依所選腔調解讀 (src/hakka.js): ˖/˫, ˆ/˪ 對應,
// ˥ 只是 53 高降調值別名, 依腔轉成該腔調類, 不是共用調類。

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
export function toneScore(entry, lang, tones, hakDialectId = 'sixian', checkedFlags = [], toneInput = null) {
  // An implicit high-level event is meaningful only when the language adapter
  // can identify its corresponding category without guessing.
  if (toneInput?.category === 'high-level') {
    const reading = String(entry.reading || '');
    if (lang === 'cmn') {
      const syllables = reading.trim().split(/\\s+/u).filter(Boolean);
      // A single Han character is unambiguously one syllable. For a multi-word
      // reading require explicit syllable separators before scoring its final syllable.
      if (syllables.length !== 1 && [...String(entry.text || '')].length !== 1) return 0;
      const target = syllables.at(-1) || reading;
      return /[ˊˇˋ˙]/u.test(target) ? -2 : 2;
    }
    if (lang === 'nan') {
      const syllables = reading.split(/[-\\s]/u).filter(Boolean);
      if (syllables.length !== 1 && [...String(entry.text || '')].length !== 1) return 0;
      const target = (syllables.at(-1) || reading).normalize('NFD');
      // Unmarked open syllables are Tâi-lô tone 1. Checked finals are not
      // treated as high-level merely because their orthography is unmarked.
      if (/[ptkh]$/iu.test(target)) return 0;
      return /[\\u0300-\\u036f]/u.test(target) ? -2 : 2;
    }
    // Hakka high-level categories vary by dialect; wait for a verified
    // per-dialect contour table rather than applying a Mandarin-like default.
    return 0;
  }
  if (!tones.length) return 0;
  if (lang === 'nan') {
    const want = tones.map((t) => NAN_TONE[t]).filter(Boolean);
    const got = [...entry.reading.normalize('NFD')]
      .map((c) => NAN_MARK_TONE[c]).filter(Boolean);
    return want.filter((t, i) => got[i] === t).length * 2 - want.length;
  }
  if (lang === 'hak') return hakToneScore(entry, tones, hakDialectId, checkedFlags);
  if (lang === 'cmn') {
    const got = [...entry.reading].filter((c) => 'ˊˇˋ˙'.includes(c));
    return tones.filter((t, i) => got[i] === t).length * 2 - tones.length;
  }
  return 0;
}

// ---------- 族語注音輔助 (近似發音提示, 不宣稱精確) ----------
// 定案原則: 只用注音+擴充注音, 不穿插羅馬字。
// q=ㆶ (ㄎ連擊入聲作聲母), '=ㆷ (ㄏ連擊), ^=ㆻ (入聲ㄍ), ʉ=ㆨ (ㄩ連擊),
// ɨ=ㄭ, ṟ=ㆵ (ㄉ連擊入聲ㄉ), dh=ㆡ, dj=ㆢ, dr=ㄖ, hl=ㆷㄌ, lh=ㄌㆷ,
// lj=ㄌㆢ, lr=ㄌㄖ, tj=ㄐ, tr=ㄓ, 長音=元音連擊雙寫。
const IND_APPROX = [
  ['dh', 'ㆡ'], ['dj', 'ㆢ'], ['dr', 'ㄖ'], ['hl', 'ㆷㄌ'], ['lh', 'ㄌㆷ'],
  ['lj', 'ㄌㆢ'], ['lr', 'ㄌㄖ'], ['tj', 'ㄐ'], ['tr', 'ㄓ'],
  ["'", 'ㆷ'], ['ʼ', 'ㆷ'], ['^', 'ㆻ'], ['ʉ', 'ㆨ'], ['ɨ', 'ㄭ'],
  ['ṟ', 'ㆵ'], ['q', 'ㆶ'], ['é', 'ㄝ'], ['ē', 'ㄝ'],
];
const IND_VOWEL_SYM = { a: 'ㄚ', e: 'ㄝ', i: 'ㄧ', o: 'ㄛ', u: 'ㄨ' };
export function indApprox(word) {
  let s = word.toLowerCase();
  // 長音 a: -> 元音雙寫 ㄚㄚ
  s = s.replace(/([aeiou]):/g, (_, v) => IND_VOWEL_SYM[v] + IND_VOWEL_SYM[v]);
  for (const [from, to] of IND_APPROX) s = s.split(from).join(to);
  // 其餘字母也注音化, 顯示不穿插羅馬字
  const LETTER = { a:'ㄚ',b:'ㄅ',c:'ㄘ',d:'ㄉ',e:'ㄝ',f:'ㄈ',g:'ㄍ',h:'ㄏ',i:'ㄧ',j:'ㄐ',k:'ㄎ',l:'ㄌ',m:'ㄇ',n:'ㄋ',o:'ㄛ',p:'ㄆ',r:'ㄖ',s:'ㄙ',t:'ㄊ',u:'ㄨ',v:'ㄪ',w:'ㄨ',x:'ㄒ',y:'ㄧ',z:'ㄗ' };
  return [...s].map((c) => LETTER[c] || c).join('');
}
// 近似注音 buffer -> 折疊羅馬字 key 變體 (查 ind 詞庫; key 本身已折疊)
const IND_BACK = [
  ['ㆷㄌ', ['hl']], ['ㄌㆷ', ['lh']], ['ㄌㆢ', ['lj']], ['ㄌㄖ', ['lr']],
  ['ㆶ', ['q']], ['ㆷ', ['']], ['ㆻ', ['']], ['ㆨ', ['u']], ['ㄭ', ['i']],
  ['ㆵ', ['r']],
  ['ㆡ', ['dh', 'dj']], ['ㆢ', ['dj', 'dh']],
];
const BPMF_FOLD = {
  'ㄅ': 'b', 'ㄆ': 'p', 'ㄇ': 'm', 'ㄈ': 'f', 'ㄉ': 'd', 'ㄊ': 't', 'ㄋ': 'n', 'ㄌ': 'l',
  'ㄍ': 'k', 'ㄎ': 'k', 'ㄏ': 'h', 'ㄑ': 'c', 'ㄒ': 's', 'ㄔ': 'c', 'ㄕ': 's',
  'ㄗ': 'z', 'ㄘ': 'c', 'ㄙ': 's', 'ㄚ': 'a', 'ㄛ': 'o', 'ㄜ': 'e', 'ㄝ': 'e',
  'ㄞ': 'ai', 'ㄟ': 'ei', 'ㄠ': 'au', 'ㄡ': 'ou', 'ㄢ': 'an', 'ㄣ': 'n', 'ㄤ': 'ang',
  'ㄥ': 'ng', 'ㄦ': 'r', 'ㄧ': 'i', 'ㄨ': 'u', 'ㄩ': 'u', 'ㄫ': 'ng',
};
const FOLD_VARIANTS = {
  'ㄨ': ['u', 'w'], 'ㄧ': ['i', 'y'], 'ㄪ': ['v'], 'ㄍ': ['g', 'k'],
  'ㄐ': ['j', 'tj'], 'ㄒ': ['x', 's'], 'ㄓ': ['tr', 'zh'], 'ㄖ': ['dr', 'r'],
  'ㄗ': ['z'], 'ㄘ': ['c'], 'ㄅ': ['b'], 'ㄉ': ['d'],
};
export function indApproxKeys(buffer) {
  const chars = [...buffer];
  const out = new Set();
  function walk(i, key) {
    if (out.size >= 16384) return;
    if (i >= chars.length) { if (key) out.add(key); return; }
    // 長音雙寫: 同元音符號連續兩個 -> 單元音或雙寫變體
    if (chars[i] === chars[i + 1] && 'ㄚㄝㄧㄛㄨ'.includes(chars[i])) {
      const v = BPMF_FOLD[chars[i]];
      walk(i + 2, key + v);
      walk(i + 2, key + v + v);
    }
    const pair = chars.slice(i, i + 2).join('');
    const pairHit = IND_BACK.find(([from]) => from === pair);
    if (pairHit) for (const x of pairHit[1]) walk(i + 2, key + x);
    const hit = IND_BACK.find(([from]) => from === chars[i]);
    if (hit) for (const x of hit[1]) walk(i + 1, key + x);
    else if (chars[i] === 'ㄋ' && chars[i + 1] === 'ㄍ') { walk(i + 2, key + 'ng'); walk(i + 1, key + 'n'); }
    else if (FOLD_VARIANTS[chars[i]]) for (const v of FOLD_VARIANTS[chars[i]]) walk(i + 1, key + v);
    else if (BPMF_FOLD[chars[i]] !== undefined) walk(i + 1, key + BPMF_FOLD[chars[i]]);
    else if (/[a-z]/i.test(chars[i])) walk(i + 1, key + chars[i].toLowerCase());
    else walk(i + 1, key);
  }
  walk(0, '');
  return [...out];
}
