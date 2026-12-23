// Single merged keyboard: every key can carry the extended letters most similar to it.
// Variants are ordered by the user's language priority.

import { LANGS } from './engine.js';

export { LANGS };
export const LANG_NAME = { nan: '臺語', hak: '客語', cmn: '華語', ind: '族語', eng: '英語' };
export const LANG_BADGE = { nan: '臺', hak: '客', cmn: '華', ind: '原', eng: '英' };

// The Indigenous languages of Taiwan; each has a word list at data/ind/<code>.tsv.
export const IND_LANGS = [
  ['ami', '阿美語'], ['tay', '泰雅語'], ['bnn', '布農語'], ['pwn', '排灣語'], ['dru', '魯凱語'], ['pyu', '卑南語'],
  ['tsu', '鄒語'], ['xsy', '賽夏語'], ['tao', '雅美（達悟）語'], ['ssf', '邵語'], ['ckv', '噶瑪蘭語'], ['trk', '太魯閣語'],
  ['szy', '撒奇萊雅語'], ['xnb', '卡那卡那富語'], ['sxr', '拉阿魯哇語'], ['trv', '賽德克語'],
];

const ALL = 'nan hak cmn';
const EVERY = 'nan hak cmn ind eng';

// Tone marks as combining characters, with the languages that use them.
const MARKS = [
  ['\u0301', ALL], ['\u0300', ALL], ['\u0302', 'nan hak'],
  ['\u0304', 'nan cmn'], ['\u030D', 'nan'], ['\u030C', 'hak cmn'],
];
const MARKED_BASES = 'aeioumn';

// [variant, languages]. Extended letters first, then Bopomofo, so tone marks come last within a language.
const EXTRA = {
  a: [['ㆩ', 'nan'], ['ㆮ', 'nan'], ['ㆯ', 'nan'], ['ㆰ', 'nan'], ['ㆿ', 'nan'], ['ㄚ', 'nan cmn'], ['ㄞ', 'nan cmn'], ['ㄠ', 'nan cmn'], ['ㄢ', 'nan cmn'], ['ㄤ', 'nan cmn']],
  b: [['ㆠ', 'nan'], ['ㄅ', 'nan cmn']],
  c: [['ㄘ', 'nan cmn'], ['ㄔ', 'cmn']],
  d: [['ㄉ', 'nan cmn']],
  e: [['ㆤ', 'nan'], ['ㆥ', 'nan'], ['ㄜ', 'nan cmn'], ['ㄥ', 'nan cmn'], ['ㄝ', 'cmn'], ['ㄟ', 'cmn'], ['ㄦ', 'cmn']],
  f: [['ㄈ', 'cmn']],
  g: [['ㆣ', 'nan'], ['ㆸ', 'nan'], ['ㆻ', 'nan'], ['ㆼ', 'nan'], ['ㄍ', 'nan cmn']],
  h: [['ㆷ', 'nan'], ['ㄏ', 'nan cmn']],
  i: [['ㆪ', 'nan'], ['ㆨ', 'nan'], ['ㆳ', 'nan'], ['ㄧ', 'nan cmn'], ['ɨ', 'hak ind']],
  j: [['ㆡ', 'nan'], ['ㆢ', 'nan'], ['ㄐ', 'cmn']],
  k: [['ㆶ', 'nan'], ['ㆽ', 'nan'], ['ㄎ', 'nan cmn']],
  l: [['ㆹ', 'nan'], ['ㄌ', 'nan cmn']],
  m: [['ㆬ', 'nan'], ['ㆱ', 'nan'], ['ㄇ', 'nan cmn']],
  n: [['ㆭ', 'nan'], ['ⁿ', 'nan'], ['ㄫ', 'nan'], ['ㄋ', 'nan cmn'], ['ㄣ', 'nan cmn']],
  o: [['ㆦ', 'nan'], ['ㆧ', 'nan'], ['o\u0358', 'nan'], ['ㆲ', 'nan'], ['ㆾ', 'nan'], ['ㄛ', 'cmn'], ['ㄡ', 'cmn']],
  p: [['ㆴ', 'nan'], ['ㄆ', 'nan cmn']],
  q: [['ㄑ', 'cmn']],
  r: [['r\u0331', 'ind'], ['ㄖ', 'cmn']],
  s: [['ㄙ', 'nan cmn'], ['ㄕ', 'cmn']],
  t: [['ㆵ', 'nan'], ['ㄊ', 'nan cmn']],
  u: [['ㆫ', 'nan'], ['ṳ', 'hak'], ['ʉ', 'ind'], ['ㄨ', 'nan cmn'], ['ü', 'cmn']],
  x: [['ㄒ', 'cmn']],
  y: [['ㄩ', 'cmn']],
  z: [['ㆺ', 'nan'], ['ㄗ', 'nan cmn'], ['ㄓ', 'cmn']],
  2: [['ˋ', 'nan'], ['ˊ', 'cmn']],
  3: [['˪', 'nan'], ['ˇ', 'cmn']],
  4: [['ˋ', 'cmn']],
  5: [['ˊ', 'nan'], ['˙', 'cmn']],
  7: [['˫', 'nan']],
  8: [['˙', 'nan']],
};

