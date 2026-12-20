import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const layout = readFileSync(new URL('../src/layout.js', import.meta.url), 'utf8');
const app = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../style.css', import.meta.url), 'utf8');

test('QWERTY rows remain fixed and independent of candidate rendering', () => {
  assert.match(layout, /export const ROWS = \['1234567890', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm'\]/);
  assert.match(app, /row\(\.\.\.chars\(ROWS\[0\]\)\),\s*row\(\.\.\.chars\(ROWS\[1\]\)\),\s*row\(\.\.\.chars\(ROWS\[2\]\)\),\s*row\(shiftBtn, \.\.\.chars\(ROWS\[3\]\), back\)/);
  assert.match(css, /#kbd\s*\{[^}]*display:\s*flex;[^}]*flex-direction:\s*column;/s);
  assert.match(css, /\.row\s*\{[^}]*display:\s*flex;[^}]*flex-wrap:\s*nowrap;/s);
  assert.match(css, /\.key\s*\{[^}]*flex:\s*1 1 0;[^}]*min-width:\s*0;/s);
});

test('period remains before Enter and slash stays at a deterministic symbol-row index', () => {
  assert.match(app, /characterKey\('\.'\s*,\s*typePunct\),\s*enter/);
  assert.ok(layout.includes("export const SYM_ROWS = ['，。、？！：；…～—', '「」『』（）【】《》', '“”‘’()[]{}', '@#$%&*+=/']"));
});
