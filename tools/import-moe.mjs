#!/usr/bin/env node
// Import an MOE (or other licensed) dictionary dataset into dict.js row format.
//
// The licence gate is deliberate: you must state the source, its licence, and
// pass --licence-confirmed to assert you have checked that the licence allows
// redistribution in this project. Imported rows are stamped
// imported-unreviewed; see docs/DATA.md for the human review workflow.
//
// Usage:
//   node tools/import-moe.mjs --input data.csv --mode nan \
//     --source "MOE 臺灣閩南語常用詞辭典" --source-url https://sutian.moe.edu.tw/ \
//     --licence "CC BY 4.0" --licence-confirmed --out data/nan-imported.js
//   Add --dry-run to validate and report without writing.
//   Hakka imports should pass --dialect sixian|hailu|dapu|raoping|zhaoan|nan-sixian.
import { readFileSync, writeFileSync } from 'node:fs';
import { parseDelimited, rowsToEntries, toDictModule } from '../src/importer.js';

const args = {};
for (let i = 2; i < process.argv.length; i += 1) {
  const a = process.argv[i];
  if (!a.startsWith('--')) { console.error(`未知參數：${a}`); process.exit(2); }
  const key = a.slice(2);
  if (key === 'licence-confirmed' || key === 'dry-run') args[key] = true;
  else { args[key] = process.argv[i + 1]; i += 1; }
}

const required = ['input', 'mode', 'source', 'licence'];
const missing = required.filter((k) => !args[k]);
if (missing.length || !['nan', 'hak', 'cmn'].includes(args.mode)) {
  console.error(`用法：--input <csv/tsv> --mode nan|hak|cmn --source <來源> --licence <授權> --licence-confirmed [--source-url <url>] [--dialect <腔調>] [--text-col <欄名>] [--reading-col <欄名>] [--out <檔案>] [--dry-run]`);
  if (missing.length) console.error(`缺少：${missing.map((k) => `--${k}`).join(' ')}`);
  process.exit(2);
}
if (!args['licence-confirmed']) {
  console.error('拒絕匯入：請先確認該資料集授權允許在本專案再散布，確認後加上 --licence-confirmed。');
  process.exit(2);
}
if (args.mode === 'hak' && !args.dialect) {
  console.error('警告：客語匯入未指定 --dialect，讀音腔調將標示為未指定。');
}

let rows;
try {
  rows = parseDelimited(readFileSync(args.input, 'utf8'));
} catch (err) {
  console.error(`讀取/解析失敗：${err.message}`);
  process.exit(1);
}

let result;
try {
  result = rowsToEntries(rows, {
    mode: args.mode, source: args.source, licence: args.licence,
    sourceUrl: args['source-url'], dialect: args.dialect,
    textCol: args['text-col'], readingCol: args['reading-col'],
  });
} catch (err) {
  console.error(`匯入失敗：${err.message}`);
  process.exit(1);
}

const { entries, rejected } = result;
console.error(`接受 ${entries.length} 筆，拒絕 ${rejected.length} 筆（狀態：imported-unreviewed，仍需人工審查）`);
for (const r of rejected) console.error(`  拒絕${r.line ? `（第 ${r.line} 行）` : ''}：${r.reason}`);

if (args['dry-run']) process.exit(0);
const moduleText = toDictModule(entries, {
  mode: args.mode, source: args.source, licence: args.licence, sourceUrl: args['source-url'],
});
if (args.out) { writeFileSync(args.out, moduleText); console.error(`已寫入 ${args.out}`); }
else process.stdout.write(moduleText);
