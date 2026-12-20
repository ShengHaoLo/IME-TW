import test from 'node:test';
import assert from 'node:assert/strict';
import { buildReport, selectReleaseArchive, normalizeBitstreamDetails, HANDLE } from '../tools/verify-ud-release-metadata.mjs';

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

test('normalizes the official DSpace bitstream detail schema', () => {
  assert.deepEqual(normalizeBitstreamDetails({
    sizeBytes: 693376253,
    checkSum: { checkSumAlgorithm: 'MD5', value: 'b17a48b52be561010470f8c5c2146809' }
  }), {
    sizeBytes: 693376253,
    checksum: 'b17a48b52be561010470f8c5c2146809',
    checksumAlgorithm: 'MD5'
  });
});

test('rejects malformed bitstream detail responses', () => {
  assert.throws(() => normalizeBitstreamDetails(null), /not an object/);
});

test('prefers the single-bitstream API record over search-index metadata', () => {
  const report = buildReport(payload, '2026-12-20T00:00:00.000Z', {
    sizeBytes: 693376253,
    checkSum: { checkSumAlgorithm: 'MD5', value: 'b17a48b52be561010470f8c5c2146809' }
  });
  assert.equal(report.handle, HANDLE);
  assert.equal(report.bitstream.name, 'ud-treebanks-v2.19.tgz');
  assert.equal(report.bitstream.sizeBytes, 693376253);
  assert.equal(report.bitstream.checksum, 'b17a48b52be561010470f8c5c2146809');
  assert.equal(report.bitstream.checksumAlgorithm, 'MD5');
  assert.equal(report.bitstream.detailRecordRetrieved, true);
  assert.equal(report.verification, 'official-bitstream-metadata-observed; archive-not-downloaded');
  assert.ok(report.limitations.some(item => item.includes('does not independently hash')));
  assert.ok(report.limitations.some(item => item.includes('rights remain unverified')));
});

test('does not invent a checksum algorithm or size when both official records omit them', () => {
  const report = buildReport({
    _embedded: { metadatabitstreams: [{ name: 'ud-treebanks-v2.19.tgz', href: '/bitstreams/archive' }] }
  }, '2026-12-20T00:00:00.000Z');
  assert.equal(report.bitstream.checksum, null);
  assert.equal(report.bitstream.checksumAlgorithm, null);
  assert.equal(report.bitstream.sizeBytes, null);
  assert.equal(report.bitstream.detailRecordRetrieved, false);
});
