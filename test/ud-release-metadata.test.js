import test from 'node:test';
import assert from 'node:assert/strict';
import { buildReport, selectReleaseArchive, HANDLE } from '../tools/verify-ud-release-metadata.mjs';

const payload = {
  _embedded: {
    metadatabitstreams: [
      { id: 'zip-id', name: 'ud-treebanks-v2.19.zip', size: 12, href: '/bitstreams/zip' },
      { id: 'tgz-id', name: 'ud-treebanks-v2.19.tgz', size: 345, checksum: 'abc123', checksumAlgorithm: 'MD5', href: '/bitstreams/tgz' },
      { id: 'other-id', name: 'readme.txt', href: '/bitstreams/readme' }
    ]
  }
};

test('selects the official compressed UD 2.19 archive over a zip alternative', () => {
  assert.equal(selectReleaseArchive(payload).id, 'tgz-id');
});

test('rejects incomplete or wrong-version API responses', () => {
  assert.throws(() => selectReleaseArchive({}), /missing/);
  assert.throws(() => selectReleaseArchive({ _embedded: { metadatabitstreams: [] } }), /No UD 2.19 archive/);
});

test('records official metadata without claiming local hash verification or rights clearance', () => {
  const report = buildReport(payload, '2026-12-20T00:00:00.000Z');
  assert.equal(report.handle, HANDLE);
  assert.equal(report.bitstream.name, 'ud-treebanks-v2.19.tgz');
  assert.equal(report.bitstream.sizeBytes, 345);
  assert.equal(report.bitstream.checksumAlgorithm, 'MD5');
  assert.equal(report.verification, 'official-bitstream-metadata-observed; archive-not-downloaded');
  assert.ok(report.limitations.some(item => item.includes('does not independently hash')));
  assert.ok(report.limitations.some(item => item.includes('rights remain unverified')));
});
