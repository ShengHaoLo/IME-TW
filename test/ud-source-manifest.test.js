import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const manifest = JSON.parse(readFileSync(
  new URL('../data/syntax/sources/ud-zh-gsd-2.19.json', import.meta.url),
  'utf8'
));

test('pins the official UD 2.19 release identity without claiming a local archive copy', () => {
  assert.equal(manifest.dataset.release, 'UD 2.19');
  assert.equal(manifest.dataset.releaseDate, '2026-11-15');
  assert.equal(manifest.dataset.releaseHandle, '11234/1-6316');
  assert.equal(manifest.archiveVerification.downloaded, false);
  assert.equal(manifest.archiveVerification.archiveSha256, null);
  assert.equal(manifest.repositorySnapshot.confirmedIdenticalToUd219Archive, false);
});

test('keeps annotation license separate from underlying text rights', () => {
  assert.equal(manifest.license.annotationLayer, 'CC BY-SA 4.0');
  assert.equal(manifest.license.underlyingTextRights, 'unverified');
  assert.equal(manifest.license.redistributionApproved, false);
});

test('prevents unapproved raw corpus, runtime and training use', () => {
  assert.equal(manifest.projectUse.rawCorpusImported, false);
  assert.equal(manifest.projectUse.runtimeUseApproved, false);
  assert.equal(manifest.projectUse.trainingUseApproved, false);
});

test('records the pinned official validator and its warning transparently', () => {
  assert.match(manifest.validator.commit, /^[0-9a-f]{40}$/);
  assert.equal(manifest.validator.syntheticFixturePassed, true);
  assert.equal(manifest.validator.warningCount, 1);
});
