import test from 'node:test';
import assert from 'node:assert/strict';
import { candidateLanguage, shiftBehavior, shouldCommitSpaceTap, dachenSpacebarAction, topBandMode } from '../src/ime-ui.js';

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
