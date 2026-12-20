// Input engine: script conversion + dictionary lookup. No DOM access, so it is testable in Node.
import { tpsToKeys, toneScore, indApproxKeys, TONE_SYMBOLS } from './tps.js';
import { rankCandidatesWithLinguistics } from './linguistic-ranking.js';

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

// ---- Dictionary ----

export class Dictionary {
  constructor(entries) {
    this.index = new Map();
    this.entries = entries;
    this.textList = null;
    this.textSet = null;
    entries.forEach((e, i) => { e.o = i; });
    for (const e of entries) {
      for (const k of e.keys) {
        if (!this.index.has(k)) this.index.set(k, []);
        this.index.get(k).push(e);
      }
    }
    this.sortedKeys = [...this.index.keys()].sort();
    this.maxKey = Math.min(32, this.sortedKeys.reduce((m, k) => Math.max(m, k.length), 0));
  }

  // `freq` maps headword -> corpus count; homophones then come out most frequent first.
  applyFreq(freq) {
    for (const e of this.entries) {
      const f = freq.get(e.text);
      if (f !== undefined) e.f = f;
    }
    for (const list of this.index.values()) list.sort((a, b) => (b.f || 0) - (a.f || 0) || a.o - b.o);
  }

  // Entries whose text starts with `prefix` and is longer than it, most frequent first.
  continuations(prefix, limit = 24) {
    if (!this.textList) this.textList = [...this.entries].sort((a, b) => (a.text < b.text ? -1 : a.text > b.text ? 1 : 0));
    const list = this.textList;
    let lo = 0;
    let hi = list.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (list[mid].text < prefix) lo = mid + 1; else hi = mid;
    }
    const out = [];
    for (let i = lo; i < list.length && list[i].text.startsWith(prefix); i++) {
      if (list[i].text !== prefix) out.push(list[i]);
    }
    return out.sort((a, b) => (b.f || 0) - (a.f || 0) || a.o - b.o).slice(0, limit);
  }

  // Exact key matches first (file order: short or frequent words first), then completions of the key,
  // nearest completion (shortest key, then file order) first.
  lookup(key, limit = 30) {
    if (!key) return [];
    const out = [...(this.index.get(key) || [])];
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
      near.sort((a, b) => a.length - b.length || (this.index.get(b)[0].f || 0) - (this.index.get(a)[0].f || 0) || this.index.get(a)[0].o - this.index.get(b)[0].o);
      for (const k of near) out.push(...this.index.get(k));
    }
    return [...new Set(out)].slice(0, limit);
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
function typoCandidates(latin, dicts, order, existing) {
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
  const merged = new Map();
  const add = (text, label, lang, src, latin) => {
    if ((lang === 'eng' || lang === 'ind') && /^[A-Z]/.test(buffer) && /^[a-z]/.test(text)) text = capitalise(text);
    let c = merged.get(text);
    if (!c) {
      c = { text, label, src, latin, langs: [] };
      merged.set(text, c);
    }
    if (!c.langs.includes(lang)) c.langs.push(lang);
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
      if (tones.length) {
        hits = hits.map((e, i) => [e, i, toneScore(e, lang, tones)])
          .sort((a, b) => b[2] - a[2] || a[1] - b[1]).map(([e]) => e);
      }
    }
    else if (latin) hits = dict.lookup(latin);
    if (lang === 'nan' && /[1-9]/.test(buffer) && /^[A-Za-z0-9'-]+$/.test(buffer)) hits = preferTone(hits, buffer);
    const key = bpmfOnly ? [...(keySet || [])][0] : latin;
    const isExact = (e) => keySet ? e.keys.some((k) => keySet.has(k)) : e.keys.includes(key);
    const ex = hits.filter(isExact);
    const others = hits.filter((e) => !isExact(e));
    if (!bpmfOnly && !ex.length && dict && lang !== 'ind') {
      const seg = segment(latin, dict, prefer);
      if (seg && (lang !== 'eng' || plausibleEnglish(seg))) {
        const text = seg.words.map((e) => e.text).join(SPACED.has(lang) ? ' ' : '') + (seg.rest ? (SPACED.has(lang) ? ' ' : '') + seg.rest : '');
        const latinText = seg.words.map((e) => latinOf(e, lang)).join(' ') + (seg.rest ? ` ${seg.rest}` : '');
        sentences.push([{ text, reading: '整句', latin: latinText, src: dict.entries[0]?.src }, lang]);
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
  const exactAll = bufferTones.length
    ? [...firstEx, ...exact].map((x, i) => [x, i, toneScore(x[0], x[1], bufferTones)])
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
          if (!d.textSet) d.textSet = new Set(d.entries.map((e) => e.text));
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
  // Optional source-backed syntax/semantic ranking; absent by default and neutral for unknown data.
  if (opts.linguisticRanking) {
    const ranked = rankCandidatesWithLinguistics(dictList, opts.linguisticRanking);
    dictList.splice(0, dictList.length, ...ranked);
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
    ? typoCandidates(typoKey, dicts, order, new Set(dictList.map((c) => c.text)))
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
