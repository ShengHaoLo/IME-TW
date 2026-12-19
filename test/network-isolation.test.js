import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

// Architecture rule: the keyboard never uses the network. Only the app
// update checker may, and only to github.com. INTERNET permission is
// app-level on Android, so isolation is enforced in code and checked here.
const kt = (f) => readFileSync(new URL(`../android/app/src/main/java/org/shenghaolo/imetw/${f}`, import.meta.url), 'utf8');

test('IME service has no network APIs and seals the WebView to local assets', () => {
  const s = kt('ImeService.kt');
  assert.doesNotMatch(s, /HttpURLConnection|java\.net\.URL|OkHttp|Socket/);
  assert.match(s, /appassets\.androidplatform\.net/);
  assert.match(s, /shouldInterceptRequest/);
  assert.match(s, /shouldOverrideUrlLoading/);
  assert.match(s, /allowFileAccess = false/);
  // The only URL the keyboard loads is the bundled local page.
  const urls = [...s.matchAll(/https?:\/\/[^"\s]+/g)].map((m) => m[0]);
  assert.deepEqual(urls, ['https://appassets.androidplatform.net/assets/ime/index.html']);
});

test('only UpdateChecker touches the network, hard-scoped to github.com', () => {
  const dir = new URL('../android/app/src/main/java/org/shenghaolo/imetw/', import.meta.url);
  for (const f of readdirSync(dir)) {
    if (!f.endsWith('.kt') || f === 'UpdateChecker.kt') continue;
    assert.doesNotMatch(kt(f), /HttpURLConnection|java\.net\.URL/, `${f} must not use the network`);
  }
  const u = kt('UpdateChecker.kt');
  const urls = [...u.matchAll(/https:\/\/[^"\s]+/g)].map((m) => m[0]);
  assert.ok(urls.length >= 2);
  for (const url of urls) {
    assert.match(url, /^https:\/\/github\.com\/ShengHaoLo\/IME-TW\/releases\/download\/android-latest\//);
  }
});

test('keyboard JS has no remote URLs (fetch is same-origin local data only)', () => {
  const dir = new URL('../src/', import.meta.url);
  for (const f of readdirSync(dir)) {
    if (!f.endsWith('.js')) continue;
    const s = readFileSync(new URL(f, dir), 'utf8');
    assert.doesNotMatch(s, /https?:\/\//, `${f} must not reference remote URLs`);
    assert.doesNotMatch(s, /WebSocket|sendBeacon/, `${f} must not open network channels`);
  }
});
