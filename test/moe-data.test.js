import test from 'node:test';
import assert from 'node:assert/strict';
import {
  moeDataPath, parseRows, nanEntries, hakEntries, cmnEntries,
  hakkaMarkedFromValues, moeDictionary,
} from '../src/moe-data.js';
import { candidates, buildEntries } from '../src/engine.js';
import { NAN_RAW, OVERLAY_META } from '../data/dict.js';

test('data paths: per language, per Hakka dialect, per Zhuyin shard', () => {
  assert.equal(moeDataPath('nan'), '../data/moe/nan.js');
  assert.equal(moeDataPath('hak', { hakDialect: 'hailu' }), '../data/moe/hak-hailu.js');
  assert.equal(moeDataPath('cmn', { buffer: 'ㄊㄞˊ' }), '../data/moe/cmn-310a.js');
  assert.equal(moeDataPath('cmn', { buffer: '' }), null);
  assert.equal(moeDataPath('ind'), null);
});

test('nan entries: variants split, annotations kept in label, tone digits derived', () => {
  const meta = { mode: 'nan', dictionary: 'MOE 台語' };
  const entries = nanEntries(parseRows('食\t【白】tsia̍h\n母語\tbú-gí/bú-gú\n一【替】\ttsi̍t'), meta);
  assert.equal(entries.length, 4);
  assert.equal(entries[0].key, 'tsiah');
  assert.equal(entries[0].toneDigits, '8');
  assert.equal(entries[0].status, 'imported-unreviewed');
  assert.equal(entries[3].text, '一'); // 【替】 annotation not inserted
});

test('hakka 調值 convert to tone marks + category digits per dialect', () => {
  assert.deepEqual(hakkaMarkedFromValues('hag2 ga24', 'sixian'),
    { marked: 'hagˋ-gaˊ', toneDigits: '61' });
  assert.deepEqual(hakkaMarkedFromValues('hag5 ga53', 'hailu'),
    { marked: 'hag-gaˋ', toneDigits: '61' });
  assert.equal(hakkaMarkedFromValues('hag99', 'sixian'), null);
  const meta = { mode: 'hak', dialect: 'sixian', dictionary: 'MOE 客語' };
  const entries = hakEntries(parseRows('客家\thag2 ga24\n墳堂\t文fun11 tong11\u3000白pun11 tong11'), meta);
  assert.equal(entries[0].reading, 'hagˋ-gaˊ');
  assert.equal(entries.length, 3); // 文/白 variants both indexed
});

test('cmn entries: syllable spaces removed, variant reading indexed', () => {
  const meta = { mode: 'cmn', dictionary: 'MOE 國語' };
  const entries = cmnEntries(parseRows('臺灣\tㄊㄞˊ ㄨㄢ\t\n行\tㄒㄧㄥˊ\tㄏㄤˊ'), meta);
  assert.equal(entries[0].key, 'ㄊㄞㄨㄢ');
  assert.equal(entries[0].reading, 'ㄊㄞˊㄨㄢ');
  assert.equal(entries.length, 3);
});

test('real MOE data: headline lookups work in all three languages', async () => {
  const [nan, hak, cmn] = await Promise.all([
    import('../data/moe/nan.js'),
    import('../data/moe/hak-sixian.js'),
    import('../data/moe/cmn-310a.js'),
  ]);
  assert.ok(parseRows(nan.ROWS).length > 28000);
  assert.ok(parseRows(hak.ROWS).length > 18000);
  const dicts = {
    nan: moeDictionary(nan, buildEntries(NAN_RAW, 'nan', OVERLAY_META)),
    hak: moeDictionary(hak),
    cmn: moeDictionary(cmn),
  };
  // Overlay supplies 臺灣 (not an MOE headword); MOE supplies the rest.
  assert.equal(candidates('nan', 'tai5-uan5', dicts)[0].text, '臺灣');
  assert.ok(candidates('nan', 'tsiah8', dicts).some((c) => c.text === '食'));
  const hakka = candidates('hak', 'hag6-ga1', dicts, { hakDialect: 'sixian' });
  assert.equal(hakka[0].text, '客家');
  assert.equal(hakka[0].label, 'hagˋ-gaˊ・四縣腔');
  assert.equal(hakka[0].status, 'imported-unreviewed');
  assert.equal(candidates('cmn', 'ㄊㄞˊㄨㄢ', dicts)[0].text, '臺灣');
});

test('every MOE data file carries attribution, licence and status', async () => {
  const manifest = (await import('../data/moe/manifest.json', { with: { type: 'json' } })).default;
  assert.equal(manifest.files.nan.entries, 28655);
  assert.equal(manifest.files.cmn.entries, 162426);
  for (const info of Object.values(manifest.files)) {
    assert.match(info.licence, /CC BY-ND 3\.0/);
    assert.equal(info.status, 'imported-unreviewed');
    assert.ok(info.attribution.includes('教育部'));
    assert.ok(info.sourceSha256);
  }
});
