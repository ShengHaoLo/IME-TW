// Round-trip test: 漢字詞條 -> 羅馬字 key -> 方音序列 -> 轉回 key -> 查回原漢字
// Usage: node tools/roundtrip.mjs [--json]
import { readFileSync, readdirSync } from 'node:fs';
import { tlToTps, stripBpmfTone, toLatinKey } from '../src/engine.js';
import { tpsToKeys, indApprox, indApproxKeys } from '../src/tps.js';
import { parseTsv } from '../src/dictdata.js';

const load = (lang, file = lang) =>
  parseTsv(readFileSync(new URL(`../data/${file}.tsv`, import.meta.url), 'utf8'), lang);
const rows = (file) => readFileSync(new URL(`../data/${file}.tsv`, import.meta.url), 'utf8')
  .trim().split('\n').map((l) => l.split('\t'));

// 客語 key -> 方音序列 (forward, for round-trip generation)
const HAK_INIT_FWD = [
  ['zh', 'ㄓ'], ['ch', 'ㄔ'], ['sh', 'ㄕ'], ['rh', 'ㄖ'], ['ng', 'ㄫ'],
  ['bb', 'ㆠ'], ['b', 'ㄅ'], ['p', 'ㄆ'], ['m', 'ㄇ'], ['f', 'ㄈ'], ['v', 'ㄪ'],
  ['d', 'ㄉ'], ['t', 'ㄊ'], ['n', 'ㄋ'], ['l', 'ㄌ'], ['g', 'ㄍ'], ['k', 'ㄎ'],
  ['h', 'ㄏ'], ['j', 'ㄐ'], ['q', 'ㄑ'], ['x', 'ㄒ'], ['z', 'ㄗ'], ['c', 'ㄘ'],
  ['s', 'ㄙ'], ['r', 'ㄖ'],
];
const HAK_FINAL_FWD = [
  ['iang', 'ㄧㄚㄥ'], ['iong', 'ㄧㄛㄥ'], ['iung', 'ㄧㄨㄥ'], ['uang', 'ㄨㄚㄥ'], ['iau', 'ㄧㄠ'], ['uai', 'ㄨㄞ'], ['ia', 'ㄧㄚ'], ['io', 'ㄧㄛ'], ['ie', 'ㄧㄝ'],
  ['iu', 'ㄧㄨ'], ['ua', 'ㄨㄚ'], ['ui', 'ㄨㄧ'], ['oi', 'ㄛㄧ'], ['eu', 'ㄝㄨ'],
  ['ong', 'ㆲ'], ['ang', 'ㄚㄥ'], ['ing', 'ㄧㄥ'], ['ung', 'ㄨㄥ'], ['eng', 'ㄝㄥ'],
  ['ai', 'ㄞ'], ['au', 'ㄠ'], ['ee', 'ㆤ'], ['oo', 'ㆦ'], ['ii', 'ㄭ'],
  ['im', 'ㄧㄇ'], ['am', 'ㄚㄇ'], ['em', 'ㄝㄇ'], ['om', 'ㄛㄇ'], ['um', 'ㄨㄇ'],
  ['in', 'ㄧㄣ'], ['un', 'ㄨㄣ'], ['an', 'ㄚㄣ'], ['en', 'ㄝㄣ'], ['on', 'ㄛㄣ'],
  ['er', 'ㄜ'], ['i', 'ㄧ'], ['e', 'ㄝ'], ['a', 'ㄚ'], ['o', 'ㄛ'], ['u', 'ㄨ'],
  ['m', 'ㄇ'], ['ng', 'ㄥ'], ['n', 'ㄣ'], ['b', 'ㆴ'], ['d', 'ㆵ'], ['g', 'ㆻ'],
];
function hakSyllableToTps(syl) {
  if (syl === 'ng') return 'ㄫ';
  if (syl === 'm') return 'ㄇ';
  if (syl === 'n') return 'ㄋ';
  let body = syl;
  let out = '';
  if (!['m', 'n', 'ng'].includes(body)) {
    for (const [latin, sym] of HAK_INIT_FWD) {
      if (body.startsWith(latin) && body.length > latin.length) {
        out += sym; body = body.slice(latin.length); break;
      }
    }
  }
  while (body) {
    const hit = HAK_FINAL_FWD.find(([latin]) => body.startsWith(latin));
    if (!hit) return null;
    out += hit[1]; body = body.slice(hit[0].length);
  }
  return out;
}

