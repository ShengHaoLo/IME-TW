import test from 'node:test';
import assert from 'node:assert/strict';
import { validateRawEntries, validateAll } from '../src/dict-validate.js';
import { NAN_RAW, HAK_RAW, CMN_RAW, OVERLAY_META } from '../data/dict.js';

test('overlay dictionary is structurally valid but honestly unreviewed', () => {
  const { errorCount, results } = validateAll([
    { mode: 'nan', raw: NAN_RAW, meta: OVERLAY_META },
    { mode: 'hak', raw: HAK_RAW, meta: OVERLAY_META },
    { mode: 'cmn', raw: CMN_RAW, meta: OVERLAY_META },
  ]);
  assert.equal(errorCount, 0);
  for (const r of results) {
    assert.equal(r.stats.reviewed, 0);
    assert.equal(r.stats.unreviewed, r.stats.total);
  }
  assert.equal(results[1].stats.noDialect, HAK_RAW.length);
  assert.ok(NAN_RAW.length > 0); // overlay supplies MOE-missing common words
});

test('missing review status is an error, not a silent pass', () => {
  const { errors } = validateRawEntries([['水', 'tsui2', 'src']], 'nan');
  assert.ok(errors.some((e) => e.message.includes('meta.status')));
});

test('reviewed requires reviewer and date', () => {
  const bad = validateRawEntries(
    [['水', 'tsui2', 'src', { status: 'reviewed' }]], 'nan');
  assert.ok(bad.errors.some((e) => e.message.includes('reviewedBy')));
  const good = validateRawEntries(
    [['水', 'tsui2', 'src', { status: 'reviewed', reviewedBy: 'A. Reviewer', reviewedAt: '2026-12-19' }]], 'nan');
  assert.equal(good.errors.length, 0);
  assert.equal(good.stats.reviewed, 1);
});

test('malformed readings are rejected per mode', () => {
  const meta = { status: 'seed-unreviewed' };
  assert.ok(validateRawEntries([['水', 'tsui6', 's', meta]], 'nan').errors.length); // no TL tone 6
  assert.ok(validateRawEntries([['水', 'xyz2', 's', meta]], 'nan').errors.length); // unconvertible
  assert.ok(validateRawEntries([['水', 'shui3', 's', meta]], 'cmn').errors.length); // not bopomofo
  assert.ok(validateRawEntries([['客', 'hag6', 's', meta]], 'hak').errors.length); // tone w/o dialect
  assert.ok(validateRawEntries(
    [['客', 'ga6', 's', { ...meta, dialect: 'sixian' }]], 'hak').errors.length); // 入聲 needs -b/-d/-g
  assert.equal(validateRawEntries(
    [['客', 'hag6', 's', { ...meta, dialect: 'sixian' }]], 'hak').errors.length, 0);
});

test('duplicates and empty fields are errors', () => {
  const meta = { status: 'seed-unreviewed' };
  const { errors } = validateRawEntries(
    [['水', 'tsui2', 's', meta], ['水', 'tsui2', 's', meta], ['', 'tsui2', 's', meta]], 'nan');
  assert.ok(errors.some((e) => e.message.includes('重複')));
  assert.ok(errors.some((e) => e.message.includes('不可為空')));
});
