import { copyFile, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const DEFAULT_ROOT = resolve(SCRIPT_DIR, '..');
const STATIC_FILES = [
  'index.html',
  'style.css',
  'manifest.webmanifest',
  'sw.js',
  'privacy.html',
  'licenses.html',
  'icons/icon.svg',
];
const IMPORT_PATTERNS = [
  /\b(?:import|export)\s+(?:[^'"]*?\s+from\s*)?['"](\.{1,2}\/[^'"]+)['"]/g,
  /\bimport\s*\(\s*['"](\.{1,2}\/[^'"]+)['"]\s*\)/g,
];

function assertInside(base, target, label) {
  const rel = relative(base, target);
  if (!rel || rel === '.' || rel.startsWith('..' + sep) || rel === '..' || isAbsolute(rel)) {
    throw new Error(label + ' must be a child of the repository root');
  }
}

async function exists(path) {
  try {
    await readFile(path);
    return true;
  } catch (error) {
    if (error.code === 'ENOENT') return false;
    throw error;
  }
}

async function resolveModule(root, fromFile, specifier) {
  const base = resolve(dirname(fromFile), specifier);
  const candidates = [base, base + '.js', base + '.mjs', resolve(base, 'index.js')];
  for (const candidate of candidates) {
    assertInside(root, candidate, 'Imported module');
    if (await exists(candidate)) return candidate;
  }
  throw new Error('Cannot resolve local runtime import ' + specifier + ' from ' + relative(root, fromFile));
}

async function collectModuleGraph(root, entry) {
  const pending = [resolve(root, entry)];
  const visited = new Set();
  while (pending.length) {
    const file = pending.pop();
    if (visited.has(file)) continue;
    assertInside(root, file, 'Runtime module');
    if (!(await exists(file))) throw new Error('Missing runtime module: ' + relative(root, file));
    visited.add(file);
    const source = await readFile(file, 'utf8');
    for (const pattern of IMPORT_PATTERNS) {
      pattern.lastIndex = 0;
      for (const match of source.matchAll(pattern)) {
        const specifier = match[1];
        if (specifier.startsWith('./') || specifier.startsWith('../')) {
          pending.push(await resolveModule(root, file, specifier));
        }
      }
    }
  }
  return [...visited].sort();
}

async function walkFiles(directory) {
  const files = [];
  let entries;
  try {
    entries = await readdir(directory, { withFileTypes: true });
  } catch (error) {
    if (error.code === 'ENOENT') return files;
    throw error;
  }
  for (const entry of entries) {
    const path = resolve(directory, entry.name);
    if (entry.isDirectory()) files.push(...await walkFiles(path));
    else if (entry.isFile()) files.push(path);
  }
  return files;
}

async function copyRelative(root, destination, relativePath) {
  const source = resolve(root, relativePath);
  assertInside(root, source, 'Source asset');
  if (!(await exists(source))) throw new Error('Missing runtime asset: ' + relativePath);
  const target = resolve(destination, relativePath);
  await mkdir(dirname(target), { recursive: true });
  await copyFile(source, target);
  return relativePath;
}

async function readCssAssets(root) {
  const css = await readFile(resolve(root, 'style.css'), 'utf8');
  const paths = new Set();
  for (const match of css.matchAll(/url\\(\\s*(['"]?)(.*?)\\1\\s*\\)/g)) {
    const raw = match[2].trim();
    if (!raw || raw.startsWith('data:') || raw.startsWith('#')) continue;
    if (/^(?:https?:)?\\/\\//i.test(raw) || /^(?:blob:|javascript:)/i.test(raw)) {
      throw new Error('External CSS assets are not allowed in the offline runtime: ' + raw);
    }
    const pathname = decodeURIComponent(raw.split(/[?#]/, 1)[0]);
    const relativePath = pathname.replace(/^\\/+/, '').replace(/^\\.\\//, '');
    if (relativePath) paths.add(relativePath);
  }
  return [...paths].sort();
}

async function readServiceWorkerAssets(root) {
  const source = await readFile(resolve(root, 'sw.js'), 'utf8');
  const match = source.match(/const\s+ASSETS\s*=\s*\[([\s\S]*?)\]\s*;/);
  if (!match) throw new Error('Cannot find the service-worker ASSETS list');
  return [...match[1].matchAll(/['"]([^'"]+)['"]/g)]
    .map((item) => item[1])
    .map((path) => path === './' ? 'index.html' : path.replace(/^\.\//, ''));
}

export async function buildCloudflareAssets({
  root = DEFAULT_ROOT,
  destination = resolve(root, 'dist'),
} = {}) {
  root = resolve(root);
  destination = resolve(destination);
  assertInside(root, destination, 'Output directory');

  const required = [...STATIC_FILES, 'src/app.js', 'data/freq.tsv'];
  for (const path of required) {
    if (!(await exists(resolve(root, path)))) throw new Error('Missing required runtime file: ' + path);
  }

  await rm(destination, { recursive: true, force: true });
  await mkdir(destination, { recursive: true });
  const copied = new Set();

  for (const path of STATIC_FILES) copied.add(await copyRelative(root, destination, path));

  for (const path of await readCssAssets(root)) {
    copied.add(await copyRelative(root, destination, path));
  }

  const serviceWorkerAssets = await readServiceWorkerAssets(root);
  for (const path of serviceWorkerAssets) copied.add(await copyRelative(root, destination, path));

  const modules = await collectModuleGraph(root, 'src/app.js');
  for (const absolutePath of modules) {
    copied.add(await copyRelative(root, destination, relative(root, absolutePath).split(sep).join('/')));
  }

  const dataFiles = (await walkFiles(resolve(root, 'data')))
    .filter((path) => path.endsWith('.tsv'))
    .sort();
  if (!dataFiles.some((path) => relative(root, path).split(sep).join('/') === 'data/freq.tsv')) {
    throw new Error('The runtime frequency dictionary data/freq.tsv was not included');
  }
  for (const absolutePath of dataFiles) {
    copied.add(await copyRelative(root, destination, relative(root, absolutePath).split(sep).join('/')));
  }

  const headersPath = resolve(destination, '_headers');
  await writeFile(headersPath, '/*\n  X-Robots-Tag: noindex, nofollow\n', 'utf8');
  copied.add('_headers');

  return {
    destination,
    files: [...copied].sort(),
    count: copied.size,
  };
}

const invoked = process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url;
if (invoked) {
  buildCloudflareAssets()
    .then((result) => process.stdout.write('Prepared ' + result.count + ' runtime assets in ' + result.destination + '\n'))
    .catch((error) => {
      process.stderr.write(error.stack + '\n');
      process.exitCode = 1;
    });
}
