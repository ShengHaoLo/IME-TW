#!/usr/bin/env node
// Validate each dictionary according to the format consumed by src/dictdata.js.
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../data/', import.meta.url));

// Empty datasets are rejected by default. Add a relative path here only when
// an intentionally empty file is documented and approved in data/NOTICE.md.
export const ALLOWED_EMPTY_DATASETS = new Set([]);

export function validateTsvContent(label, content, { allowEmpty = false } = {}) {
  const errors = [];
  const seen = new Set();
  const kind = label === 'eng.tsv' ? 'english'
    : label === 'freq.tsv' ? 'frequency'
    : label.startsWith('ind/') ? 'indigenous'
    : 'dictionary';
  const expectedColumns = { english: 1, frequency: 2, indigenous: 2, dictionary: 3 }[kind];
  let rows = 0;

  if (content.length === 0 || !content.trim()) {
    if (!allowEmpty) errors.push(label + ': empty dataset (zero records)');
    return { errors, rows };
  }

  for (const [index, line] of content.split(/\n/).entries()) {
    if (!line) continue;
    const lineNo = index + 1;
    if (line.includes('\r')) {
      errors.push(label + ':' + lineNo + ': CR character; expected LF line endings');
      continue;
    }
    const fields = line.split('\t');
    if (fields.length !== expectedColumns) {
      errors.push(label + ':' + lineNo + ': expected ' + expectedColumns + ' column(s) for ' + kind + ', found ' + fields.length);
      continue;
    }
    if (fields.some((field) => !field.trim())) {
      errors.push(label + ':' + lineNo + ': empty field');
      continue;
    }
    if (kind === 'frequency' && (!Number.isFinite(Number(fields[1])) || Number(fields[1]) <= 0)) {
      errors.push(label + ':' + lineNo + ': frequency must be a positive number');
      continue;
    }
    const key = kind === 'english' || kind === 'frequency' ? fields[0] : fields.slice(0, 2).join('\t');
    if (seen.has(key)) errors.push(label + ':' + lineNo + ': duplicate key');
    seen.add(key);
    rows++;
  }
  // A malformed non-empty dataset already has actionable row-level errors.
  // Add the zero-valid-record summary only when no more specific error exists.
  if (rows === 0 && errors.length === 0 && !allowEmpty) errors.push(label + ': empty dataset (zero valid records)');
  return { errors, rows };
}

function walk(dir, files = []) {
  for (const name of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, name.name);
    if (name.isDirectory()) walk(path, files);
    else if (name.isFile() && name.name.endsWith('.tsv')) files.push(path);
  }
  return files;
}

export function validateDictionaryFiles(files, { allowEmptyFiles = ALLOWED_EMPTY_DATASETS } = {}) {
  const results = [];
  for (const file of files.sort()) {
    const label = relative(root, file);
    let content;
    try {
      content = new TextDecoder('utf-8', { fatal: true }).decode(readFileSync(file));
    } catch {
      results.push({ label, rows: 0, errors: [label + ': invalid UTF-8'] });
      continue;
    }
    results.push({ label, ...validateTsvContent(label, content, { allowEmpty: allowEmptyFiles.has(label) }) });
  }
  return results;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const files = walk(root);
  if (!files.length) {
    console.error('ERROR: no TSV files found under data/');
    process.exit(1);
  }
  const results = validateDictionaryFiles(files);
  let totalRows = 0;
  let errors = 0;
  for (const result of results) {
    totalRows += result.rows;
    for (const error of result.errors) {
      console.error('ERROR ' + error);
      errors++;
    }
    console.log(result.label + ': ' + result.rows + ' rows');
  }
  console.log(errors ? 'FAILED: ' + errors + ' error(s), ' + files.length + ' TSV files, ' + totalRows + ' rows'
    : 'OK: ' + files.length + ' TSV files, ' + totalRows + ' rows');
  process.exit(errors ? 1 : 0);
}
