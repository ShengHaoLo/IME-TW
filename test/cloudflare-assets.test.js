import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { buildCloudflareAssets, RUNTIME_DICTIONARIES } from '../scripts/build-cloudflare-assets.mjs';

async function put(root, path, content) {
  const target = resolve(root, path);
  await mkdir(resolve(target, '..'), { recursive: true });
  await writeFile(target, content, 'utf8');
}

async function fixture() {
  const root = await mkdtemp(resolve(tmpdir(), 'ime-tw-cloudflare-'));
  const files = {
    'index.html': '<script type="module" src="src/app.js"></script>',
    'style.css': 'body { color: black; } @font-face { src: url(./assets/font.woff2); }',
    'manifest.webmanifest': '{"name":"IME-TW"}',
    'sw.js': "const ASSETS = ['./', 'index.html', 'style.css', 'src/app.js', 'privacy.html', 'licenses.html', 'manifest.webmanifest', 'icons/icon.svg'];",
    'privacy.html': '<h1>Privacy</h1>',
    'licenses.html': '<h1>Licenses</h1>',
    'icons/icon.svg': '<svg></svg>',
    'assets/font.woff2': 'font-bytes',
    'src/app.js': "import './engine.js'; const load = () => import('./feature.js');",
    'src/engine.js': "import { helper } from './helper.js'; export { helper };",
    'src/helper.js': 'export const helper = true;',
    'src/feature.js': 'export const feature = true;',
    'data/unlisted.tsv': 'must not ship',
    'data/ind/unlisted.tsv': 'must not ship',
    'README.md': 'must not ship',
    'docs/private.md': 'must not ship',
    'test/leak.test.js': 'must not ship',
    '.github/workflows/ci.yml': 'must not ship',
    'tools/import.py': 'must not ship',
    'data/source.csv': 'must not ship',
  };
  for (const [path, content] of Object.entries(files)) await put(root, path, content);
  for (const path of RUNTIME_DICTIONARIES) await put(root, path, 'word\\treading\\n');
  return { root, files };
}

test('Cloudflare asset bundle follows runtime imports and ships only runtime dictionaries', async () => {
  const { root } = await fixture();
  const destination = resolve(root, 'dist');
  const result = await buildCloudflareAssets({ root, destination });

  for (const path of [
    'index.html', 'style.css', 'assets/font.woff2', 'manifest.webmanifest', 'sw.js',
    'privacy.html', 'licenses.html', 'icons/icon.svg',
    'src/app.js', 'src/engine.js', 'src/helper.js', 'src/feature.js',
    ...RUNTIME_DICTIONARIES, '_headers',
  ]) {
    await readFile(resolve(destination, path));
    assert.ok(result.files.includes(path), path + ' should be in the deployment bundle');
  }

  for (const path of [
    'README.md', 'docs/private.md', 'test/leak.test.js',
    '.github/workflows/ci.yml', 'tools/import.py', 'data/source.csv',
    'data/unlisted.tsv', 'data/ind/unlisted.tsv',
  ]) {
    await assert.rejects(readFile(resolve(destination, path)), { code: 'ENOENT' });
  }

  assert.match(await readFile(resolve(destination, '_headers'), 'utf8'), /X-Robots-Tag: noindex/);
});

test('Cloudflare asset bundle fails closed when a runtime import is missing', async () => {
  const { root } = await fixture();
  await put(root, 'src/app.js', "import './missing-runtime-module.js';");
  await assert.rejects(
    buildCloudflareAssets({ root, destination: resolve(root, 'dist') }),
    /Cannot resolve local runtime import/,
  );
});


test('Cloudflare asset bundle fails closed when an allowlisted dictionary is missing', async () => {
  const { root } = await fixture();
  const { rm } = await import('node:fs/promises');
  await rm(resolve(root, 'data/ind/ami.tsv'));
  await assert.rejects(
    buildCloudflareAssets({ root, destination: resolve(root, 'dist') }),
    /Missing required runtime file: data\/ind\/ami\.tsv/,
  );
});
