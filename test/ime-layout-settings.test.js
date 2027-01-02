import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const app = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../style.css', import.meta.url), 'utf8');

test('function menu and settings open separate surfaces', () => {
  assert.match(html, /id="menu"/);
  assert.match(html, /id="settings-panel"/);
  assert.ok(html.indexOf('id="settings-panel"') < html.indexOf('id="buffer"'), 'settings tools stay inline in the composer before the key rows');
  assert.match(app, /function openMenu\(section = 'language'\)/);
  const menuOpen = app.slice(app.indexOf('function openMenu(section = \'language\')'), app.indexOf('function closeMenu()'));
  assert.doesNotMatch(menuOpen, /commitRaw\(\)/, 'opening tools must preserve composing text');
  assert.match(app, /function openSettings\(section = 'keyboard'\)/);
  assert.match(app, /function-settings'\)\?\.addEventListener\('pointerdown',[\s\S]*?openSettings\(\)/);
});

test('settings are split into short category panels', () => {
  for (const tab of ['keyboard', 'input', 'layout']) {
    assert.match(html, new RegExp('data-settings-tab="' + tab + '"'));
    assert.match(html, new RegExp('data-settings-panel="' + tab + '"'));
  }
  assert.match(app, /data-settings-tab/);
});

test('candidate expansion and language controls use touch-safe handlers', () => {
  assert.match(app, /candidate-expand'\)\?\.addEventListener\('click'/);
  assert.match(app, /function-language'\)\?\.addEventListener\('click'/);
  assert.match(html, /id="language-panel"/);
  assert.match(html, /id="emoji-panel"/);
  assert.match(app, /function openLanguagePanel\(\)/);
  assert.match(app, /function openEmojiPanel\(\)/);
});

test('IME keyboard is full width unless one-hand mode is explicitly selected', () => {
  assert.match(css, /body\.ime-mode\[data-onehand="off"\][\s\S]*?#kbd \{ width:100%/);
  assert.match(css, /body\.ime-mode #kbd \.row \{ width:100%/);
  assert.match(css, /@media \(max-width:360px\)/);
  assert.match(css, /@media \(orientation:landscape\)/);
});

test('settings sheet wraps long labels and respects safe areas', () => {
  assert.match(css, /overflow-wrap:anywhere/);
  assert.match(css, /env\(safe-area-inset-bottom\)/);
  assert.match(css, /max-height:min\(68dvh,520px\)/);
  assert.match(css, /settings-open #function-row \{ display:none; \}/);
  assert.match(app, /classList\.add\('settings-open'\)/);
});

// CI trigger: keep this regression suite attached to the complete UI-fix snapshot.


test('Android IME distributes keyboard rows across the available viewport', () => {
  assert.match(css, /body\.ime-mode main \{[\s\S]*?height:100dvh/);
  assert.match(css, /body\.ime-mode #kbd \{[\s\S]*?flex:1 1 auto/);
  assert.match(css, /body\.ime-mode #kbd \.row \{[\s\S]*?flex:1 1 0/);
  assert.match(css, /safe-area-inset-bottom/);
});

test('QWERTY and Dachen keycap legends have stable separate positions', () => {
  assert.match(css, /body\.ime-mode \.key \.lbl \{[\s\S]*?font-weight:600/);
  assert.match(css, /body\.ime-mode \.key \.hint \{[\s\S]*?left:4px/);
  assert.match(css, /white-space:nowrap/);
});

test('candidate strip protects the scroll area and expansion hit target', () => {
  assert.match(css, /body\.ime-mode #candidate-strip #cands \{[\s\S]*?min-width:0/);
  assert.match(css, /overscroll-behavior-x:contain/);
  assert.match(css, /body\.ime-mode #candidate-strip #candidate-expand \{[\s\S]*?min-width:36px/);
});
