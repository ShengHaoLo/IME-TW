import { test, expect } from '@playwright/test';

const bridge = () => {
  window.AndroidIME = {
    getTheme: () => 'light',
    getKbdMode: () => 'qwerty',
    getOrder: () => null,
    getOff: () => null,
    getHakDialect: () => null,
    getNumSelect: () => false,
    getOneHand: () => 'off',
    getOneHandWidth: () => 80,
    getGlide: () => true,
    isSensitive: () => false,
    commit: () => {},
    deleteBefore: () => {},
    moveCaret: () => {},
    showInputMethodPicker: () => {},
    setOrder: () => {},
    setOff: () => {},
    setHakDialect: () => {},
    setNumSelect: () => {},
    setOneHand: () => {},
    setOneHandWidth: () => {},
    setGlide: () => {},
  };
};

async function openIme(page, width, height) {
  await page.setViewportSize({ width, height });
  await page.addInitScript(bridge);
  await page.goto('/');
  await page.waitForFunction(() => document.body.classList.contains('ime-mode') &&
    document.querySelectorAll('#kbd .key').length >= 30);
}

const viewports = [
  { width: 320, height: 740, name: '320px narrow phone' },
  { width: 360, height: 800, name: '360px phone' },
  { width: 390, height: 844, name: '390px phone' },
  { width: 411, height: 915, name: '411px wide phone' },
  { width: 844, height: 390, name: 'landscape phone' },
];

for (const viewport of viewports) {
  test(`real IME layout fits ${viewport.name}`, async ({ page }) => {
    await openIme(page, viewport.width, viewport.height);
    const metrics = await page.evaluate(() => {
      const keyboard = document.querySelector('#kbd').getBoundingClientRect();
      const keys = [...document.querySelectorAll('#kbd .key')].map((key) => {
        const r = key.getBoundingClientRect();
        return { left: r.left, right: r.right, width: r.width, height: r.height };
      });
      return {
        viewport: window.innerWidth,
        documentWidth: document.documentElement.scrollWidth,
        keyboard: { left: keyboard.left, right: keyboard.right, width: keyboard.width, height: keyboard.height },
        keys,
      };
    });
    expect(metrics.documentWidth).toBeLessThanOrEqual(metrics.viewport + 1);
    expect(metrics.keyboard.left).toBeGreaterThanOrEqual(-1);
    expect(metrics.keyboard.right).toBeLessThanOrEqual(metrics.viewport + 1);
    expect(metrics.keys.length).toBeGreaterThanOrEqual(30);
    for (const key of metrics.keys) {
      expect(key.left).toBeGreaterThanOrEqual(-1);
      expect(key.right).toBeLessThanOrEqual(metrics.viewport + 1);
      expect(key.width).toBeGreaterThan(20);
      expect(key.height).toBeGreaterThan(20);
    }
  });
}

test('symbol slash stays to the right of period after candidate state changes', async ({ page }) => {
  await openIme(page, 390, 844);
  const slash = page.locator('#kbd .key[data-key="/"]');
  const period = page.locator('#kbd .key[data-key="."]');
  await expect(slash).toBeVisible();
  await expect(period).toBeVisible();
  const before = await Promise.all([slash.boundingBox(), period.boundingBox()]);
  expect(before[0].x + before[0].width / 2).toBeGreaterThan(before[1].x + before[1].width / 2);
  await page.locator('#kbd .key[data-key="t"]').click();
  await page.locator('#kbd .key[data-key="a"]').click();
  await page.locator('#kbd .key[data-key="i"]').click();
  const after = await Promise.all([slash.boundingBox(), period.boundingBox()]);
  expect(after[0].x).toBeCloseTo(before[0].x, 0);
  expect(after[1].x).toBeCloseTo(before[1].x, 0);
});

test('menu and settings are distinct; settings tabs switch content', async ({ page }) => {
  await openIme(page, 390, 844);
  await page.locator('#function-settings').click();
  await expect(page.locator('#settings-panel')).toBeVisible();
  await expect(page.locator('#menu')).toBeHidden();
  await page.locator('[data-settings-tab="input"]').click();
  await expect(page.locator('[data-settings-panel="input"]')).toBeVisible();
  await expect(page.locator('[data-settings-panel="keyboard"]')).toBeHidden();
  await page.locator('#settings-close').click();
  await expect(page.locator('#settings-panel')).toBeHidden();
  await page.locator('#function-menu').click();
  await expect(page.locator('#menu')).toBeVisible();
  await expect(page.locator('#settings-panel')).toBeHidden();
});

test('opening the emoji menu preserves an active composition', async ({ page }) => {
  await openIme(page, 390, 844);
  await page.locator('#kbd .key[data-key="t"]').click();
  await page.locator('#kbd .key[data-key="a"]').click();
  await page.locator('#kbd .key[data-key="i"]').click();
  await page.locator('#kbd .key[data-key="5"]').click();
  await expect(page.locator('#buffer')).toContainText('tai5');
  await page.locator('#kbd .key.fn').filter({ hasText: '😊' }).click();
  await expect(page.locator('#menu')).toBeVisible();
  await expect(page.locator('#buffer')).toContainText('tai5');
});

test('language picker and candidate expansion expose state changes', async ({ page }) => {
  await openIme(page, 390, 844);
  await page.locator('#function-language').click();
  await expect(page.locator('#prio-pop')).toBeVisible();
  await page.locator('#function-settings').dispatchEvent('pointerdown');
  await expect(page.locator('#settings-panel')).toBeVisible();
  await page.locator('#settings-close').dispatchEvent('pointerdown');
  await expect(page.locator('#settings-panel')).toBeHidden();
  await page.locator('#kbd .key[data-key="t"]').click();
  await page.locator('#kbd .key[data-key="a"]').click();
  await page.locator('#kbd .key[data-key="i"]').click();
  await page.locator('#kbd .key[data-key="5"]').click();
  await page.locator('#candidate-expand').dispatchEvent('pointerdown');
  await expect(page.locator('#candidate-expand')).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#candidate-page')).toBeVisible();
});
