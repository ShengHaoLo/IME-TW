// Input engine: script conversion + dictionary lookup. No DOM access, so it is testable in Node.
// Language-specific logic lives in hakka.js / indigenous.js; data in data/.

import { hakMarked, hakkaDialect } from './hakka.js';
import { normalizeIndigenous } from './indigenous.js';

// ---- Taiwanese Hokkien: Tâi-lô (TL) -> Taiwan Phonetic Symbols (extended Bopomofo) ----

const INITIALS = [
  ['tsh', 'ㄘ'], ['chh', 'ㄘ'], ['ts', 'ㄗ'], ['ch', 'ㄗ'], ['ph', 'ㄆ'], ['th', 'ㄊ'], ['kh', 'ㄎ'], ['ng', 'ㄫ'],
  ['p', 'ㄅ'], ['b', 'ㆠ'], ['m', 'ㄇ'], ['t', 'ㄉ'], ['n', 'ㄋ'], ['l', 'ㄌ'],
  ['k', 'ㄍ'], ['g', 'ㆣ'], ['h', 'ㄏ'], ['s', 'ㄙ'], ['j', 'ㆡ']];
  // MOE TL has 18 initials (ts=ㄗ, tsh=ㄘ, s=ㄙ, j=ㆡ); there are no separate
  // palatal initials ㄐ/ㄑ/ㄒ/ㆢ in the scheme, so tsi -> ㄗㄧ, not ㄐㄧ.

// Longest match first (see FINALS.sort below, so e.g. 'ok'/'kh' win over
// their single-letter pieces).
const FINALS = [
  ['ainn', 'ㆮ'], ['aunn', 'ㆯ'], ['ann', 'ㆩ'], ['enn', 'ㆥ'], ['onn', 'ㆧ'],
  ['inn', 'ㆪ'], ['unn', 'ㆫ'], ['ang', 'ㄤ'], ['ong', 'ㆲ'], ['ing', 'ㄧㄥ'],
  ['ung', 'ㄨㄥ'], ['eng', 'ㄧㄥ'], ['ok', 'ㆦㆶ'], ['am', 'ㆰ'], ['im', 'ㆬ'],
  ['om', 'ㆱ'], ['an', 'ㄢ'], ['in', 'ㄧㄣ'], ['un', 'ㄨㄣ'], ['ai', 'ㄞ'],
  ['au', 'ㄠ'], ['oo', 'ㆦ'], ['ir', 'ㆨ'], ['ee', 'ㆤ'], ['ng', 'ㆭ'],
  ['a', 'ㄚ'], ['i', 'ㄧ'], ['u', 'ㄨ'], ['e', 'ㆤ'], ['o', 'ㄜ'], ['m', 'ㆬ'],
  ['p', 'ㆴ'], ['t', 'ㆵ'], ['k', 'ㆻ'], ['kh', 'ㆶ'], ['h', 'ㆷ'],
];

FINALS.sort((a, b) => b[0].length - a[0].length);

const TPS_TONES = { 1: '', 2: 'ˋ', 3: '˪', 4: '', 5: 'ˊ', 7: '˫', 8: '˙' };
const TL_MARKS = { 2: '\u0301', 3: '\u0300', 5: '\u0302', 7: '\u0304', 8: '\u030D' };

export function splitSyllables(text) {
  return text.toLowerCase().match(/[a-z]+[1-9]?/g) || [];
}

function parseSyllable(syl) {
  const m = /^([a-z]+)([1-9])?$/.exec(syl);
  if (!m) return null;
  let body = m[1];
  const tone = m[2] ? Number(m[2]) : 1;
  let initial = '';
  // A bare "ng" is a syllabic nasal, not an initial.
  for (const [latin, bpmf] of body === 'ng' ? [] : INITIALS) {
    if (body.startsWith(latin) && body.length > latin.length) {
      initial = bpmf;
      body = body.slice(latin.length);
      break;
    }
  }
  let final = '';
  while (body) {
    const hit = FINALS.find(([latin]) => body.startsWith(latin));
    if (!hit) return null;
    final += hit[1];
    body = body.slice(hit[0].length);
  }
  return { initial, final, tone };
}