// Extended Bopomofo for Hokkien sits under the plain Bopomofo letter it resembles (long-press or ⇧).
const DACHEN_EXTRA = {
  'ㄅ': ['ㆠ','ㆴ'], 'ㄈ': ['ㄪ'], 'ㄉ': ['ㄉ̥','ㆵ'], 'ㄌ': ['ㆹ'],
  'ㄍ': ['ㆣ','ㆻ'], 'ㄎ': ['ㄫ','ㆶ'], 'ㄏ': ['ㆸ','ㆷ'],
  'ㄐ': ['ㆢ'], 'ㄑ': ['ㄬ'], 'ㄒ': ['ㆺ'], 'ㄗ': ['ㆡ'],
  'ㄧ': ['ㆪ'], 'ㄨ': ['ㆫ'], 'ㄩ': ['ㆨ'], 'ㄚ': ['ㆩ'],
  'ㄛ': ['ㆦ'], 'ㄜ': ['ㆧ'], 'ㄝ': ['ㆤ'], 'ㄞ': ['ㆮ'],
  'ㄟ': ['ㆥ'], 'ㄠ': ['ㆯ'], 'ㄡ': ['ㆱ'], 'ㄢ': ['ㆰ'],
  'ㄣ': ['ㆬ'], 'ㄤ': ['ㆭ'], 'ㄥ': ['ㆲ'], 'ㄦ': ['ㄭ'],
};
for (const [key, list] of Object.entries(DACHEN_EXTRA)) EXTRA[key] = list.map((c) => [c, 'nan']);

// Punctuation and symbols: the key shown is the base; the variants are its width forms and relatives.
const PUNCT = {
  '，': ',、﹐', '。': '.．｡', '、': '\\､', '？': '?¿', '！': '!¡', '：': ':︰', '；': ';', '…': '⋯‥...', '～': '~〜∼', '—': '-–─－ー',
  '「': '『﹁', '」': '』﹂', '『': '「﹃', '』': '」﹄', '（': '(［｛', '）': ')］｝', '【': '[〔〖［', '】': ']〕〗］',
  '《': '〈<＜', '》': '〉>＞', '“': '"＂„', '”': '"＂', '‘': "'‚", '’': "'",
  '(': '（', ')': '）', '[': '［【〔', ']': '］】〕', '{': '｛｢', '}': '｝｣',
  '@': '＠', '#': '＃№', $: '¥€£¢', '%': '‰％', '&': '＆', '*': '＊×★☆', '+': '±＋', '=': '≠≈＝', '/': '\\|／',
  ',': '，、', '.': '。．…‧·', '-': '—–～－ー', "'": '^’ʼ‘', '?': '？¿', '!': '！¡', ':': '：；', ';': '；',
};
for (const [key, list] of Object.entries(PUNCT)) EXTRA[key] = [...list].map((c) => [c, EVERY]);

