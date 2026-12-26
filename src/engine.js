// Input engine: script conversion + dictionary lookup. No DOM access, so it is testable in Node.
import { tpsToKeys, toneScore, indApproxKeys, TONE_SYMBOLS } from './tps.js';
import { hakDialect, hakToneDigits, hakDigitScore } from './hakka.js';

// nan Hokkien, hak Hakka, cmn Mandarin, ind the selected Indigenous language, eng English.
export const LANGS = ['nan', 'hak', 'cmn', 'ind', 'eng'];

// ---- Taiwanese Hokkien: Tâi-lô (TL) -> Taiwan Phonetic Symbols (extended Bopomofo) ----

const INITIALS = [
  ['tsh', 'ㄘ'], ['ts', 'ㄗ'], ['ph', 'ㄆ'], ['th', 'ㄊ'], ['kh', 'ㄎ'], ['ng', 'ㄫ'],
  ['p', 'ㄅ'], ['b', 'ㆠ'], ['m', 'ㄇ'], ['t', 'ㄉ'], ['n', 'ㄋ'], ['l', 'ㄌ'],
  ['k', 'ㄍ'], ['g', 'ㆣ'], ['h', 'ㄏ'], ['s', 'ㄙ'], ['j', 'ㆡ'],
];

// Longest match first.
const FINALS = [
  ['ainn', 'ㆮ'], ['aunn', 'ㆯ'], ['ann', 'ㆩ'], ['enn', 'ㆥ'], ['onn', 'ㆧ'],
  ['inn', 'ㆪ'], ['unn', 'ㆫ'], ['ang', 'ㄤ'], ['ong', 'ㆲ'], ['ing', 'ㄧㄥ'],
  ['ung', 'ㄨㄥ'], ['eng', 'ㆤㆭ'], ['ok', 'ㄛㆻ'], ['am', 'ㆰ'], ['im', 'ㄧㆬ'],
  ['om', 'ㆱ'], ['an', 'ㄢ'], ['in', 'ㄧㄣ'], ['un', 'ㄨㄣ'], ['ai', 'ㄞ'],
  ['au', 'ㄠ'], ['oo', 'ㆦ'], ['ir', 'ㆨ'], ['ee', 'ㆤ'], ['ng', 'ㆭ'],
  ['a', 'ㄚ'], ['i', 'ㄧ'], ['u', 'ㄨ'], ['e', 'ㆤ'], ['o', 'ㄛ'], ['m', 'ㆬ'],
  ['p', 'ㆴ'], ['t', 'ㆵ'], ['k', 'ㆻ'], ['h', 'ㆷ'],
];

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
    if (!p) return null;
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

// ---- Normalising mixed input (Latin, diacritics, extended Bopomofo) ----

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
  'ㄍ':'k','ㄎ':'kh','ㄏ':'h','ㄪ':'v','ㄐ':'ts','ㄑ':'tsh','ㄒ':'s','ㄓ':'ts','ㄔ':'tsh',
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

