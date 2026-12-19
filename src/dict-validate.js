// Dictionary validation: structural checks + provenance/review status.
//
// This does NOT verify readings against the MOE dictionaries (that is human
// review work, tracked in issue #2). It guarantees every entry is well-formed
// for its mode, carries a source, and honestly declares whether it has been
// reviewed, so unreviewed data can never silently pass as authoritative.

import { tlToTps } from './engine.js';
import { hakMarked, hakkaDialect } from './hakka.js';

export const REVIEW_STATUSES = ['seed-unreviewed', 'imported-unreviewed', 'reviewed'];
export const isReviewed = (meta) => meta?.status === 'reviewed';

const TL_TONES = /^[a-z]+[1234578]$/; // TL has no tone 6 (merged) or 9
const HAK_SYLLABLE = /^[a-z]+(?:[1-8]|[ˊˇˋ^+])?$/; // tone digit or MOE tone mark
const BPMF_READING = /^[ㄅ-ㄩˇˋˊ˙]+$/;

function checkReading(mode, reading, meta) {
  const problems = [];
  if (mode === 'nan') {
    for (const syl of reading.split('-')) {
      if (!TL_TONES.test(syl)) problems.push(`臺語音節「${syl}」格式錯誤（需小寫臺羅＋聲調數字 1-5/7/8）`);
    }
    if (!problems.length && tlToTps(reading) === null) {
      problems.push(`臺語讀音「${reading}」無法轉換為方音符號`);
    }
  } else if (mode === 'hak') {
    const syls = reading.split('-');
    for (const syl of syls) {
      if (!HAK_SYLLABLE.test(syl)) problems.push(`客語音節「${syl}」格式錯誤（需小寫拼音＋可選聲調類別數字 1-8）`);
    }
    // Tone digits are only meaningful against a declared dialect.
    if (!problems.length && /\d/.test(reading)) {
      if (!meta?.dialect) problems.push('客語讀音含聲調數字但未標示腔調 (meta.dialect)');
      else if (hakMarked(reading, meta.dialect, { strictChecked: true }) === null) {
        problems.push(`客語讀音「${reading}」在${hakkaDialect(meta.dialect)?.name || meta.dialect}不成立（聲調類別或入聲韻尾 -b/-d/-g 有誤）`);
      }
    }
  } else if (mode === 'cmn') {
    if (!BPMF_READING.test(reading) || !/[ㄅ-ㄩ]/.test(reading)) {
      problems.push(`華語讀音「${reading}」應為注音符號加聲調符號`);
    }
  } else {
    problems.push(`未知模式「${mode}」`);
  }
  return problems;
}

// raw rows: [text, reading, source, meta?]. defaultMeta applies to rows
// without their own meta (e.g. the whole seed set is seed-unreviewed).
export function validateRawEntries(raw, mode, defaultMeta = {}) {
  const errors = [];
  const warnings = [];
  const stats = { total: raw.length, reviewed: 0, unreviewed: 0, noDialect: 0, polyphonic: 0 };
  const seenPair = new Set();
  const seenText = new Map();

  raw.forEach((row, index) => {
    const at = (message) => ({ index, text: Array.isArray(row) ? row[0] : undefined, message });
    if (!Array.isArray(row) || row.length < 3 || row.length > 4) {
      errors.push(at('資料列格式應為 [詞, 讀音, 來源, meta?]'));
      return;
    }
    const [text, reading, source, rowMeta] = row;
    const meta = { ...defaultMeta, ...(rowMeta || {}) };
    for (const [field, value] of [['詞', text], ['讀音', reading], ['來源', source]]) {
      if (typeof value !== 'string' || !value.trim()) errors.push(at(`${field}不可為空`));
    }
    if (typeof text !== 'string' || typeof reading !== 'string') return;

    if (!REVIEW_STATUSES.includes(meta.status)) {
      errors.push(at(`審查狀態 meta.status 必須是 ${REVIEW_STATUSES.join(' / ')} 之一，目前為「${meta.status ?? '(未標示)'}」`));
    } else if (meta.status === 'reviewed') {
      stats.reviewed += 1;
      if (!meta.reviewedBy || !/^\d{4}-\d{2}-\d{2}$/.test(meta.reviewedAt || '')) {
        errors.push(at('標示 reviewed 必須附 reviewedBy 與 reviewedAt (YYYY-MM-DD)'));
      }
    } else {
      stats.unreviewed += 1;
    }
    if (mode === 'hak' && !meta.dialect) stats.noDialect += 1;
    if (meta.dialect && mode === 'hak' && !hakkaDialect(meta.dialect)) {
      errors.push(at(`未知客語腔調「${meta.dialect}」`));
    }

    const pair = `${text}\u0000${reading}`;
    if (seenPair.has(pair)) errors.push(at(`重複條目：${text} / ${reading}`));
    seenPair.add(pair);
    if (seenText.has(text) && seenText.get(text) !== reading) stats.polyphonic += 1;
    seenText.set(text, reading);

    for (const p of checkReading(mode, reading, meta)) errors.push(at(p));

    if (mode === 'nan' && reading.split('-').length !== [...text].length) {
      warnings.push(at(`音節數與字數不一致：${text} / ${reading}（可能是合音或漏標，請人工確認）`));
    }
  });

  return { errors, warnings, stats };
}

export function validateAll(sets) {
  // sets: [{ mode, raw, meta }]
  const results = sets.map(({ mode, raw, meta }) => ({ mode, ...validateRawEntries(raw, mode, meta) }));
  return {
    results,
    errorCount: results.reduce((n, r) => n + r.errors.length, 0),
    warningCount: results.reduce((n, r) => n + r.warnings.length, 0),
  };
}