export function tlToTps(text) {
  const syls = splitSyllables(text);
  if (!syls.length) return '';
  const out = [];
  for (const s of syls) {
    const p = parseSyllable(s);
    if (!p || !(p.tone in TPS_TONES)) return null; // TL tones: 1-5, 7, 8 only
    out.push(p.initial + p.final + TPS_TONES[p.tone]);
  }
  return out.join(' ');
}

// Put the TL tone mark on the right letter: a > o > e > second of "iu"/"ui" > syllabic nasal.
function markSyllable(syl) {
  const m = /^([a-z]+)([1-9])?$/.exec(syl);
  if (!m) return syl;
  const body = m[1];
  const mark = TL_MARKS[m[2]];
  if (!mark) return body;
  let idx = -1;
  for (const v of ['a', 'o', 'e']) {
    idx = body.indexOf(v);
    if (idx >= 0) break;
  }
  if (idx < 0) {
    if (body.includes('iu')) idx = body.indexOf('iu') + 1;
    else if (body.includes('ui')) idx = body.indexOf('ui') + 1;
    else idx = Math.max(body.lastIndexOf('i'), body.lastIndexOf('u'));
  }
  if (idx < 0) idx = body.startsWith('ng') ? 0 : body.indexOf('m');
  if (idx < 0) return body;
  return (body.slice(0, idx + 1) + mark + body.slice(idx + 1)).normalize('NFC');
}

export function tlMarked(text) {
  const syls = splitSyllables(text);
  return syls.length ? syls.map(markSyllable).join('-') : '';
}

// ---- Mandarin: standard Zhuyin keyboard layout ----

export const ZHUYIN_LAYOUT = {
  '1': 'ㄅ', q: 'ㄆ', a: 'ㄇ', z: 'ㄈ', '2': 'ㄉ', w: 'ㄊ', s: 'ㄋ', x: 'ㄌ',
  e: 'ㄍ', d: 'ㄎ', c: 'ㄏ', r: 'ㄐ', f: 'ㄑ', v: 'ㄒ', '5': 'ㄓ', t: 'ㄔ',
  g: 'ㄕ', b: 'ㄖ', y: 'ㄗ', h: 'ㄘ', n: 'ㄙ', u: 'ㄧ', j: 'ㄨ', m: 'ㄩ',
  '8': 'ㄚ', i: 'ㄛ', k: 'ㄜ', ',': 'ㄝ', '9': 'ㄞ', o: 'ㄟ', l: 'ㄠ', '.': 'ㄡ',
  '0': 'ㄢ', p: 'ㄣ', ';': 'ㄤ', '/': 'ㄥ', '-': 'ㄦ',
  '3': 'ˇ', '4': 'ˋ', '6': 'ˊ', '7': '˙',
};

export const stripBpmfTone = (s) => s.replace(/[ˇˋˊ˙ˉ\u02EA\u02EB]/g, '');

// ---- Dictionary ----

export class Dictionary {
  constructor(entries) {
    this.index = new Map();
    for (const e of entries) {
      if (!this.index.has(e.key)) this.index.set(e.key, []);
      this.index.get(e.key).push(e);
    }
    this.keys = [...this.index.keys()].sort();
  }

  // Exact matches first, then entries whose key starts with the buffer.
  // Keys are sorted, so the prefix range is found by binary search — this
  // stays fast if a full MOE dataset (tens of thousands of entries) is imported.
  lookup(key, limit = 30) {
    if (!key) return [];
    const out = [...(this.index.get(key) || [])];
    let lo = 0;
    let hi = this.keys.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (this.keys[mid] < key) lo = mid + 1; else hi = mid;
    }
    for (let i = lo; i < this.keys.length && out.length < limit; i += 1) {
      const k = this.keys[i];
      if (!k.startsWith(key)) break;
      if (k !== key) out.push(...this.index.get(k));
    }
    return out.slice(0, limit);
  }
}

// ---- Candidate generation ----

const letters = (s) => s.toLowerCase().replace(/[^a-z]/g, '');