// ---- Dictionary ----
// Columnar storage (issue #16): texts/readings in flat arrays, readings and
// keys interned, the key index stores entry numbers, and entry objects are
// materialised (and cached) only when a lookup actually touches them. The
// cmn dictionary (156k entries) previously built an object + keys array per
// entry: ~1.3s parse and >100MB heap on a phone-class CPU.
export class Dictionary {
  // columns: { texts, readings, src, keyStart, keyIds, keyTable, freq? }
  constructor(entries = [], columns = null) {
    this.textSet = null;
    this._textOrder = null;
    this._cache = new Map();
    if (columns) {
      Object.assign(this, columns);
    } else {
      this.texts = entries.map((e) => e.text);
      this.readings = entries.map((e) => e.reading);
      this.src = entries[0]?.src;
      const intern = new Map();
      this.keyTable = [];
      this.keyStart = new Int32Array(entries.length + 1);
      const ids = [];
      entries.forEach((e, i) => {
        this.keyStart[i] = ids.length;
        for (const k of e.keys) {
          let id = intern.get(k);
          if (id === undefined) { id = this.keyTable.length; intern.set(k, id); this.keyTable.push(k); }
          ids.push(id);
        }
      });
      this.keyStart[entries.length] = ids.length;
      this.keyIds = Int32Array.from(ids);
      this.freq = Float64Array.from(entries, (e) => e.f || 0);
    }
    if (!this.freq) this.freq = new Float64Array(this.texts.length);
    // key -> [entry numbers], in file order until applyFreq re-sorts.
    this._index = new Map();
    for (let i = 0; i < this.texts.length; i++) {
      for (let j = this.keyStart[i]; j < this.keyStart[i + 1]; j++) {
        const k = this.keyTable[this.keyIds[j]];
        let list = this._index.get(k);
        if (!list) this._index.set(k, (list = []));
        list.push(i);
      }
    }
    this.sortedKeys = [...this._index.keys()].sort();
    this.maxKey = Math.min(32, this.sortedKeys.reduce((m, k) => Math.max(m, k.length), 0));
    // Public index view: index.get(key) -> materialised entries (cached).
    const self = this;
    this.index = {
      get(key) {
        const list = self._index.get(key);
        return list ? list.map((i) => self.entry(i)) : undefined;
      },
      has: (key) => self._index.has(key),
    };
  }

  get size() { return this.texts.length; }

  // Materialise (once) the entry object for entry number i.
  entry(i) {
    let e = this._cache.get(i);
    if (!e) {
      const keys = [];
      for (let j = this.keyStart[i]; j < this.keyStart[i + 1]; j++) keys.push(this.keyTable[this.keyIds[j]]);
      e = { text: this.texts[i], reading: this.readings[i], src: this.src, keys, o: i };
      if (this.freq[i]) e.f = this.freq[i];
      this._cache.set(i, e);
    }
    return e;
  }

  // All entries materialised. Tools/tests only; runtime code must not call
  // this on a large dictionary (it defeats the columnar storage).
  get entries() {
    if (!this._all) this._all = this.texts.map((_, i) => this.entry(i));
    return this._all;
  }

  // `freq` maps headword -> corpus count; homophones then come out most frequent first.
  applyFreq(freq) {
    for (let i = 0; i < this.texts.length; i++) {
      const f = freq.get(this.texts[i]);
      if (f !== undefined) {
        this.freq[i] = f;
        const e = this._cache.get(i);
        if (e) e.f = f;
      }
    }
    const fr = this.freq;
    for (const list of this._index.values()) list.sort((a, b) => fr[b] - fr[a] || a - b);
  }

  // Entries whose text starts with `prefix` and is longer than it, most frequent first.
  continuations(prefix, limit = 24) {
    if (!this._textOrder) {
      this._textOrder = this.texts.map((_, i) => i)
        .sort((a, b) => (this.texts[a] < this.texts[b] ? -1 : this.texts[a] > this.texts[b] ? 1 : 0));
    }
    const list = this._textOrder;
    let lo = 0;
    let hi = list.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (this.texts[list[mid]] < prefix) lo = mid + 1; else hi = mid;
    }
    const out = [];
    for (let i = lo; i < list.length && this.texts[list[i]].startsWith(prefix); i++) {
      if (this.texts[list[i]] !== prefix) out.push(list[i]);
    }
    const fr = this.freq;
    return out.sort((a, b) => fr[b] - fr[a] || a - b).slice(0, limit).map((i) => this.entry(i));
  }

  // Exact key matches first (file order: short or frequent words first), then completions of the key,
  // nearest completion (shortest key, then file order) first.
  lookup(key, limit = 30) {
    if (!key) return [];
    const out = [...(this._index.get(key) || [])];
    if (out.length < limit) {
      const keys = this.sortedKeys;
      let lo = 0;
      let hi = keys.length;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (keys[mid] < key) lo = mid + 1; else hi = mid;
      }
      const near = [];
      for (let i = lo; i < keys.length && keys[i].startsWith(key) && near.length < 3000; i++) {
        if (keys[i] !== key) near.push(keys[i]);
      }
      const fr = this.freq;
      near.sort((a, b) => a.length - b.length
        || fr[this._index.get(b)[0]] - fr[this._index.get(a)[0]]
        || this._index.get(a)[0] - this._index.get(b)[0]);
      for (const k of near) out.push(...this._index.get(k));
    }
    return [...new Set(out)].slice(0, limit).map((i) => this.entry(i));
  }
}