const NAN_MARK = { '\u0301': '2', '\u0300': '3', '\u0302': '5', '\u0304': '7', '\u030D': '8' };
function nanReadingToTps(reading) {
  const parts = reading.replace(/[。.，、]/g, '').split(/[-\s]+/).filter(Boolean);
  const out = [];
  for (const part of parts) {
    const nfd = part.normalize('NFD');
    const tone = [...nfd].map((c) => NAN_MARK[c]).find(Boolean) || '';
    const plain = nfd.replace(/[\u0300-\u036f]/g, '').toLowerCase();
    if (!/^[a-z]+$/.test(plain)) return null;
    const tps = tlToTps(plain + tone);
    if (!tps) return null;
    out.push(tps);
  }
  return out.join('');
}

function hakReadingToTps(reading) {
  reading = reading.replace(/[文白]/g, '');
  const syls = reading.match(/[a-z]+/g);
  if (!syls) return null;
  const out = [];
  for (const s of syls) {
    const tps = hakSyllableToTps(s);
    if (!tps) return null;
    out.push(tps);
  }
  return out.join('');
}

function run(lang, entries, toTps, backKeys, file = lang) {
  const dict = load(lang === 'ind' ? 'ind' : lang.startsWith('hak') ? 'hak' : lang,
    lang === 'ind' ? 'ind/ami' : file);
  let ok = 0, keyOk = 0, total = 0;
  const fails = {};
  const examples = {};
  const fail = (cat, ex) => {
    fails[cat] = (fails[cat] || 0) + 1;
    (examples[cat] ||= []).length < 5 && examples[cat].push(ex);
  };
  for (const e of entries) {
    total++;
    const tps = toTps(e);
    if (!tps) { fail('forward-null', e); continue; }
    const keys = backKeys(tps);
    if (!keys.length) { fail('back-empty', { ...e, tps }); continue; }
    const hitKey = keys.some((k) => e.keys.includes(k));
    if (hitKey) keyOk++;
    const found = keys.some((k) => (dict.index.get(k) || []).some((x) => x.text === e.text));
    if (found) ok++;
    else fail(hitKey ? 'lookup-miss' : 'key-mismatch', { ...e, tps, keys: keys.slice(0, 4) });
  }
  return { lang, total, ok, keyOk, rate: +(100 * ok / total).toFixed(2), fails, examples };
}

const results = [];
results.push(run('nan', rows('nan').map(([text, reading, keys]) => ({ text, reading, keys: keys.split(',') })),
  (e) => nanReadingToTps(e.reading),
  (tps) => tpsToKeys(tps, 'nan').map((v) => v.key)));
for (const [label, file] of [['hak-sixian', 'hak'], ['hak-nan-sixian', 'hak/nan-sixian'],
  ['hak-hailu', 'hak/hailu'], ['hak-dapu', 'hak/dapu'],
  ['hak-raoping', 'hak/raoping'], ['hak-zhaoan', 'hak/zhaoan']]) {
  results.push(run(label, rows(file).map(([text, reading, keys]) => ({ text, reading, keys: keys.split(',') })),
    (e) => hakReadingToTps(e.reading),
    (tps) => tpsToKeys(tps, 'hak').map((v) => v.key), file));
}
results.push(run('cmn', rows('cmn').map(([text, reading, keys]) => ({ text, reading, keys: [...keys.split(','), stripBpmfTone(reading)] })),
  (e) => e.reading,
  (tps) => [stripBpmfTone(tps)]));

// 族語: all 16 word lists, approx round-trip to folded key
{
  let total = 0, ok = 0;
  const fails = {};
  const examples = {};
  for (const f of readdirSync(new URL('../data/ind/', import.meta.url))) {
    const code = f.replace('.tsv', '');
    const dict = load('ind', `ind/${code}`);
    for (const [text] of rows(`ind/${code}`)) {
      total++;
      const approx = indApprox(text);
      const keys = indApproxKeys(approx);
      const want = toLatinKey(text);
      const found = keys.some((k) => (dict.index.get(k) || []).some((x) => x.text === text));
      if (found) ok++;
      else {
        const cat = keys.includes(want) ? 'lookup-miss' : 'approx-key-mismatch';
        fails[cat] = (fails[cat] || 0) + 1;
        (examples[cat] ||= []).length < 5 && examples[cat].push({ text, approx, keys: keys.slice(0, 4), want });
      }
    }
  }
  results.push({ lang: 'ind(approx)', total, ok, rate: +(100 * ok / total).toFixed(2), fails, examples });
}

if (process.argv.includes('--json')) console.log(JSON.stringify(results, null, 1));
else for (const r of results) {
  console.log(`${r.lang}: ${r.ok}/${r.total} = ${r.rate}%  fails=${JSON.stringify(r.fails)}`);
  for (const [cat, ex] of Object.entries(r.examples)) console.log(' ', cat, JSON.stringify(ex.slice(0, 3)));
}
