#!/usr/bin/env node
// Validate the seed dictionary: structure, provenance, review status.
// Usage: npm run validate   (exit 1 on errors; unreviewed entries are reported, not fatal)
import { NAN_RAW, HAK_RAW, CMN_RAW, SEED_META } from '../data/dict.js';
import { INDIGENOUS_LANGUAGES } from '../data/indigenous.js';
import { validateAll } from '../src/dict-validate.js';

const { results, errorCount, warningCount } = validateAll([
  { mode: 'nan', raw: NAN_RAW, meta: SEED_META },
  { mode: 'hak', raw: HAK_RAW, meta: SEED_META },
  { mode: 'cmn', raw: CMN_RAW, meta: SEED_META },
]);

for (const r of results) {
  console.log(
    `${r.mode}: ${r.stats.total} entries, reviewed ${r.stats.reviewed}, `
    + `unreviewed ${r.stats.unreviewed}`
    + (r.mode === 'hak' ? `, dialect unspecified ${r.stats.noDialect}` : '')
    + `, errors ${r.errors.length}, warnings ${r.warnings.length}`,
  );
  for (const e of r.errors) console.log(`  ERROR [${e.index}] ${e.text ?? ''}: ${e.message}`);
  for (const w of r.warnings) console.log(`  WARN  [${w.index}] ${w.text ?? ''}: ${w.message}`);
}

// Indigenous lexicons must stay empty until licensed, speaker-reviewed data exists.
const withData = INDIGENOUS_LANGUAGES.filter((l) => l.lexicon.length > 0 && l.status === 'no-data');
console.log(`ind: ${INDIGENOUS_LANGUAGES.length} languages registered, `
  + `${INDIGENOUS_LANGUAGES.filter((l) => l.lexicon.length).length} with lexicon data`);
for (const l of withData) console.log(`  ERROR ${l.name}: lexicon present but status is no-data`);

const failed = errorCount + withData.length;
console.log(failed ? `\nFAILED: ${failed} error(s), ${warningCount} warning(s)` : `\nOK (${warningCount} warning(s))`);
process.exit(failed ? 1 : 0);
