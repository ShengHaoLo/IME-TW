import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validateConllu } from '../tools/validate-conllu.mjs';

const valid = readFileSync(new URL('../fixtures/syntax/mandarin-synthetic.conllu', import.meta.url), 'utf8');

test('accepts project-authored synthetic Mandarin dependency tree', () => {
  const result = validateConllu(valid);
  assert.deepEqual(result.errors, []);
  assert.equal(result.sentences, 1);
  assert.equal(result.tokens, 4);
});

test('rejects rows that do not have ten columns', () => {
  const result = validateConllu('1\t我\t我\tPRON\t_\tPerson=1\t0\troot\t_\n');
  assert.ok(result.errors.some((e) => e.message.includes('expected 10')));
});

test('rejects non-consecutive integer token IDs', () => {
  const source = valid.replace('3\t臺灣', '5\t臺灣');
  assert.ok(validateConllu(source).errors.some((e) => e.message.includes('consecutive')));
});

test('rejects a missing HEAD target', () => {
  const source = valid.replace('2\tobj', '9\tobj');
  assert.ok(validateConllu(source).errors.some((e) => e.message.includes('missing integer token')));
});

test('rejects multiple roots', () => {
  const source = valid.replace('3\t臺灣\t臺灣\tPROPN\t_\t_\t2\tobj', '3\t臺灣\t臺灣\tPROPN\t_\t_\t0\troot');
  assert.ok(validateConllu(source).errors.some((e) => e.message.includes('exactly one root')));
});

test('rejects dependency cycles', () => {
  const source = valid.replace('2\t愛\t愛\tVERB\t_\t_\t0\troot', '2\t愛\t愛\tVERB\t_\t_\t3\tdep')
    .replace('3\t臺灣\t臺灣\tPROPN\t_\t_\t2\tobj', '3\t臺灣\t臺灣\tPROPN\t_\t_\t2\tdep');
  assert.ok(validateConllu(source).errors.some((e) => e.message.includes('cycle')));
});

test('rejects root relation with nonzero HEAD', () => {
  const source = valid.replace('2\t愛\t愛\tVERB\t_\t_\t0\troot', '2\t愛\t愛\tVERB\t_\t_\t1\troot');
  assert.ok(validateConllu(source).errors.some((e) => e.message.includes('DEPREL=root must use HEAD=0')));
});

test('accepts CRLF line endings', () => {
  assert.deepEqual(validateConllu(valid.replace(/\n/g, '\r\n')).errors, []);
});

const multiwordFixture = [
  '# sent_id = synthetic-mwt-001',
  '1-2\\t我們\\t_\\t_\\t_\\t_\\t_\\t_\\t_\\t_',
  '1\\t我\\t我\\tPRON\\t_\\t_\\t3\\tnsubj\\t_\\t_',
  '2\\t們\\t們\\tPART\\t_\\t_\\t1\\tfixed\\t_\\t_',
  '3\\t來\\t來\\tVERB\\t_\\t_\\t0\\troot\\t_\\t_',
  '',
  ''
].join('\\n');

test('accepts a valid multiword-token range before its component words', () => {
  const result = validateConllu(multiwordFixture);
  assert.deepEqual(result.errors, []);
  assert.equal(result.tokens, 3);
});

test('rejects overlapping multiword-token ranges', () => {
  const source = multiwordFixture.replace(
    '1\\t我\\t我',
    '2-3\\t我們來\\t_\\t_\\t_\\t_\\t_\\t_\\t_\\t_\\n1\\t我\\t我'
  );
  assert.ok(validateConllu(source).errors.some((e) => e.message.includes('must not overlap')));
});

test('accepts an empty node with enhanced dependencies and underscore basic syntax fields', () => {
  const source = valid.replace(
    '3\\t臺灣\\t臺灣',
    '2.1\\t_\\t_\\t_\\t_\\t_\\t_\\t_\\t2:dep\\t_\\n3\\t臺灣\\t臺灣'
  );
  assert.deepEqual(validateConllu(source).errors, []);
});

test('rejects empty nodes without enhanced dependencies', () => {
  const source = valid.replace(
    '3\\t臺灣\\t臺灣',
    '2.1\\t_\\t_\\t_\\t_\\t_\\t_\\t_\\t_\\t_\\n3\\t臺灣\\t臺灣'
  );
  assert.ok(validateConllu(source).errors.some((e) => e.message.includes('empty node DEPS')));
});

test('rejects gaps in empty-node numbering', () => {
  const source = valid.replace(
    '4\\t。\\t。',
    '2.2\\t_\\t_\\t_\\t_\\t_\\t_\\t_\\t2:dep\\t_\\n3\\t臺灣\\t臺灣'
  );
  assert.ok(validateConllu(source).errors.some((e) => e.message.includes('sequence starting at 1')));
});