// ---- Candidate generation ----

// With tone digits typed (tsiah8), put entries whose tone-marked reading matches exactly first.
function preferTone(hits, buffer) {
  const want = tlMarked(buffer).toLowerCase();
  const norm = (r) => r.toLowerCase().replace(/\s+/g, '-');
  return [...hits.filter((e) => norm(e.reading) === want), ...hits.filter((e) => norm(e.reading) !== want)];
}

// ---- Sentence inference ----

const LOG_TOTAL = Math.log(1e8);
const MIN_FREQ = 30; // headwords the corpus never saw still count as ordinary words
const SPACED = new Set(['eng', 'ind']); // languages whose sentences are written with spaces

// Splits a toneless key into dictionary words with the lowest total cost (a unigram language model:
// frequent words are cheap, each extra word costs). `prefer(text)` lowers the cost of words the user chose before.
// Returns { words: [entry], rest } where `rest` is an unfinished tail, or null if fewer than two words fit.
export function segment(key, dict, prefer = () => 0) {
  const n = key.length;
  if (n < 3 || n > 60 || !dict.maxKey) return null;
  const best = new Array(n + 1).fill(Infinity);
  const back = new Array(n + 1).fill(null);
  best[0] = 0;
  for (let i = 0; i < n; i++) {
    if (best[i] === Infinity) continue;
    for (let j = i + 1; j <= Math.min(n, i + dict.maxKey); j++) {
      const hits = dict.index.get(key.slice(i, j));
      if (!hits) continue;
      const e = hits[0];
      const cost = best[i] + LOG_TOTAL - Math.log(Math.max(e.f || 0, MIN_FREQ)) - prefer(e.text);
      if (cost < best[j]) { best[j] = cost; back[j] = [i, e]; }
    }
  }
  let end = n;
  while (end > 0 && best[end] === Infinity) end--;
  if (end === 0 || n - end > 8) return null;
  const words = [];
  for (let k = end; k > 0; k = back[k][0]) words.push(back[k][1]);
  words.reverse();
  return words.length >= 2 ? { words, rest: key.slice(end) } : null;
}

// Likely continuations of the text before the caret: compounds in the dictionaries that begin with its last
// 1-4 characters, longest context first, then by language priority and frequency.
export function predictNext(before, dicts, order = LANGS, limit = 8) {
  const chars = [...before];
  const out = [];
  const seen = new Set();
  for (let len = Math.min(4, chars.length); len >= 1 && out.length < limit; len--) {
    const prefix = chars.slice(-len).join('');
    if (!/\p{Script=Han}/u.test(prefix)) continue;
    for (const lang of order) {
      if (SPACED.has(lang) || !dicts[lang]) continue;
      for (const e of dicts[lang].continuations(prefix)) {
        const next = e.text.slice(prefix.length);
        if (seen.has(next)) continue;
        seen.add(next);
        out.push({ text: next, label: e.text, langs: [lang] });
        if (out.length >= limit) return out;
      }
    }
  }
  return out;
}

// English has so many short words that any letters split into some; keep only splits of common words.
const plausibleEnglish = ({ words, rest }) => !rest
  && words.every((e) => e.f >= 1e4 && (e.text.length > 1 || /^[ai]$/i.test(e.text)));

// Latin transcription of an entry: TL for Hokkien, the MOE romanisation for Hakka, pinyin for Mandarin.
export function latinOf(e, lang) {
  if (lang === 'cmn') return e.keys.find((k) => /^[a-z]+$/.test(k)) || e.text;
  if (lang === 'ind' || lang === 'eng') return e.text;
  return e.reading || e.text;
}

const PER_LANG = 6; // completions shown per language before the rest, so no language crowds out the others
const capitalise = (t) => t[0].toUpperCase() + t.slice(1);

