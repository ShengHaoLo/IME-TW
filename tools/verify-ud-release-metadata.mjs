#!/usr/bin/env node
import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const HANDLE = '11234/1-6316';
export const API_BASE = 'https://lindat.mff.cuni.cz/repository/server/api/core/metadatabitstreams/search/byHandle';

export function selectReleaseArchive(payload, version = '2.19') {
  const items = payload?._embedded?.metadatabitstreams;
  if (!Array.isArray(items)) {
    throw new Error('LINDAT response is missing _embedded.metadatabitstreams');
  }
  const prefix = `ud-treebanks-v${version}.`;
  const candidates = items.filter(item =>
    typeof item?.name === 'string' &&
    item.name.startsWith(prefix) &&
    typeof item?.href === 'string' &&
    item.href.length > 0
  );
  if (candidates.length === 0) {
    throw new Error(`No UD ${version} archive bitstream found for handle ${HANDLE}`);
  }
  const rank = item => {
    const name = item.name.toLowerCase();
    if (name.endsWith('.tgz') || name.endsWith('.tar.gz')) return 0;
    if (name.endsWith('.zip')) return 1;
    return 2;
  };
  return [...candidates].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name))[0];
}

export function buildReport(payload, retrievedAt = new Date().toISOString()) {
  const bitstream = selectReleaseArchive(payload);
  return {
    schemaVersion: 1,
    source: 'LINDAT/CLARIAH-CZ DSpace REST API',
    handle: HANDLE,
    release: 'UD 2.19',
    retrievedAt,
    verification: 'official-bitstream-metadata-observed; archive-not-downloaded',
    bitstream: {
      id: bitstream.id ?? null,
      name: bitstream.name,
      sizeBytes: bitstream.size != null && Number.isFinite(Number(bitstream.size)) ? Number(bitstream.size) : null,
      checksum: bitstream.checksum ?? null,
      checksumAlgorithm: bitstream.checksumAlgorithm ?? bitstream.checksumAlgorithmName ?? null,
      href: bitstream.href
    },
    limitations: [
      'This report records metadata returned by the official LINDAT API; it does not independently hash the archive bytes.',
      'No treebank files are downloaded or imported by this workflow.',
      'Underlying sentence-text rights remain unverified and no runtime, training or redistribution use is approved.'
    ]
  };
}

async function main() {
  const url = new URL(API_BASE);
  url.searchParams.set('handle', HANDLE);
  url.searchParams.set('fileGrpType', 'ORIGINAL');
  url.searchParams.set('size', '200');
  const response = await fetch(url, { signal: AbortSignal.timeout(30000), headers: { accept: 'application/json' } });
  if (!response.ok) throw new Error(`LINDAT API returned HTTP ${response.status}`);
  const payload = await response.json();
  const report = buildReport(payload);
  const output = process.argv[2] || 'ud-2.19-lindat-bitstream.json';
  await writeFile(output, `${JSON.stringify(report, null, 2)}\\n`, 'utf8');
  process.stdout.write(`Resolved ${report.bitstream.name}; size=${report.bitstream.sizeBytes ?? 'not supplied'}; checksum=${report.bitstream.checksum ?? 'not supplied'}\\n`);
  process.stdout.write(`Wrote metadata report to ${output} (archive not downloaded).\\n`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch(error => {
    process.stderr.write(`UD release metadata verification failed: ${error.message}\\n`);
    process.exitCode = 1;
  });
}
