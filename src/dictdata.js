// Loads the generated data/*.tsv files (see tools/build-dict.mjs) into Dictionary instances.
import { Dictionary, stripBpmfTone, toLatinKey } from './engine.js';

export const SOURCES = {
  nan: '教育部《臺灣閩南語常用詞辭典》',
  hak: '教育部《臺灣客家語常用詞辭典》',
  cmn: '教育部《重編國語辭典修訂本》',
  ind: '原住民族語言研究發展基金會《族語E樂園》學習詞表',
  eng: 'FrequencyWords (OpenSubtitles) 英語常用字',
};

// Row: text <TAB> reading <TAB> comma-separated keys. Mandarin also gets its bopomofo key.
// Indigenous and English rows have no keys column: the key is the word itself folded to plain letters.
// Parsed straight into columnar storage (issue #16): no per-entry objects,
// readings/keys interned. The TSV source data itself is kept verbatim (ND).
function makeBuilder(lang) {
  const texts = [];
  const readings = [];
  const readingIntern = new Map();
  const keyIntern = new Map();
  const keyTable = [];
  const keyStart = [0];
  const keyIds = [];
  const freq = [];
  const internKey = (k) => {
    let id = keyIntern.get(k);
    if (id === undefined) { id = keyTable.length; keyIntern.set(k, id); keyTable.push(k); }
    keyIds.push(id);
  };
  return {
    add(line) {
      const t1 = line.indexOf('\t');
      const text = t1 < 0 ? line : line.slice(0, t1);
      let reading = '';
      let keys = '';
      if (t1 >= 0) {
        const t2 = line.indexOf('\t', t1 + 1);
        reading = t2 < 0 ? line.slice(t1 + 1) : line.slice(t1 + 1, t2);
        if (t2 >= 0) keys = line.slice(t2 + 1);
      }
      // Overlay correction (ND data kept verbatim): source lists 台 as ㄊㄞ
      // with no tone, burying it under tone weighting for ㄊㄞˊ (rank 32);
      // MOE reading is ㄊㄞˊ. Also fixed in tools/build-dict.mjs.
      if (lang === 'cmn' && text === '台' && reading === 'ㄊㄞ') reading = 'ㄊㄞˊ';
      texts.push(text);
      let r = readingIntern.get(reading);
      if (r === undefined) { readingIntern.set(reading, reading); r = reading; }
      readings.push(r);
      if (keys) for (const k of keys.split(',')) internKey(k);
      if (lang === 'cmn') internKey(stripBpmfTone(reading));
      if (lang === 'ind' || lang === 'eng') internKey(toLatinKey(text));
      keyStart.push(keyIds.length);
      if (lang === 'eng') freq.push(Math.round(5e7 / (texts.length + 9))); // word list is in frequency order
    },
    build() {
      return new Dictionary([], {
    texts,
    readings,
    src: SOURCES[lang],
    keyTable,
    keyStart: Int32Array.from(keyStart),
    keyIds: Int32Array.from(keyIds),
        freq: lang === 'eng' ? Float64Array.from(freq) : undefined,
      });
    },
  };
}

export function parseTsv(tsv, lang) {
  const b = makeBuilder(lang);
  for (const line of tsv.split('\n')) if (line) b.add(line);
  return b.build();
}

// Chunked variant for the large cmn dictionary: yields to the event loop
// every batch so keyboard open / other dictionaries are not blocked behind
// one ~600ms parse on the main thread (issue #16).
export async function parseTsvChunked(tsv, lang, batch = 20000) {
  const b = makeBuilder(lang);
  let pos = 0;
  let count = 0;
  while (pos < tsv.length) {
    let end = tsv.indexOf('\n', pos);
    if (end < 0) end = tsv.length;
    if (end > pos) b.add(tsv.slice(pos, end));
    pos = end + 1;
    if (++count >= batch) {
      count = 0;
      await new Promise((r) => setTimeout(r, 0));
    }
  }
  return b.build();
}

// `file` is the path under data/ without extension: 'nan', 'ind/ami', ...
export async function loadDictionary(lang, file = lang, base = '../data/') {
  const url = new URL(`${base}${file}.tsv`, import.meta.url);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${file}: HTTP ${res.status}`);
  const tsv = await res.text();
  return file === 'cmn' ? parseTsvChunked(tsv, lang) : parseTsv(tsv, lang);
}

// data/freq.tsv: Han headword <TAB> corpus count.
export async function loadFrequencies(base = '../data/') {
  const res = await fetch(new URL(`${base}freq.tsv`, import.meta.url));
  if (!res.ok) throw new Error(`freq: HTTP ${res.status}`);
  return parseFreq(await res.text());
}

export function parseFreq(tsv) {
  const map = new Map();
  for (const line of tsv.split('\n')) {
    const [text, n] = line.split('\t');
    if (text && n) map.set(text, Number(n));
  }
  return map;
}
