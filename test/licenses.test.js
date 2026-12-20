import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');

test('licenses page attributes every data source with its licence and link', () => {
  const page = read('../licenses.html');
  for (const token of [
    // MOE dictionaries, CC BY-ND 3.0 TW
    '臺灣閩南語常用詞辭典', '臺灣客家語常用詞辭典', '重編國語辭典修訂本',
    'sutian.moe.edu.tw', 'hakkadict.moe.edu.tw', 'dict.revised.moe.edu.tw',
    'g0v/moedict-data-twblg', 'g0v/moedict-data-hakka', 'g0v/moedict-data',
    'CC BY-ND 3.0', 'creativecommons.org/licenses/nd/3.0/tw', 'CC0',
    // ND no-derivatives, as-is explanation
    '禁止改作', '原樣', '格式轉換', '上架前',
    // Indigenous wordlists, CC BY-NC-SA 4.0 non-commercial
    '族語E樂園', 'web.klokah.tw', 'FormosanBank', 'CC BY-NC-SA 4.0', '非商業',
    // English + frequencies + libraries
    'FrequencyWords', 'CC BY-SA 4.0', 'english-words', 'Unlicense',
    'jieba', 'MIT', 'AndroidX', 'Apache',
    // Embedded symbol font subsets, SIL OFL 1.1
    'Noto Sans TC', 'Noto Sans', 'IME-TW Symbols', 'SIL Open Font License', 'OFL', 'U+31A0',
  ]) assert.ok(page.includes(token), `licenses.html must mention ${token}`);
});

test('licenses page is linked from menu and footer, cached, and bundled in the APK', () => {
  const index = read('../index.html');
  assert.ok((index.match(/licenses\.html/g) || []).length >= 2, 'menu + footer links');
  assert.match(index, /id="version">v22</);
  const sw = read('../sw.js');
  assert.match(sw, /ime-tw-v22/);
  assert.ok(sw.includes("'licenses.html'"), 'service worker precaches licenses.html');
  const gradle = read('../android/app/build.gradle');
  assert.ok(gradle.includes("'licenses.html'"), 'APK bundles licenses.html');
  assert.ok(read('../privacy.html').includes('licenses.html'));
});

test('Android app shows attribution offline', () => {
  const kt = read('../android/app/src/main/java/org/shenghaolo/imetw/MainActivity.kt');
  for (const token of ['資料來源與授權', 'const val LICENSES', 'CC BY-ND 3.0', 'CC BY-NC-SA 4.0', '非商業', 'FrequencyWords', 'jieba'])
    assert.ok(kt.includes(token), `MainActivity must mention ${token}`);
});