// Full-width forms typed in Chinese mode. Quotes alternate open/close and are handled by the app.
export const FULLWIDTH = {
  ',': '，', '.': '。', '?': '？', '!': '！', ':': '：', ';': '；', '(': '（', ')': '）', '[': '【', ']': '】',
  '{': '｛', '}': '｝', '<': '《', '>': '》', '\\': '、', '~': '～', '^': '……', _: '——', '`': '‧',
};
export const QUOTES = { '"': ['“', '”'], "'": ['‘', '’'] };

function rank(langs, order) {
  return Math.min(...langs.map((l) => order.indexOf(l)).filter((i) => i >= 0), order.length);
}

// Variants for a base key, best-ranked for the given language priority first.
export function variantsFor(key, order = LANGS) {
  const list = (EXTRA[key] || []).map(([text, langs]) => ({ text, langs: langs.split(' ') }));
  if (MARKED_BASES.includes(key)) {
    for (const [mark, langs] of MARKS) list.push({ text: (key + mark).normalize('NFC'), langs: langs.split(' ') });
  }
  // Array.prototype.sort is stable, so definition order is kept within a language.
  return list.sort((a, b) => rank(a.langs, order) - rank(b.langs, order));
}

export const hasVariants = (key) => (EXTRA[key] || MARKED_BASES.includes(key)) ? variantsFor(key).length > 0 : false;

// Shift+key walks this list; the plain key is last so the cycle can return to it.
export const cycleList = (key, order = LANGS) => [...variantsFor(key, order).map((v) => v.text), key];

// 大千 (Dachen) Bopomofo layout: the standard Taiwanese Zhuyin keyboard, row by row.
export const DACHEN_ROWS = ['ㄅㄉˇˋㄓˊ˙ㄚㄞㄢㄦ', 'ㄆㄊㄍㄐㄔㄗㄧㄛㄟㄣ', 'ㄇㄋㄎㄑㄕㄘㄨㄜㄠㄤ', 'ㄈㄌㄏㄒㄖㄙㄩㄝㄡㄥ'];
// Physical key -> Bopomofo, for typing on a hardware keyboard in 大千 mode.
export const DACHEN_MAP = Object.fromEntries(
  ['1234567890-', 'qwertyuiop', "asdfghjkl;", 'zxcvbnm,./'].flatMap((r, i) => [...r].map((k, j) => [k, DACHEN_ROWS[i][j]])),
);

