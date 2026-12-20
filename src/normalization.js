// Pure normalization for mixed Latin, diacritics, standard and extended Bopomofo.
export const stripBpmfTone = (s) => s.replace(/[ˇˋˊ˙ˉ˪˫]/g, '');

// Extended Bopomofo letters -> the Tâi-lô letters they stand for.
const EXT_TO_TL = {
  'ㆠ': 'b', 'ㆡ': 'j', 'ㆢ': 'j', 'ㆣ': 'g', 'ㆤ': 'e', 'ㆥ': 'enn', 'ㆦ': 'oo', 'ㆧ': 'onn',
  'ㆨ': 'ir', 'ㆩ': 'ann', 'ㆪ': 'inn', 'ㆫ': 'unn', 'ㆬ': 'im', 'ㆭ': 'ng', 'ㆮ': 'ainn',
  'ㆯ': 'aunn', 'ㆰ': 'am', 'ㆱ': 'om', 'ㆲ': 'ong', 'ㆳ': 'innn', 'ㆴ': 'p', 'ㆵ': 't',
  'ㆶ': 'k', 'ㆷ': 'h', 'ㆸ': 'gh', 'ㆹ': 'lh', 'ㆺ': 'zy', 'ㆻ': 'g', 'ㆼ': 'gw', 'ㆽ': 'kw',
  'ㆾ': 'oe', 'ㆿ': 'ah',
};

const STD_BPMF = /[\u3105-\u312F]/;
const letters = (s) => s.toLowerCase().replace(/[^a-z]/g, '');

// Standard Bopomofo -> Latin key fragments (for 大千 mode lookup across
// languages: ㄊㄞ -> tai, so 臺語/客語/華語 candidates share one engine).
const BPMF_TO_LATIN = {
  'ㄅ':'p','ㄆ':'ph','ㄇ':'m','ㄈ':'f','ㄉ':'t','ㄊ':'th','ㄋ':'n','ㄌ':'l',
  'ㄍ':'k','ㄎ':'kh','ㄏ':'h','ㄐ':'ts','ㄑ':'tsh','ㄒ':'s','ㄓ':'ts','ㄔ':'tsh',
  'ㄕ':'s','ㄖ':'j','ㄗ':'ts','ㄘ':'tsh','ㄙ':'s','ㄚ':'a','ㄛ':'o','ㄜ':'e',
  'ㄝ':'e','ㄞ':'ai','ㄟ':'ei','ㄠ':'au','ㄡ':'ou','ㄢ':'an','ㄣ':'in','ㄤ':'ang',
  'ㄥ':'eng','ㄦ':'er','ㄧ':'i','ㄨ':'u','ㄩ':'u','ㄫ':'ng',
};
export function bpmfToLatinKey(buffer) {
  let s = [...buffer].map((c) => EXT_TO_TL[c] ?? BPMF_TO_LATIN[c] ?? c).join('');
  return letters(s.normalize('NFD').replace(/[\u0300-\u036f]/g, ''));
}

// Toneless lowercase Latin lookup key: o͘ -> oo, ⁿ -> nn, tone marks and tone digits dropped.
export function toLatinKey(buffer) {
  let s = buffer.replace(/o\u0358/gi, 'oo').replace(/ⁿ/g, 'nn').replace(/ʉ/gi, 'u').replace(/ɨ/gi, 'i');
  s = [...s].map((c) => EXT_TO_TL[c] ?? c).join('');
  return letters(s.normalize('NFD').replace(/[\u0300-\u036f]/g, ''));
}

