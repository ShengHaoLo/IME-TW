import test from 'node:test';
import assert from 'node:assert/strict';
import { buildInventory, inspectDataset, renderMarkdown } from '../tools/inventory-language-data.mjs';

test('inspects a clean two-column dataset', () => {
  assert.deepEqual(inspectDataset('ami.tsv', 'word\t詞義\n'), {
    filename: 'ami.tsv', bytes: 12, rows: 1, columnsValid: true,
    emptyFields: 0, duplicatePairs: 0, nonNfcRows: 0, crLines: 0,
    valid: true, errors: [],
  });
});

test('detects empty data, malformed columns, empty fields, duplicate pairs and CR', () => {
  const result = inspectDataset('ami.tsv', 'word\t詞義\r\nword\t詞義\nwrong\n\tgloss\n');
  assert.equal(result.valid, false);
  assert.equal(result.crLines, 1);
  assert.equal(result.columnsValid, false);
  assert.equal(result.emptyFields, 1);
  assert.equal(result.duplicatePairs, 1);
});

test('detects non-NFC rows', () => {
  const decomposed = 'e\u0301\tgloss\n';
  assert.equal(inspectDataset('ami.tsv', decomposed).nonNfcRows, 1);
});

test('inventory requires the expected set and rejects unexpected datasets', () => {
  const report = buildInventory({
    expected: ['ami', 'tay'],
    files: [
      { ...inspectDataset('ami.tsv', 'word\tgloss\n'), filename: 'ami.tsv' },
      { ...inspectDataset('extra.tsv', 'word\tgloss\n'), filename: 'extra.tsv' },
    ],
  });
  assert.deepEqual(report.missingFiles, ['tay.tsv']);
  assert.deepEqual(report.unexpectedFiles, ['extra.tsv']);
  assert.equal(report.valid, false);
});

test('renders deterministic Markdown with scope limitations', () => {
  const report = buildInventory({
    expected: ['ami'],
    files: [{ ...inspectDataset('ami.tsv', 'word\tgloss\n'), filename: 'ami.tsv' }],
  });
  const markdown = renderMarkdown(report);
  assert.match(markdown, /Indigenous-language dataset inventory/);
  assert.match(markdown, /CC BY-NC-SA 4\.0/);
  assert.match(markdown, /does not assess linguistic correctness or completeness/);
});

test('rejects zero-byte and whitespace-only datasets', () => {
  assert.equal(inspectDataset('ami.tsv', '').valid, false);
  assert.equal(inspectDataset('ami.tsv', '   \n').valid, false);
});
