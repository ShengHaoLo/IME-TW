import test from 'node:test';
import assert from 'node:assert/strict';
import { validateTsvContent } from '../tools/validate-live.mjs';

test('validates English word list as a one-column dictionary', () => {
  assert.deepEqual(validateTsvContent('eng.tsv', 'hello\\nworld\\n'), { errors: [], rows: 2 });
});

test('validates Indigenous gloss dictionaries as two-column TSV', () => {
  assert.deepEqual(validateTsvContent('ind/ami.tsv', 'i\\t在；正在\\nho\\t還(尚未)\\n'), { errors: [], rows: 2 });
});

test('validates romanization dictionaries as three-column TSV', () => {
  assert.deepEqual(validateTsvContent('nan.tsv', '㔂\\tlân\\tlan\\n'), { errors: [], rows: 1 });
});

test('validates frequency counts as positive numbers', () => {
  assert.deepEqual(validateTsvContent('freq.tsv', '了\\t883634\\n'), { errors: [], rows: 1 });
  assert.equal(validateTsvContent('freq.tsv', '了\\t0\\n').errors.length, 1);
});

test('rejects missing columns, empty fields, duplicate keys, and CR line endings', () => {
  assert.equal(validateTsvContent('nan.tsv', '㔂\\tlân\\n').errors.length, 1);
  assert.equal(validateTsvContent('eng.tsv', 'hello\\tworld\\n').errors.length, 1);
  assert.equal(validateTsvContent('eng.tsv', 'hello\\nhello\\n').errors.length, 1);
  assert.equal(validateTsvContent('ind/ami.tsv', 'i\\t\\n').errors.length, 1);
  assert.equal(validateTsvContent('nan.tsv', '㔂\\tlân\\tlan\\r\\n').errors.length, 1);
});

test('rejects zero-byte, whitespace-only, and zero-valid-record datasets by default', () => {
  assert.match(validateTsvContent('ind/trv.tsv', '').errors[0], /empty dataset/);
  assert.match(validateTsvContent('ind/trv.tsv', '  \\n').errors[0], /empty dataset/);
  assert.match(validateTsvContent('ind/trv.tsv', '\\t\\n').errors[0], /empty dataset/);
});

test('allows an intentionally empty dataset only when explicitly opted in', () => {
  assert.deepEqual(validateTsvContent('ind/example.tsv', '', { allowEmpty: true }), { errors: [], rows: 0 });
});