export const ROWS = ['1234567890', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
export const SYM_ROWS = ['，。、？！：；…～—', '「」『』（）【】《》', '“”‘’()[]{}', '@#$%&*+=/'];

// Double-tap conversion in 大千 mode.
// Voiced: ㄅ->ㆠ, ㄍ->ㆣ, ㄗ->ㆡ, ㄐ->ㆢ. ㄓ is NOT voiced:
// double-tap gives the empty rhyme ㄭ. A third tap on ㄓ/ㄗ within
// the window restores two plain symbols (ㄓㄓ / ㄗㄗ).
// Vowel -> nasalized vowel: ㄚ->ㆩ etc.
// After a vowel, ㄇ/ㄋ/ㄦ double-tap become nasal codas:
//   ㄇ: ㄚ->ㆰ, ㆦ->ㆱ, other vowels +ㆬ (labial nasal coda -m)
//   ㄋ: ㄚ->ㄢ, ㄛ->ㆲ (back-vowel nasal rhyme ong), other vowels +ㄣ
//   ㄦ: ㄚ->ㄤ, ㆦ->ㆲ, other vowels +ㆭ (velar nasal coda -ng)
// After a vowel, ㄅ/ㄉ/ㄍ/ㄏ cycle through checked-coda states
// (see CHECKED_CODA in createDoubleTap). Without a preceding vowel
// they keep their plain initial meaning (ㄅ/ㄍ double-tap = ㆠ/ㆣ).
// Closed double-tap cycles (confirmed prototype): press walks the
// states at the same key position (key face previews the next symbol),
// then returns to the plain symbol. No double-write stage except
// ㄓ/ㄗ third tap (ㄓㄓ/ㄗㄗ). ㆳㆸ-ㆿ removed from cycles (dictionary
// never uses them; still in symbol variants).
// 族語入聲聲母: ㄎ->ㆶ (q), ㄏ->ㆷ ('), ㄍ->ㆣ->ㆻ (^), ㄉ->ㆵ (ṟ), ㄩ->ㆨ (ʉ).
// User-approved Dachen phonological access sequences. These are input
// access groups; language adapters remain responsible for phonological validity.
export const CONSONANT_SEQUENCES = {
  'ㄅ': ['ㆠ', 'ㆴ'], 'ㄈ': ['ㄪ'], 'ㄉ': ['ㄉ̥', 'ㆵ'], 'ㄌ': ['ㆹ'],
  'ㄍ': ['ㆣ', 'ㆻ'], 'ㄎ': ['ㄫ', 'ㆶ'], 'ㄏ': ['ㆸ', 'ㆷ'],
  'ㄐ': ['ㆢ'], 'ㄑ': ['ㄬ'], 'ㄒ': ['ㆺ'], 'ㄗ': ['ㆡ'],
};
export const RIME_SEQUENCES = {
  'ㄧ': ['ㆪ'], 'ㄨ': ['ㆫ'], 'ㄩ': ['ㆨ'], 'ㄚ': ['ㆩ'],
  'ㄛ': ['ㆦ'], 'ㄜ': ['ㆧ'], 'ㄝ': ['ㆤ'], 'ㄞ': ['ㆮ'],
  'ㄟ': ['ㆥ'], 'ㄠ': ['ㆯ'], 'ㄡ': ['ㆱ'], 'ㄢ': ['ㆰ'],
  'ㄣ': ['ㆬ'], 'ㄤ': ['ㆭ'], 'ㄥ': ['ㆲ'], 'ㄦ': ['ㄭ'],
};
export const CYCLES = Object.fromEntries(
  Object.entries({ ...CONSONANT_SEQUENCES, ...RIME_SEQUENCES })
    .map(([base, variants]) => [base, variants]),
);
export const DOUBLE_TAP = Object.fromEntries(
  Object.entries(CYCLES).map(([k, v]) => [k, v[0]]),
);
export const VOWELS = 'ㄧㄨㄩㄚㄛㄜㄝㄞㄟㄠㄡㄢㄣㄤㄥㄦㆦㆤㆨㆩㆧㆥㆪㆫㆮㆯ';
const CODA = {
  'ㄇ': { 'ㄚ': 'ㆰ', 'ㆦ': 'ㆱ', suffix: 'ㆬ' },
  'ㄋ': { 'ㄚ': 'ㄢ', 'ㄛ': 'ㆲ', suffix: 'ㄣ' },
  'ㄦ': { 'ㄚ': 'ㄤ', 'ㆦ': 'ㆲ', suffix: 'ㆭ' },
};
// Plan for a double-tap of `key` after `prev` (the symbol before it):
// { from, to, preview } — conversion replaces buffer suffix `from`
// with `to`; `preview` is what the key face shows after the first tap.
export function doubleTapPlan(key, prev = '') {
  // Context-sensitive codas take precedence over the initial/rime access
  // sequence when the same key follows a vowel.
  const coda = CODA[key];
  if (coda) {
    if (!prev || !VOWELS.includes(prev)) return null;
    const fused = coda[prev];
    return fused
      ? { from: prev + key, to: fused, preview: fused }
      : { from: prev + key, to: prev + coda.suffix, preview: coda.suffix };
  }
  if (CHECKED_CODA[key] && prev && VOWELS.includes(prev)) {
    return {
      from: prev + key,
      to: prev + CHECKED_CODA[key],
      preview: CHECKED_CODA[key],
    };
  }
  const sequence = CYCLES[key] || [];
  if (sequence.length) return { from: key, to: sequence[0], preview: sequence[0] };
  const target = DOUBLE_TAP[key];
  return target ? { from: key, to: target, preview: target } : null;
}
export const doubleTapTarget = (key, prev = '') => doubleTapPlan(key, prev)?.preview || null;

// Checked-tone coda cycle after a vowel (ㄅ/ㄉ/ㄍ/ㄏ):
//   1st tap: 入聲韻尾 alone            V+ㆴ
//   2nd tap: coda + next syllable's voiceless initial   V+ㆴㄅ
//   3rd tap: coda + next syllable's voiced initial      V+ㆴㆠ
//   4th tap: 舒聲韻 (coda dropped) + voiceless initial  V+ㄅ
//   5th tap: cycles back to 1st (coda alone).
// ㄉ/ㄏ have no voiced 方音符號 initial, so their 3rd tap goes
// straight to the 舒聲韻+清聲母 state (documented for user review).
export const CHECKED_CODA = { 'ㄅ': 'ㆴ', 'ㄉ': 'ㆵ', 'ㄍ': 'ㆻ', 'ㄏ': 'ㆷ' }; // -k 顯示 ㆻ
const VOICED_INITIAL = { 'ㄅ': 'ㆠ', 'ㄍ': 'ㆣ' };
function checkedNext(key, stage) {
  const coda = CHECKED_CODA[key];
  const voiced = VOICED_INITIAL[key];
  if (stage === 1) return { from: coda, to: coda + key, preview: coda + key, stage: 2 };
  if (stage === 2 && voiced) return { from: coda + key, to: coda + voiced, preview: coda + voiced, stage: 3 };
  if (stage === 2 || stage === 3) {
    const from = stage === 3 ? coda + voiced : coda + key;
    return { from, to: key, preview: key, stage: 4 };
  }
  return { from: key, to: coda, preview: coda, stage: 1 }; // 4 -> cycle to 1
}

// State machine: first tap emits the plain symbol and arms conversion
// (UI previews the target on the key); tapping the same key again
// walks the cycle. NO timeout (confirmed prototype): the armed state
// persists until a different key, commit, or reset settles it — a
// 600ms window broke slow taps mid-cycle (ㄓ third tap appended ㄓ
// after ㄭ instead of replacing it with ㄓㄓ; checked-coda cycle
// similarly derailed into ㄚㆴㄅㆠ).
// ㄓ/ㄗ arm a third tap after converting: ㄭ->ㄓㄓ, ㆡ->ㄗㄗ.
// Checked codas: first tap after a vowel emits the coda directly
// (action 'emit'), further taps walk the cycle above.
export function createDoubleTap() {
  let pending = null; // { key, from, nextIndex }
  return {
    press(key, now, prev = '') {
      const sequence = CYCLES[key] || [];
      if (pending?.key === key && pending.legacyPlan) {
        const plan = checkedNext(key, pending.legacyPlan.stage);
        pending = { key, legacyPlan: plan };
        return {
          action: 'convert', key, from: plan.from, target: plan.to,
          previewTarget: plan.preview,
        };
      }
      if (pending?.key === key && sequence.length) {
        const from = pending.from;
        const target = sequence[pending.nextIndex];
        const nextIndex = pending.nextIndex + 1;
        // The last configured variant is terminal. The next activation of
        // this key starts a fresh base symbol instead of wrapping around.
        pending = nextIndex < sequence.length
          ? { key, from: target, nextIndex }
          : null;
        return {
          action: 'convert', key, from, target,
          previewTarget: pending ? sequence[pending.nextIndex] : null,
        };
      }

      // After a vowel, checked-stop consonants retain their contextual coda
      // state machine; elsewhere they use the user-defined initial sequence.
      if (CHECKED_CODA[key] && prev && VOWELS.includes(prev)) {
        const plan = checkedNext(key, 1);
        pending = { key, legacyPlan: plan };
        return { action: 'emit', key, target: CHECKED_CODA[key], previewTarget: plan.preview };
      }

      const first = sequence[0] || null;
      pending = first ? { key, from: key, nextIndex: 0 } : null;
      return { action: 'plain', key, target: first };
    },
    expire() { return pending; },
    pending: () => pending,
    reset() { pending = null; },
  };
}
