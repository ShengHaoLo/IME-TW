#!/usr/bin/env node
// Validate overlay + imported MOE data: structure, provenance, review status.
// Usage: npm run validate   (exit 1 on errors; unreviewed entries are reported, not fatal)
import { readFileSync, readdirSync } from 'node:fs';
import { NAN_RAW, HAK_RAW, CMN_RAW, OVERLAY_META } from '../data/dict.js';
import { INDIGENOUS_LANGUAGES } from '../data/indigenous.js';
import { validateAll } from '../src/dict-validate.js';
import { parseRows, nanEntries, hakEntries, cmnEntries } from '../src/moe-data.js';

let failed = 0;

// Overlay (our own entries) gets the strict per-mode validation.
const { results, errorCount, warningCount } = validateAll([
  { mode: 'nan', raw: NAN_RAW, meta: OVERLAY_META },
  { mode: 'hak', raw: HAK_RAW, meta: OVERLAY_META },
  { mode: 'cmn', raw: CMN_RAW, meta: OVERLAY_META },
]);
for (const r of results) {
  console.log(
    `overlay ${r.mode}: ${r.stats.total} entries, reviewed ${r.stats.reviewed}, `
    + `unreviewed ${r.stats.unreviewed}, errors ${r.errors.length}, warnings ${r.warnings.length}`,
  );
  for (const e of r.errors) console.log(`  ERROR [${e.index}] ${e.text ?? ''}: ${e.message}`);
  for (const w of r.warnings) console.log(`  WARN  [${w.index}] ${w.text ?? ''}: ${w.message}`);
}
failed += errorCount;

// Imported MOE data: every file must carry attribution + CC BY-ND licence +
// imported-unreviewed status, match the manifest entry count, and index
// into runtime entries (unparseable variants are counted, not hidden).
const manifest = JSON.parse(readFileSync(new URL('../data/moe/manifest.json', import.meta.url), 'utf8'));
const builders = { nan: nanEntries, hak: hakEntries, cmn: cmnEntries };
const expected = new Map();
for (const [key, info] of Object.entries(manifest.files)) {
  if (info.shards) {
    for (const shard of Object.values(info.shards)) expected.set(shard.file, shard.entries);
  } else {
    expected.set(info.file, info.entries);
  }
  if (!info.licence?.includes('CC BY-ND 3.0') || info.status !== 'imported-unreviewed') {
    console.log(`  ERROR ${key}: manifest licence/status missing or wrong`);
    failed += 1;
  }
}
const onDisk = readdirSync(new URL('../data/moe/', import.meta.url))
  .filter((f) => f.endsWith('.js')).map((f) => `data/moe/${f}`);
for (const file of onDisk) {
  if (!expected.has(file)) {
    console.log(`  ERROR ${file}: not in manifest.json`);
    failed += 1;
  }
}
let moeTotal = 0;
for (const [file, count] of [...expected.entries()].sort()) {
  const mod = await import(new URL(`../${file}`, import.meta.url));
  const rows = parseRows(mod.ROWS);
  const entries = builders[mod.META.mode](rows, mod.META);
  moeTotal += rows.length;
  const problems = [];
  if (rows.length !== count) problems.push(`rows ${rows.length} != manifest ${count}`);
  if (!mod.META.attribution || !mod.META.licence?.includes('CC BY-ND 3.0')) problems.push('attribution/licence missing');
  if (mod.META.status !== 'imported-unreviewed') problems.push(`status=${mod.META.status}`);
  if (!entries.length) problems.push('indexes to zero entries');
  console.log(
    `${file}: ${rows.length} rows -> ${entries.length} indexed entries`
    + (problems.length ? `  ERROR ${problems.join('; ')}` : ''),
  );
  failed += problems.length;
}
console.log(`moe total: ${moeTotal} imported-unreviewed rows across ${expected.size} files`);

// Indigenous lexicons must stay empty until licensed, speaker-reviewed data exists.
const withData = INDIGENOUS_LANGUAGES.filter((l) => l.lexicon.length > 0 && l.status === 'no-data');
console.log(`ind: ${INDIGENOUS_LANGUAGES.length} languages registered, `
  + `${INDIGENOUS_LANGUAGES.filter((l) => l.lexicon.length).length} with lexicon data`);
for (const l of withData) console.log(`  ERROR ${l.name}: lexicon present but status is no-data`);
failed += withData.length;

console.log(failed ? `\nFAILED: ${failed} error(s), ${warningCount} warning(s)` : `\nOK (${warningCount} warning(s))`);
process.exit(failed ? 1 : 0);
