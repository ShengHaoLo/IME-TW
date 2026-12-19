// Hakka tone / dialect (腔調) handling. No DOM access, testable in Node.
//
// Tone marks and values follow the Ministry of Education 臺灣客語拼音方案
// (臺灣客語拼音方案使用手冊, https://language.moe.gov.tw/uploads/files/17580037711740.pdf),
// 聲調符號表 for the six dialects. Marks are written after the syllable
// (e.g. 四縣 客家 = hagˋ gaˊ); a high level / high checked tone has no mark.
//
// Input scheme: type the syllable plus a tone-category digit:
//   1 陰平  2 陽平  3 上聲  4 陰去  5 陽去  6 陰入  7 陽入  8 超陰平 (大埔 only)
// Dialects that merge 陰去/陽去 into a single 去聲 accept both 4 and 5.
// Example: hag6-ga1 -> hagˋ-gaˊ in 四縣腔.

export const HAKKA_TONE_CATEGORIES = {
  1: 'yinping', 2: 'yangping', 3: 'shang', 4: 'yinqu',
  5: 'yangqu', 6: 'yinru', 7: 'yangru', 8: 'chaoyinping',
};

// tones: category -> { mark, value } (value = 調值 as printed in the MOE table)
export const HAKKA_DIALECTS = [
  {
    id: 'sixian', name: '四縣腔',
    tones: {
      yinping: { mark: 'ˊ', value: '24' }, yangping: { mark: 'ˇ', value: '11' },
      shang: { mark: 'ˋ', value: '31' }, qu: { mark: '', value: '55' },
      yinru: { mark: 'ˋ', value: '2' }, yangru: { mark: '', value: '5' },
    },
  },
  {
    id: 'nan-sixian', name: '南四縣腔',
    tones: {
      yinping: { mark: 'ˊ', value: '24' }, yangping: { mark: 'ˇ', value: '11' },
      shang: { mark: 'ˋ', value: '31' }, qu: { mark: '', value: '55' },
      yinru: { mark: 'ˋ', value: '2' }, yangru: { mark: '', value: '5' },
    },
    note: '部分地區（如美濃）陰平調值 33，以 + 表示，未納入輸入對照。',
  },
  {
    id: 'hailu', name: '海陸腔',
    tones: {
      yinping: { mark: 'ˋ', value: '53' }, yangping: { mark: '', value: '55' },
      shang: { mark: 'ˊ', value: '24' }, yinqu: { mark: 'ˇ', value: '11' },
      yangqu: { mark: '+', value: '33' },
      yinru: { mark: '', value: '5' }, yangru: { mark: 'ˋ', value: '2' },
    },
  },
  {
    id: 'dapu', name: '大埔腔',
    tones: {
      chaoyinping: { mark: 'ˊ', value: '35' }, yinping: { mark: '+', value: '33' },
      yangping: { mark: 'ˇ', value: '113' }, shang: { mark: '^', value: '31' },
      qu: { mark: 'ˋ', value: '53' },
      yinru: { mark: '^', value: '21' }, yangru: { mark: 'ˋ', value: '54' },
    },
  },
  {
    // 新竹饒平; 陰去歸上聲. Regional variants (卓蘭/桃園, 超陰入) are not modelled yet.
    id: 'raoping', name: '饒平腔',
    tones: {
      yinping: { mark: 'ˇ', value: '11' }, yangping: { mark: '', value: '55' },
      shang: { mark: 'ˋ', value: '53' }, yangqu: { mark: 'ˊ', value: '24' },
      yinru: { mark: 'ˋ', value: '2' }, yangru: { mark: '', value: '5' },
    },
    note: '以新竹饒平為準；卓蘭/桃園腔調系統不同，尚未納入。',
  },
  {
    // 詔安; 陰去歸上聲.
    id: 'zhaoan', name: '詔安腔',
    tones: {
      yinping: { mark: 'ˇ', value: '11' }, yangping: { mark: 'ˋ', value: '53' },
      shang: { mark: '^', value: '31' }, yangqu: { mark: '', value: '55' },
      yinru: { mark: 'ˊ', value: '24' }, yangru: { mark: 'ˋ', value: '43' },
    },
  },
];

export const hakkaDialect = (id) => HAKKA_DIALECTS.find((d) => d.id === id) || null;

// Resolve a tone-category digit to { category, mark, value } for a dialect,
// or null when the dialect has no such category (e.g. 超陰平 outside 大埔).
export function hakkaTone(dialectId, digit) {
  const dialect = hakkaDialect(dialectId);
  const category = HAKKA_TONE_CATEGORIES[digit];
  if (!dialect || !category) return null;
  if (dialect.tones[category]) return { category, ...dialect.tones[category] };
  // Merged 去聲 dialects accept both 陰去 (4) and 陽去 (5).
  if ((category === 'yinqu' || category === 'yangqu') && dialect.tones.qu) {
    return { category: 'qu', ...dialect.tones.qu };
  }
  return null;
}

// MOE checked (入聲) syllables end in -b, -d or -g.
export const isCheckedSyllable = (syl) => /[bdg]$/.test(syl);

// Convert tone-digit input to MOE tone-mark form, e.g.
// hakMarked('hag6-ga1', 'sixian') === 'hagˋ-gaˊ'.
// Syllables without a digit pass through unchanged. Returns null for an
// unknown dialect, a malformed syllable, or a tone category the dialect lacks.
// With { strictChecked: true } (used by the dictionary validator), 入聲 tones
// on a syllable not ending in -b/-d/-g also return null.
export function hakMarked(text, dialectId = 'sixian', { strictChecked = false } = {}) {
  if (!hakkaDialect(dialectId)) return null;
  const parts = String(text).toLowerCase().split(/[-\s]+/).filter(Boolean);
  if (!parts.length) return '';
  const out = [];
  for (const part of parts) {
    const m = /^([a-z]+)([1-8])?$/.exec(part);
    if (!m) return null;
    if (!m[2]) { out.push(m[1]); continue; }
    const tone = hakkaTone(dialectId, m[2]);
    if (!tone) return null;
    if (strictChecked && (tone.category === 'yinru' || tone.category === 'yangru')
        && !isCheckedSyllable(m[1])) return null;
    out.push(m[1] + tone.mark);
  }
  return out.join('-');
}