// `order` is the user's language priority; hits from every language are shown, best-ranked first:
// the primary language's matches, other languages' exact matches, a few completions each, then the remainder.
// Edit-distance-1 variants of a Latin key (delete / transpose / replace /
// insert one letter). Bounded: ~54n index lookups for an n-letter key,
// n capped at 16, so it stays fast against the full dictionaries.
export function typoVariants(key) {
  const out = new Set();
  const abc = 'abcdefghijklmnopqrstuvwxyz';
  for (let i = 0; i < key.length; i++) {
    out.add(key.slice(0, i) + key.slice(i + 1)); // missing letter typed extra
    if (i + 1 < key.length) out.add(key.slice(0, i) + key[i + 1] + key[i] + key.slice(i + 2)); // transposed
    for (const c of abc) if (c !== key[i]) out.add(key.slice(0, i) + c + key.slice(i + 1)); // wrong letter
  }
  for (let i = 0; i <= key.length; i++) {
    for (const c of abc) out.add(key.slice(0, i) + c + key.slice(i)); // dropped letter
  }
  out.delete(key);
  return out;
}

// Correction candidates: exact dictionary hits for edit-distance-1 keys.
// Keys are toneless, so a wrong/omitted tone digit is already tolerated.
function typoCandidates(latin, dicts, order, existing, hakDialectId = 'sixian') {
  if (latin.length < 3 || latin.length > 16) return [];
  const found = new Map();
  for (const variant of typoVariants(latin)) {
    order.forEach((lang, rank) => {
      const dict = dicts[lang];
      if (!dict) return;
      for (const e of dict.index.get(variant) || []) {
        if (existing.has(e.text)) continue;
        const prev = found.get(e.text);
        const score = rank * 1e9 - (e.f || 0);
        if (!prev || score < prev.score) {
          found.set(e.text, {
            text: e.text, label: `校正 ${variant}`, langs: [lang],
            ...(lang === 'hak' ? { dialect: hakDialect(hakDialectId).name } : {}),
            src: e.src, latin: latinOf(e, lang), typo: true, score,
          });
        }
      }
    });
  }
  return [...found.values()].sort((a, b) => a.score - b.score).slice(0, 8)
    .map(({ score, ...c }) => c);
}

