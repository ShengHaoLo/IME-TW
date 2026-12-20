#!/usr/bin/env node
// Validate the live-branch TSV inventory without rewriting or normalizing source data.
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../data/', import.meta.url));
const files = [];
function walk(dir) {
  for (const name of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, name.name);
    if (name.isDirectory()) walk(path);
    else if (name.isFile() && name.name.endsWith('.tsv')) files.push(path);
  }
}
walk(root);
let errors = 0, totalRows = 0;
if (!files.length) {
  console.error('ERROR: no TSV files found under data/');
  process.exit(1);
}
for (const file of files.sort()) {
  const label = relative(root, file);
  let content;
  try {
    content = new TextDecoder('utf-8', { fatal: true }).decode(readFileSync(file));
  } catch {
    console.error('ERROR ' + label + ': invalid UTF-8');
    errors++;
    continue;
  }
  const seen = new Set();
  let rows = 0;
  for (const [index, line] of content.split(/\n/).entries()) {
    if (!line) continue;
    if (line.includes('\r')) {
      console.error('ERROR ' + label + ':' + (index + 1) + ': CR character; expected LF line endings');
      errors++;
      continue;
    }
    const fields = line.split('\t');
    if (fields.length < 2 || !fields[0].trim() || !fields[1].trim()) {
      console.error('ERROR ' + label + ':' + (index + 1) + ': expected non-empty text and reading/count fields');
      errors++;
      continue;
    }
    if (label === 'freq.tsv' && (!Number.isFinite(Number(fields[1])) || Number(fields[1]) <= 0)) {
      console.error('ERROR ' + label + ':' + (index + 1) + ': frequency must be a positive number');
      errors++;
    }
    const key = fields.slice(0, 2).join('\t');
    if (seen.has(key)) {
      console.error('ERROR ' + label + ':' + (index + 1) + ': duplicate text/reading pair');
      errors++;
    }
    seen.add(key);
    rows++;
  }
  totalRows += rows;
  console.log(label + ': ' + rows + ' rows');
}
console.log(errors ? 'FAILED: ' + errors + ' error(s), ' + files.length + ' TSV files, ' + totalRows + ' rows'
  : 'OK: ' + files.length + ' TSV files, ' + totalRows + ' rows');
process.exit(errors ? 1 : 0);
