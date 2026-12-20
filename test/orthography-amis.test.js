import test from 'node:test';
import assert from 'node:assert/strict';
import { amisProfile, validateAmisWord } from '../tools/validate-orthography.mjs';

test('Amis profile pins the official 2024 source and transition period', () => {
  assert.equal(amisProfile.standardVersion, '2024-10-21');
  assert.equal(amisProfile.transitionPeriodYears, 3);
  assert.match(amisProfile.source.url, /cip\.gov\.tw/);
});

test('general profile accepts the published common-form letters and long marker', () => {
  for (const word of ['tadenga:lay', 'iti:raw', 'inaci:la', 'fao', 'ngar']) {
    assert.deepEqual(validateAmisWord(word, 'general'), []);
  }
});

test('legacy z is a warning rather than an automatic hard failure', () => {
  const findings = validateAmisWord('zama', 'general');
  assert.equal(findings.length, 1);
  assert.equal(findings[0].severity, 'warning');
  assert.equal(findings[0].code, 'legacy-character');
});

test('Nanshi v and b cannot be mixed in one spelling', () => {
  const findings = validateAmisWord('vaba', 'nanshi');
  assert.ok(findings.some((x) => x.severity === 'error' && x.code === 'mixed-nanshi-v-and-b'));
});

test('Nanshi accepts either v or b consistently', () => {
  assert.deepEqual(validateAmisWord('vava', 'nanshi'), []);
  assert.deepEqual(validateAmisWord('baba', 'nanshi'), []);
});

test('long marker must follow a letter and cannot repeat', () => {
  assert.ok(validateAmisWord(':tada', 'general').some((x) => x.code === 'long-marker-without-preceding-letter'));
  assert.ok(validateAmisWord('tada::', 'general').some((x) => x.code === 'repeated-long-marker'));
});

test('unknown characters are warnings, not destructive corrections', () => {
  const findings = validateAmisWord('tada🙂', 'general');
  assert.ok(findings.some((x) => x.severity === 'warning' && x.code === 'unknown-character'));
});

test('non-NFC input is reported', () => {
  const findings = validateAmisWord('e\u0301', 'general');
  assert.ok(findings.some((x) => x.severity === 'error' && x.code === 'non-nfc'));
});

test('unknown dialect profile is rejected explicitly', () => {
  assert.equal(validateAmisWord('tada', 'unknown')[0].code, 'unknown-profile');
});