export function candidates(buffer, dicts, order = LANGS, limit = 40, prefer = () => 0, opts = {}) {
  if (!buffer) return [];
  const hakDialectId = hakDialect(opts.hakDialect).id;
  // Per typed tone symbol: did its syllable end in a checked coda?
  // (四縣 ˋ is 上聲 on舒聲 syllables but 陰入 after -b/-d/-g.)
  const checkedFlags = [];
  {
    let prev = '';
    for (const c of buffer) {
      if (TONE_SYMBOLS.includes(c)) checkedFlags.push('ㆴㆵㆻㆶ'.includes(prev));
      else prev = c;
    }
  }
  const merged = new Map();
  const add = (text, label, lang, src, latin) => {
    if ((lang === 'eng' || lang === 'ind') && /^[A-Z]/.test(buffer) && /^[a-z]/.test(text)) text = capitalise(text);
    let c = merged.get(text);
    if (!c) {
      c = { text, label, src, latin, langs: [], readings: [] };
      merged.set(text, c);
    }
    if (!c.langs.includes(lang)) c.langs.push(lang);
    const dialect = lang === 'hak' ? hakDialect(hakDialectId).name : '';
    if (latin && !c.readings.some((item) => item.lang === lang && item.reading === latin && item.dialect === dialect)) {
      c.readings.push({ lang, reading: latin, ...(dialect ? { dialect } : {}) });
    }
    if (lang === 'hak') c.dialect = dialect;
  };

  const bpmfOnly = STD_BPMF.test(buffer) && !/[a-z]/i.test(buffer);
  const latin = bpmfOnly ? '' : toLatinKey(buffer);
  const firstEx = [];
  const first = [];
  const exact = [];
  const sentences = [];
  const near = [];
  const rest = [];
  for (const lang of order) {
    const dict = dicts[lang];
    let hits = [];
    let keySet = null;
    let tones = [];
    if (!dict) hits = [];
    else if (bpmfOnly) {
      // 大千 mode: per-language TPS converters (docs/roman-tps-hanzi-correspondence.md).
      // 華語 by Bopomofo key; 臺/客 via syllable parser variants; 族語近似輔助.
      tones = [...buffer].filter((c) => TONE_SYMBOLS.includes(c));
      const variants = lang === 'cmn'
        ? [{ key: stripBpmfTone(buffer), tones }]
        : lang === 'ind'
          ? indApproxKeys(buffer).map((key) => ({ key, tones: [] }))
          : tpsToKeys(buffer, lang);
      if (!variants.length && lang !== 'ind') variants.push({ key: bpmfToLatinKey(buffer), tones });
      keySet = new Set(variants.map((v) => v.key));
      const seenHit = new Set();
      for (const v of variants) {
        for (const e of dict.lookup(v.key)) {
          if (!seenHit.has(e)) { seenHit.add(e); hits.push(e); }
        }
      }
      if (tones.length || opts.toneInput?.category === 'high-level') {
        hits = hits.map((e, i) => [e, i, toneScore(e, lang, tones, hakDialectId, checkedFlags, opts.toneInput)])
          .sort((a, b) => b[2] - a[2] || a[1] - b[1]).map(([e]) => e);
      }
    }
    else if (latin) hits = dict.lookup(latin);
    if (lang === 'nan' && /[1-9]/.test(buffer) && /^[A-Za-z0-9'-]+$/.test(buffer)) hits = preferTone(hits, buffer);
    // Hakka Latin tone-category digits (hag6-ga1): exact category in the
    // selected dialect first, mismatches demoted but never removed.
    if (lang === 'hak' && !bpmfOnly) {
      const td = hakToneDigits(buffer);
      if (td) {
        hits = hits.map((e, i) => [e, i, hakDigitScore(e, td.cats, hakDialectId)])
          .sort((a, b) => b[2] - a[2] || a[1] - b[1]).map(([e]) => e);
      }
    }
    const key = bpmfOnly ? [...(keySet || [])][0] : latin;
    const isExact = (e) => keySet ? e.keys.some((k) => keySet.has(k)) : e.keys.includes(key);
    const ex = hits.filter(isExact);
    const others = hits.filter((e) => !isExact(e));
    if (!bpmfOnly && !ex.length && dict && lang !== 'ind') {
      const seg = segment(latin, dict, prefer);
      if (seg && (lang !== 'eng' || plausibleEnglish(seg))) {
        const text = seg.words.map((e) => e.text).join(SPACED.has(lang) ? ' ' : '') + (seg.rest ? (SPACED.has(lang) ? ' ' : '') + seg.rest : '');
        const latinText = seg.words.map((e) => latinOf(e, lang)).join(' ') + (seg.rest ? ` ${seg.rest}` : '');
        sentences.push([{ text, reading: '整句', latin: latinText, src: dict.src }, lang]);
      }
    }
    if (lang === order[0]) {
      firstEx.push(...ex.map((e) => [e, lang]));
      first.push(...others.slice(0, PER_LANG).map((e) => [e, lang]));
      rest.push(...others.slice(PER_LANG).map((e) => [e, lang]));
      continue;
    }
    exact.push(...ex.map((e) => [e, lang]));
    near.push(...others.slice(0, PER_LANG).map((e) => [e, lang]));
    rest.push(...others.slice(PER_LANG).map((e) => [e, lang]));
  }
  // A whole-key dictionary match beats an inferred sentence; with none, the sentence leads.
  const anyExact = firstEx.length || exact.length;
  // Typed tones weight exact matches across languages (ㄋㄧˇ -> 你 first).
  const bufferTones = bpmfOnly ? [...buffer].filter((c) => TONE_SYMBOLS.includes(c)) : [];
  // Explicitly typed tone marks retain the existing cross-language comparison.
  // An implicit high-level event is ranked within each verified language profile
  // above; do not demote languages (e.g. Hakka) whose profile is not yet mapped.
  const exactAll = bufferTones.length
    ? [...firstEx, ...exact].map((x, i) => [x, i, toneScore(x[0], x[1], bufferTones, hakDialectId, checkedFlags)])
      .sort((a, b) => b[2] - a[2] || a[1] - b[1]).map(([x]) => x)
    : [...firstEx, ...exact];
  const ordered = anyExact
    ? (bpmfOnly
      ? [...exactAll, ...first, ...sentences, ...near, ...rest]
      : [...firstEx, ...first, ...exact, ...sentences, ...near, ...rest])
    : [...sentences, ...first, ...near, ...rest];
  for (const [e, lang] of ordered) add(e.text, e.reading, lang, e.src, e.latin ?? latinOf(e, lang));
  const dictList = [...merged.values()];
  // Context LM re-ranking (local, lightweight): personal bigram/trigram
  // counts + dictionary compound continuation (e.g. 台 + 灣 = 臺灣 in the
  // dictionary). Weights: trigram 3, bigram 2, compound 4 (log-count
  // scaled); language priority and original rank break ties, and typo
  // corrections stay after normal candidates.
  if (opts.context || opts.bigram || opts.trigram) {
    const bi = (opts.bigram && opts.context) ? (opts.bigram[opts.context] || {}) : {};
    const tri = (opts.trigram && opts.prev2) ? (opts.trigram[opts.prev2] || {}) : {};
    const bonus = (c) => {
      let b = 0;
      if (bi[c.text]) b += 2 * Math.log1p(bi[c.text]);
      if (tri[c.text]) b += 3 * Math.log1p(tri[c.text]);
      if (opts.context) {
        for (const lang of order) {
          const d = dicts[lang];
          if (!d || lang === 'eng' || lang === 'ind') continue;
          if (!d.textSet) d.textSet = new Set(d.texts);
          if (d.textSet.has(opts.context + c.text) || d.textSet.has(opts.context.replaceAll('台', '臺') + c.text)) { b += 4; break; }
        }
      }
      return b;
    };
    const scored = dictList.map((c, i) => [c, i, bonus(c)]);
    if (scored.some(([, , b]) => b > 0)) {
      scored.sort((a, b) => b[2] - a[2] || a[1] - b[1]);
      dictList.splice(0, dictList.length, ...scored.map(([c]) => c));
    }
  }
  const extras = [];
  if (/^[A-Za-z0-9'-]+$/.test(buffer)) {
    const tps = tlToTps(buffer);
    if (tps) extras.push({ text: tps, label: '方音符號', langs: [] });
    let marked = tlMarked(buffer);
    if (marked && /^[A-Z]/.test(buffer)) marked = marked[0].toUpperCase() + marked.slice(1);
    if (marked) extras.push({ text: marked, label: 'Tâi-lô', langs: [] });
  }
  const raw = { text: buffer, label: '原樣', langs: [] };
  const typoKey = bpmfOnly ? bpmfToLatinKey(buffer) : latin;
  const typo = (opts.typo !== false && typoKey)
    ? typoCandidates(typoKey, dicts, order, new Set(dictList.map((c) => c.text)), hakDialectId)
    : [];

  // Explicitly typed special characters (ㆠ, ⁿ, tone marks...) should commit as typed first.
  const explicit = /[^\x00-\x7F]/.test(buffer) && !bpmfOnly;
  // Corrections never replace the user's input: they follow normal
  // candidates, and only lead when there is no normal candidate at all.
  // Reserve room so corrections are actually reachable in the strip.
  const head = typo.length ? dictList.slice(0, Math.max(8, limit - typo.length - extras.length - 1)) : dictList;
  const all = explicit
    ? [raw, ...head, ...typo, ...extras]
    : dictList.length
      ? [...head, ...typo, ...extras, raw]
      : [...typo, ...extras, raw];
  const seen = new Set();
  return all.filter((c) => !seen.has(c.text) && seen.add(c.text)).slice(0, limit);
}
