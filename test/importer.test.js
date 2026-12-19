import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseDelimited, rowsToEntries, toDictModule } from '../src/importer.js';

const fixture = readFileSync(new URL('./fixtures/moe-sample.csv', import.meta.url), 'utf8');
const opts = { mode: 'nan', source: 'MOE 臺灣閩南語常用詞辭典', licence: 'fixture-only' };

test('CSV parsing: quotes, commas inside fields, BOM, CRLF', () => {
  const rows = parseDelimited('\uFEFF詞目,讀音,備註\r\n"水, 清",tsui2,"a""b"\r\n人,lang5,\r\n');
  assert.deepEqual(rows[0], ['詞目', '讀音', '備註']);
  assert.deepEqual(rows[1], ['水, 清', 'tsui2', 'a"b']);
  assert.equal(rows.length, 3);
});

test('TSV is auto-detected', () => {
  assert.deepEqual(parseDelimited('詞目\t讀音\n水\ttsui2\n')[1], ['水', 'tsui2']);
});

test('unclosed quote throws instead of guessing', () => {
  assert.throws(() => parseDelimited('詞目,讀音\n"水,tsui2\n'), /引號未閉合/);
});

test('fixture import: valid rows stamped imported-unreviewed, bad rows rejected with reasons', () => {
  const { entries, rejected } = rowsToEntries(parseDelimited(fixture), opts);
  assert.deepEqual(entries.map((e) => e[0]), ['水', '人', '臺灣']);
  for (const e of entries) {
    assert.equal(e[3].status, 'imported-unreviewed');
    assert.equal(e[3].licence, 'fixture-only');
  }
  // duplicate, empty reading, invalid TL tone 6
  assert.equal(rejected.length, 3);
  assert.ok(rejected.some((r) => r.reason.includes('重複')));
  assert.ok(rejected.some((r) => r.reason.includes('為空')));
});

test('import refuses missing source/licence and unknown headers', () => {
  assert.throws(() => rowsToEntries(parseDelimited(fixture), { mode: 'nan' }), /來源.*授權/);
  assert.throws(
    () => rowsToEntries(parseDelimited('foo,bar\n水,tsui2\n'), opts), /找不到詞\/讀音欄位/);
  // explicit column names work
  const { entries } = rowsToEntries(
    parseDelimited('foo,bar\n水,tsui2\n'), { ...opts, textCol: 'foo', readingCol: 'bar' });
  assert.equal(entries.length, 1);
});

test('Hakka import carries dialect into meta', () => {
  const { entries, rejected } = rowsToEntries(
    parseDelimited('詞目,讀音\n客,hag6\n家,ga1\n'),
    { mode: 'hak', source: 'MOE 臺灣客家語常用詞辭典', licence: 'fixture-only', dialect: 'sixian' });
  assert.equal(rejected.length, 0);
  assert.equal(entries[0][3].dialect, 'sixian');
});

test('generated module is valid JS with provenance header', async () => {
  const { entries } = rowsToEntries(parseDelimited(fixture), opts);
  const text = toDictModule(entries, opts);
  assert.match(text, /imported-unreviewed/);
  assert.match(text, /Licence: fixture-only/);
  const mod = await import(`data:text/javascript,${encodeURIComponent(text)}`);
  assert.equal(mod.IMPORTED_RAW.length, entries.length);
  assert.deepEqual(mod.IMPORTED_RAW[0].slice(0, 2), ['水', 'tsui2']);
});

test('MOE tone-marked TL readings normalise to tone digits', async () => {
  const { normalizeNanReading } = await import('../src/importer.js');
  assert.equal(normalizeNanReading('tsia̍h'), 'tsiah8');
  assert.equal(normalizeNanReading('tâi-uân'), 'tai5-uan5');
  assert.equal(normalizeNanReading('tsuí'), 'tsui2');
  assert.equal(normalizeNanReading('kôo'), 'koo5');
  const { entries, rejected } = rowsToEntries(
    parseDelimited('詞目,音讀\n食,tsia̍h\n臺灣,tâi-uân\n'), opts);
  assert.equal(rejected.length, 0);
  assert.deepEqual(entries.map((e) => e[1]), ['tsiah8', 'tai5-uan5']);
});

test('Hakka tone-mark readings (MOE form) validate and import', () => {
  const { entries, rejected } = rowsToEntries(
    parseDelimited('詞目,讀音\n客家,hagˋ-gaˊ\n'),
    { mode: 'hak', source: 'MOE 臺灣客家語常用詞辭典', licence: 'fixture-only', dialect: 'sixian' });
  assert.equal(rejected.length, 0);
  assert.equal(entries[0][1], 'hagˋ-gaˊ');
});
