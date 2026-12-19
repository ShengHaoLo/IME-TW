// Runtime indexing for the imported MOE datasets (data/moe/*.js).
//
// The data files reproduce MOE headwords/readings verbatim under
// CC BY-ND 3.0 TW (see docs/DATA.md). Everything here is a technical
// transformation done at runtime — tone marks to tone digits, variant
// splitting, prefix keys — so no modified copy of the data is shipped.
// Entries are stamped imported-unreviewed until a native speaker reviews
// them (issue #4); corrections belong in the overlay (data/dict.js).

import { Dictionary, stripBpmfTone } from './engine.js';
import { normalizeNanReading } from './importer.js';
import { hakkaDialect } from './hakka.js';

export const MOE_STATUS = 'imported-unreviewed';

// Which data file a mode/dialect needs. Mandarin is sharded by the first
// Zhuyin symbol typed, so a phone never parses all 162k entries.
export function moeDataPath(mode, { hakDialect = 'sixian', buffer = '' } = {}) {
  if (mode === 'nan') return '../data/moe/nan.js';
  if (mode === 'hak') return `../data/moe/hak-${hakDialect}.js`;
  if (mode === 'cmn') {
    const first = [...stripBpmfTone(buffer)][0];
    return first ? `../data/moe/cmn-${first.codePointAt(0).toString(16)}.js` : null;
  }
  return null;
}

export function parseRows(rowsText) {
  if (!rowsText) return [];
  return rowsText.split('\n').map((line) => line.split('\t'));
}

const letters = (s) => s.toLowerCase().replace(/[^a-z]/g, '');

// --- 臺語: reading is Tâi-lô with tone marks; "/" separates variants,
// 【文】/【白】 prefixes annotate literary/colloquial readings. ---
export function nanEntries(rows, meta) {
  const out = [];
  for (const [text, reading] of rows) {
    // 【替】etc. are editorial annotations on the headword, not part of the
    // word a user wants to insert; the verbatim text stays in the data file.
    const display = text.replace(/【[^】]*】/g, '');
    for (const variant of reading.split('/')) {
      const digits = normalizeNanReading(variant.trim().toLowerCase());
      const key = letters(digits);
      if (!display || !key) continue;
      out.push({
        text: display, reading: variant.trim(), key,
        toneDigits: digits.replace(/[^0-9]/g, ''),
        src: meta.dictionary, status: MOE_STATUS,
      });
    }
  }
  return out;
}

// --- 客語: reading syllables carry 調值 numbers, e.g. "hag2 ga24";
// segments separated by fullwidth space are 文/白/又讀/合音 variants. ---
// Any Chinese annotation before the first latin letter is a segment label.
const HAK_SEGMENT_PREFIX = /^[^a-z]+(?=[a-z])/;

export function hakkaToneCategory(dialectId, value) {
  const dialect = hakkaDialect(dialectId);
  if (!dialect) return null;
  for (const [category, tone] of Object.entries(dialect.tones)) {
    if (tone.value === String(value)) return category;
  }
  return null;
}

const CATEGORY_DIGIT = {
  yinping: '1', yangping: '2', shang: '3', yinqu: '4', yangqu: '5',
  qu: '4', yinru: '6', yangru: '7', chaoyinping: '8',
};

// "hag2 ga24" （四縣） -> { marked: 'hagˋ-gaˊ', toneDigits: '61' } or null.
export function hakkaMarkedFromValues(reading, dialectId) {
  const dialect = hakkaDialect(dialectId);
  if (!dialect) return null;
  // Source quirks: punctuation inside proverb readings, and tone values
  // sometimes separated from their syllable by a space ("en 53").
  const cleaned = reading.replace(/[，。；：、－—-]/g, ' ')
    .replace(/([a-z])\s+(\d)/g, '$1$2');
  const marked = [];
  let toneDigits = '';
  for (const syl of cleaned.trim().split(/\s+/)) {
    const m = /^([a-z]+)(\d+)$/.exec(syl);
    if (!m) return null;
    const category = hakkaToneCategory(dialectId, m[2]);
    if (!category) return null;
    marked.push(m[1] + dialect.tones[category].mark);
    toneDigits += CATEGORY_DIGIT[category];
  }
  return { marked: marked.join('-'), toneDigits };
}

export function hakEntries(rows, meta) {
  const dialectId = meta.dialect;
  const out = [];
  for (const [text, reading] of rows) {
    for (const segment of reading.split(/[\u3000;；]/)) {
      const cleaned = segment.trim().replace(HAK_SEGMENT_PREFIX, '').trim();
      const parsed = hakkaMarkedFromValues(cleaned, dialectId);
      if (parsed) {
        out.push({
          text, reading: parsed.marked, key: letters(cleaned),
          toneDigits: parsed.toneDigits, dialect: dialectId,
          src: meta.dictionary, status: MOE_STATUS,
        });
      } else if (letters(cleaned)) {
        // Unparseable tone values in the source: still index tonelessly
        // rather than dropping the headword entirely.
        out.push({
          text, reading: cleaned.replace(/\d+/g, '').replace(/\s+/g, '-'),
          key: letters(cleaned), toneDigits: '', dialect: dialectId,
          src: meta.dictionary, status: MOE_STATUS,
        });
      }
    }
  }
  return out;
}

// --- 華語: reading is 注音一式； extra column is 變體注音 (also indexed). ---
export function cmnEntries(rows, meta) {
  const out = [];
  for (const [text, reading, variant] of rows) {
    for (const r of [reading, variant]) {
      if (!r) continue;
      // MOE separates syllables with spaces (ㄊㄞˊ ㄨㄢ); users type none.
      const compact = r.replace(/\s+/g, '');
      const key = stripBpmfTone(compact);
      if (!text || !key) continue;
      out.push({
        text, reading: compact, key, src: meta.dictionary, status: MOE_STATUS,
      });
    }
  }
  return out;
}

const BUILDERS = { nan: nanEntries, hak: hakEntries, cmn: cmnEntries };

// Build a Dictionary from a loaded data module ({ META, ROWS }), with
// overlay entries (data/dict.js, our own corrections) ranked first.
export function moeDictionary(module, overlayEntries = []) {
  const rows = parseRows(module.ROWS);
  const entries = BUILDERS[module.META.mode](rows, module.META);
  return new Dictionary([...overlayEntries, ...entries]);
}
