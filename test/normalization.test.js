import test from 'node:test';
import assert from 'node:assert/strict';
import { stripBpmfTone, bpmfToLatinKey, toLatinKey } from '../src/normalization.js';
import { stripBpmfTone as engineStrip, bpmfToLatinKey as engineBpmf, toLatinKey as engineLatin } from '../src/engine.js';

test('engine compatibility exports point to the extracted normalization functions', () => {
  assert.equal(engineStrip, stripBpmfTone);
  assert.equal(engineBpmf, bpmfToLatinKey);
  assert.equal(engineLatin, toLatinKey);
});

test('tone stripping removes supported Bopomofo tone marks only', () => {
  assert.equal(stripBpmfTone('ㄊㄞˊㄨㄢˇ'), 'ㄊㄞㄨㄢ');
  assert.equal(stripBpmfTone('ㄅㄆㄇ'), 'ㄅㄆㄇ');
});

test('standard Bopomofo and extended Bopomofo map to Latin key fragments', () => {
  assert.equal(bpmfToLatinKey('ㄊㄞ'), 'thai');
  assert.equal(bpmfToLatinKey('ㆠo'), 'bo');
  assert.equal(bpmfToLatinKey('ㆦ'), 'oo');
});

test('Latin normalization preserves established tone-insensitive behavior', () => {
  assert.equal(toLatinKey('tsuí'), 'tsui');
  assert.equal(toLatinKey('goo7'), 'goo');
  assert.equal(toLatinKey('go\u0358'), 'goo');
  assert.equal(toLatinKey('khuaⁿ'), 'khuann');
  assert.equal(toLatinKey('ㆠo'), 'bo');
  assert.equal(toLatinKey('rʉ'), 'ru');
});
