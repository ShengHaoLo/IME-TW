import { test, expect } from '@playwright/test';

const bridge = () => {
  window.AndroidIME = {
    getTheme: () => 'light',
    getKbdMode: () => 'dachen',
    getOrder: () => null,
    getOff: () => null,
    getHakDialect: () => null,
    getNumSelect: () => false,
    getNumberRow: () => false,
    getOneHand: () => 'off',
    getOneHandWidth: () => 80,
    getGlide: () => true,
    isSensitive: () => false,
    commit: () => {},
    setComposingText: () => {},
    finishComposingText: () => {},
    deleteBefore: () => {},
    moveCaret: () => {},
    showInputMethodPicker: () => {},
    setOrder: () => {},
    setOff: () => {},
    setHakDialect: () => {},
    setNumSelect: () => {},
    setNumberRow: () => {},
    setOneHand: () => {},
    setOneHandWidth: () => {},
    setGlide: () => {},
  };
};

async function openDachen(page) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(bridge);
  await page.goto('/');
  await page.waitForFunction(() => document.body.classList.contains('ime-mode') &&
    document.querySelector('#kbd .key[data-key="ㄅ"]'));
}

const cycles = {
  'ㄅ': ['ㆠ', 'ㆴ'], 'ㄈ': ['ㄪ'], 'ㄉ': ['ㄉ̥', 'ㆵ'], 'ㄌ': ['ㆹ'],
  'ㄍ': ['ㆣ', 'ㆻ'], 'ㄎ': ['ㄫ', 'ㆶ'], 'ㄏ': ['ㆸ', 'ㆷ'],
  'ㄐ': ['ㆢ'], 'ㄑ': ['ㄬ'], 'ㄒ': ['ㆺ'], 'ㄗ': ['ㆡ'],
  'ㄧ': ['ㆪ'], 'ㄨ': ['ㆫ'], 'ㄩ': ['ㆨ'], 'ㄚ': ['ㆩ'],
  'ㄛ': ['ㆦ'], 'ㄜ': ['ㆧ'], 'ㄝ': ['ㆤ'], 'ㄞ': ['ㆮ'],
  'ㄟ': ['ㆥ'], 'ㄠ': ['ㆯ'], 'ㄡ': ['ㆱ'], 'ㄢ': ['ㆰ'],
  'ㄣ': ['ㆬ'], 'ㄤ': ['ㆭ'], 'ㄥ': ['ㆲ'], 'ㄦ': ['ㄭ'],
};

for (const [base, variants] of Object.entries(cycles)) {
  test(`Dachen on-screen cycle ${base} reaches every documented variant and stops`, async ({ page }) => {
    await openDachen(page);
    const key = page.locator('#kbd .key[data-key="' + base + '"]');
    await expect(key).toBeVisible();
    await key.click();
    await expect(page.locator('#buffer')).toHaveText(base);
    for (const variant of variants) {
      await key.click();
      await expect(page.locator('#buffer')).toHaveText(variant);
    }
    await key.click();
    // Once the final configured variant is reached, the next tap starts a
    // fresh base symbol; it must not wrap or replace the terminal variant.
    await expect(page.locator('#buffer')).toHaveText(`${variants.at(-1)}${base}`);
  });
}