// Raw rows: [text, reading, source, meta?]. `key` is the toneless lookup key.
// meta carries review status / dialect (see dict-validate.js); defaultMeta
// applies to rows without their own meta.
export function buildEntries(raw, mode, defaultMeta = {}) {
  return raw.map(([text, reading, src, rowMeta]) => {
    const meta = { ...defaultMeta, ...(rowMeta || {}) };
    return {
      text,
      reading,
      src,
      meta,
      status: meta.status,
      dialect: meta.dialect,
      toneDigits: reading.replace(/[^0-9]/g, ''),
      key: mode === 'cmn' ? stripBpmfTone(reading) : letters(reading),
    };
  });
}

const entryCandidate = (e) => ({
  text: e.text,
  label: e.dialect ? `${e.reading}・${hakkaDialect(e.dialect)?.name || e.dialect}` : e.reading,
  src: e.src,
  status: e.status,
});

// Rank entries whose tone sequence matches the digits the user typed
// (臺語 tai5-uan5, 客語 hag6-ga1) ahead of toneless matches. Exact-key
// entries stay ahead of prefix matches (Dictionary.lookup order).
function rankByTone(found, buffer, key) {
  const digits = buffer.replace(/[^0-9]/g, '');
  if (!digits) return found;
  return [...found].sort((a, b) => {
    const exact = (b.key === key) - (a.key === key);
    if (exact) return exact;
    const match = (e) => (e.toneDigits || '').startsWith(digits);
    return match(b) - match(a);
  });
}

// options: { hakDialect } for Hakka tone marks / dialect ranking.
// dicts entries may be missing while a lazy data file is still loading.
export function candidates(mode, buffer, dicts, options = {}) {
  if (!buffer) return [];
  const out = [];
  const seen = new Set();
  const push = (c) => {
    if (!c.text || seen.has(c.text)) return;
    seen.add(c.text);
    out.push(c);
  };

  if (mode === 'cmn') {
    if (dicts.cmn) {
      const found = dicts.cmn.lookup(stripBpmfTone(buffer), 200);
      // If the user typed tone marks, readings starting with the exact
      // buffer (tones included) rank first.
      const ranked = /[ˇˋˊ˙]/.test(buffer)
        ? [...found].sort((a, b) =>
          b.reading.startsWith(buffer) - a.reading.startsWith(buffer))
        : found;
      for (const e of ranked) push(entryCandidate(e));
    }
    push({ text: buffer, label: '注音' });
    return out.slice(0, 30);
  }

  if (mode === 'ind') {
    // No lexicon yet (see data/indigenous.js): offer a future dictionary if
    // one is provided, otherwise only the normalised typed text.
    if (dicts.ind) for (const e of dicts.ind.lookup(letters(buffer))) push(entryCandidate(e));
    push({ text: normalizeIndigenous(buffer), label: '族語拼音（尚無詞庫）' });
    return out;
  }

  if (mode === 'hak') {
    const dialectId = options.hakDialect || 'sixian';
    const key = letters(buffer);
    const found = dicts.hak ? dicts.hak.lookup(key, 200) : [];
    // Entries tagged with the selected dialect rank first; untagged
    // overlay entries stay visible after them. Tone digits refine further.
    const ranked = rankByTone([...found].sort((a, b) =>
      (b.dialect === dialectId) - (a.dialect === dialectId)), buffer, key);
    for (const e of ranked) push(entryCandidate(e));
    const marked = hakMarked(buffer, dialectId);
    const name = hakkaDialect(dialectId)?.name || '客語';
    if (marked) push({ text: marked, label: `客語拼音・${name}` });
    else push({ text: buffer.replace(/[0-9]/g, ''), label: 'Pinyin' });
    return out.slice(0, 30);
  }

  // nan
  const key = letters(buffer);
  if (dicts.nan) {
    for (const e of rankByTone(dicts.nan.lookup(key, 200), buffer, key)) {
      push(entryCandidate(e));
    }
  }
  const tps = tlToTps(buffer);
  const marked = tlMarked(buffer);
  if (tps) push({ text: tps, label: '方音符號' });
  if (marked) push({ text: marked, label: 'Tâi-lô' });
  return out.slice(0, 30);
}
