import test from 'node:test';
import assert from 'node:assert/strict';
import { candidateLanguage, candidateReadingGroups, dachenKeyLabels, autoCorrectionIndex, defaultCandidateIndex, shiftBehavior, shouldCommitSpaceTap, dachenSpacebarAction, topBandMode } from '../src/ime-ui.js';

const names = { cmn: '華語', nan: '臺灣台語', hak: '客語', eng: '英語' };

test('idle top band shows options and composition top band shows candidates', () => {
  assert.equal(topBandMode(''), 'options');
  assert.equal(topBandMode('tai5'), 'candidates');
});

test('QWERTY alphabet Shift means case; Dachen and symbol layers keep variant behavior', () => {
  assert.equal(shiftBehavior('qwerty', 'abc'), 'caps');
  assert.equal(shiftBehavior('dachen', 'abc'), 'variants');
  assert.equal(shiftBehavior('qwerty', 'sym'), 'variants');
});

test('space bar label follows the selected candidate language', () => {
  assert.deepEqual(candidateLanguage({ langs: ['nan'] }, 'cmn', names), {
    code: 'nan', label: '臺灣台語', title: '臺灣台語'
  });
  assert.deepEqual(candidateLanguage({ langs: [] }, 'cmn', names), {
    code: 'cmn', label: '華語', title: '華語'
  });
});

test('space swipe moves selection but never commits on release', () => {
  assert.equal(shouldCommitSpaceTap({ held: false, sliding: true, systemPicker: false, cancelled: false, heldMs: 500, minDuration: 50, mouse: false }), false);
  assert.equal(shouldCommitSpaceTap({ held: false, sliding: false, systemPicker: false, cancelled: false, heldMs: 80, minDuration: 50, mouse: false }), true);
  assert.equal(shouldCommitSpaceTap({ held: false, sliding: false, systemPicker: false, cancelled: true, heldMs: 500, minDuration: 50, mouse: false }), false);
  assert.equal(shouldCommitSpaceTap({ held: false, sliding: false, systemPicker: true, cancelled: false, heldMs: 500, minDuration: 50, mouse: false }), false);
});


test('Dachen spacebar is space while idle, tone on first composing tap, then candidate select', () => {
  assert.equal(dachenSpacebarAction({ keyboardMode: 'dachen', composing: false }), 'space');
  assert.equal(dachenSpacebarAction({ keyboardMode: 'qwerty', composing: true, hasExplicitTone: true }), 'space');
  assert.equal(dachenSpacebarAction({ keyboardMode: 'dachen', composing: true }), 'first-tone');
  assert.equal(dachenSpacebarAction({ keyboardMode: 'dachen', composing: true, firstToneEntered: true }), 'commit');
  assert.equal(dachenSpacebarAction({ keyboardMode: 'dachen', composing: true, hasExplicitTone: true }), 'commit');
  assert.equal(dachenSpacebarAction({ keyboardMode: 'dachen', composing: true, selectionArmed: true }), 'commit');
});


test('Dachen Shift swaps primary and secondary key legends without changing QWERTY', () => {
  assert.deepEqual(dachenKeyLabels('ㄅ', 'ㆠ', false), { primary: 'ㄅ', secondary: 'ㆠ' });
  assert.deepEqual(dachenKeyLabels('ㄅ', 'ㆠ', true), { primary: 'ㆠ', secondary: 'ㄅ' });
  assert.deepEqual(dachenKeyLabels('a', 'ㆩ', false), { primary: 'a', secondary: 'ㆩ' });
  assert.deepEqual(dachenKeyLabels('a', 'ㆩ', false), { primary: 'a', secondary: 'ㆩ' });
  assert.deepEqual(dachenKeyLabels('ㄦ', '', true), { primary: 'ㄦ', secondary: '' });
});

test('candidate readings stay separated by language and follow user priority', () => {
  const candidate = {
    langs: ['nan', 'cmn', 'hak'],
    readings: [
      { lang: 'nan', reading: 'tâi' },
      { lang: 'cmn', reading: 'tái' },
      { lang: 'hak', reading: 'thoi', dialect: '四縣' },
      { lang: 'nan', reading: 'tài' },
    ],
  };
  const groups = candidateReadingGroups(candidate, ['hak', 'nan', 'cmn'], { nan: '臺語', hak: '客語', cmn: '華語' });
  assert.deepEqual(groups.map((g) => g.code), ['hak', 'nan', 'cmn']);
  assert.deepEqual(groups[1].readings, ['tâi', 'tài']);
  assert.deepEqual(groups[0].dialects, ['四縣']);
});


test('automatic correction is opt-in and only selects a unique correction without normal lexical candidates', () => {
  const candidates = [
    { text: '原樣', langs: [] },
    { text: 'hello', langs: ['eng'], typo: true },
  ];
  assert.equal(autoCorrectionIndex(candidates, false), null);
  assert.equal(autoCorrectionIndex(candidates, true), 1);
  assert.equal(autoCorrectionIndex([
    ...candidates,
    { text: 'help', langs: ['eng'], typo: true },
  ], true), null);
  assert.equal(autoCorrectionIndex([
    ...candidates,
    { text: 'hell', langs: ['eng'] },
  ], true), null);
});


test('raw spelling remains selected unless conservative auto-correction is uniquely safe', () => {
  const candidates = [
    { text: 'hello', label: '校正 hell', langs: ['eng'], typo: true },
    { text: 'hellp', label: '原樣', langs: [] },
  ];
  assert.equal(defaultCandidateIndex(candidates, false), 1);
  assert.equal(defaultCandidateIndex(candidates, true), 0);
  assert.equal(defaultCandidateIndex([
    ...candidates,
    { text: 'help', label: '校正 help', langs: ['eng'], typo: true },
  ], true), 1);
  assert.equal(defaultCandidateIndex([
    ...candidates,
    { text: 'hell', label: '一般候選', langs: ['eng'] },
  ], true), 2);
});
