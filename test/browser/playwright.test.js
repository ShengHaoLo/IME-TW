import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';

const baseURL = process.env.BASE_URL || 'http://127.0.0.1:8080';
const outputDir = 'test-results';

async function inspectKeyboard(page, viewportName) {
  const result = await page.locator('#kbd').evaluate((kbd) => {
    const bounds = kbd.getBoundingClientRect();
    const rows = [...kbd.querySelectorAll(':scope > .row')];
    return {
      keyboard: { left: bounds.left, right: bounds.right, width: bounds.width },
      rows: rows.map((row) => {
        const style = getComputedStyle(row);
        const rowRect = row.getBoundingClientRect();
        const keys = [...row.querySelectorAll(':scope > .key')].map((key) => {
          const rect = key.getBoundingClientRect();
          return { text: key.textContent.trim(), left: rect.left, right: rect.right, width: rect.width };
        });
        return { flexWrap: style.flexWrap, display: style.display, left: rowRect.left, right: rowRect.right, keys };
      }),
    };
  });

  assert.ok(result.rows.length >= 5, viewportName + ': expected at least five keyboard rows');
  for (const [rowIndex, row] of result.rows.entries()) {
    assert.equal(row.display, 'flex', viewportName + ': row ' + (rowIndex + 1) + ' must use flex layout');
    assert.equal(row.flexWrap, 'nowrap', viewportName + ': row ' + (rowIndex + 1) + ' must not wrap');
    for (const [keyIndex, key] of row.keys.entries()) {
      assert.ok(key.width > 0, viewportName + ': key ' + (keyIndex + 1) + ' must be visible');
      assert.ok(key.left >= result.keyboard.left - 1, viewportName + ': key escaped keyboard left edge');
      assert.ok(key.right <= result.keyboard.right + 1, viewportName + ': key escaped keyboard right edge');
      if (keyIndex > 0) {
        assert.ok(key.left >= row.keys[keyIndex - 1].right - 1,
          viewportName + ': keys overlap or reorder in row ' + (rowIndex + 1));
      }
    }
  }
  return result;
}

test('IME-TW browser regression: responsive keyboard, composition, and symbol keys', async () => {
  await mkdir(outputDir, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  const pageErrors = [];

  try {
    for (const viewport of [
      { name: 'mobile-320', width: 320, height: 780 },
      { name: 'mobile-390', width: 390, height: 844 },
      { name: 'desktop-1280', width: 1280, height: 900 },
    ]) {
      const context = await browser.newContext({
        viewport: { width: viewport.width, height: viewport.height },
        deviceScaleFactor: viewport.width < 500 ? 2 : 1,
        isMobile: viewport.width < 500,
        hasTouch: viewport.width < 500,
      });
      await context.tracing.start({ screenshots: true, snapshots: true, sources: true });
      const page = await context.newPage();
      page.on('pageerror', (error) => pageErrors.push(viewport.name + ': ' + error.message));

      try {
        await page.goto(baseURL, { waitUntil: 'networkidle' });
        await page.locator('#kbd .row').first().waitFor();
        await page.waitForTimeout(300);

        const initial = await inspectKeyboard(page, viewport.name);
        const initialOrder = initial.rows.map((row) => row.keys.map((key) => key.text));

        await page.locator('#kbd .row:nth-child(2) .key').first().click();
        await page.waitForFunction(() => document.querySelector('#buffer')?.textContent === 'q');
        const afterTyping = await inspectKeyboard(page, viewport.name + '-after-typing');
        assert.deepEqual(
          afterTyping.rows.map((row) => row.keys.map((key) => key.text)),
          initialOrder,
          viewport.name + ': keyboard order changed after composition rendering',
        );
        await page.screenshot({ path: outputDir + '/' + viewport.name + '.png', fullPage: true });

        await page.locator('#kbd .row:last-child .key').nth(1).click();
        await page.waitForTimeout(100);
        const symbolRows = await inspectKeyboard(page, viewport.name + '-symbols');
        const symbolLastRow = symbolRows.rows[3].keys.map((key) => key.text);
        const slashIndex = symbolLastRow.findIndex((key) => key.includes('/'));
        assert.ok(slashIndex >= 0, viewport.name + ': slash key missing from symbol row');
        assert.equal(slashIndex, symbolLastRow.length - 2,
          viewport.name + ': slash must remain immediately before the fixed Backspace key');
        await page.screenshot({ path: outputDir + '/' + viewport.name + '-symbols.png', fullPage: true });
      } finally {
        await context.tracing.stop({ path: outputDir + '/' + viewport.name + '-trace.zip' });
        await context.close();
      }
    }
    assert.deepEqual(pageErrors, [], 'browser runtime errors detected');
  } finally {
    await browser.close();
  }
});
