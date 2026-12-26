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
    setComposingText: (text) => (window.__composingText ||= []).push(text),
    finishComposingText: () => (window.__composingFinished = true),
    deleteBefore: () => {},
    moveCaret: () => {},
    showInputMethodPicker: () => {},
    setOrder: () => {},
    setOff: () => {},
    setHakDialect: () => {},
    setNumSelect: () => {},
    getNumberRow: () => false,
    setNumberRow: (on) => { window.__numberRow = on; },
    setOneHand: () => {},
    setOneHandWidth: () => {},
    setGlide: () => {},
  };
};

async function pressDigit(page, digit) {
  const keyForDigit = { '1':'q', '2':'w', '3':'e', '4':'r', '5':'t', '6':'y', '7':'u', '8':'i', '9':'o', '0':'p' };
  const key = page.locator('#kbd .key[data-key="' + keyForDigit[digit] + '"]');
  const box = await key.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(450);
  const item = page.locator('#popup span').filter({ hasText: new RegExp('^' + digit + String.fromCharCode(36)) });
  await expect(item).toBeVisible();
  const itemBox = await item.boundingBox();
  await page.mouse.move(itemBox.x + itemBox.width / 2, itemBox.y + itemBox.height / 2);
  await page.mouse.up();
}
async function openIme(page, width, height, keyboardMode = 'qwerty') {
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

test('web Preview exposes both keyboard layouts and remembers 大千 selection', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.locator('#function-settings').click();
  await expect(page.locator('#settings-panel')).toBeVisible();
  const picker = page.locator('#keyboard-layout-select');
  await expect(picker).toBeVisible();
  await picker.locator('[data-kbd="dachen"]').click();
  await expect(page.locator('#kbd .key[data-key="ㄅ"]')).toBeVisible();
  await expect(picker.locator('[data-kbd="dachen"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#toggle-number-row')).toBeDisabled();
  await picker.locator('[data-kbd="qwerty"]').click();
  await expect(page.locator('#toggle-number-row')).toBeEnabled();
  await picker.locator('[data-kbd="dachen"]').click();
  await page.reload();
  await expect(page.locator('#kbd .key[data-key="ㄅ"]')).toBeVisible();
});

test('Android browser with a partial theme bridge keeps the web layout picker', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    // Browser wrappers may expose theme integration without the native IME
    // host-editing API. This must not switch the page into native IME mode.
    window.AndroidIME = { getTheme: () => 'dark' };
  });
  await page.goto('/');
  await page.locator('#function-settings').click();
  const picker = page.locator('#keyboard-layout-select');
  await expect(picker).toBeVisible();
  await picker.locator('[data-kbd="dachen"]').click();
  await expect(page.locator('#kbd .key[data-key="ㄅ"]')).toBeVisible();
  await expect(picker.locator('[data-kbd="dachen"]')).toHaveAttribute('aria-pressed', 'true');
});

test('native Android layout is selected by the system IME service, not the web picker', async ({ page }) => {
  await openIme(page, 390, 844, 'qwerty');
  await page.locator('#function-settings').click();
  await expect(page.locator('#keyboard-layout-select')).toBeHidden();
  await expect(page.locator('#kbd .key[data-key="q"]')).toBeVisible();
});

test('optional QWERTY number row toggles and persists in web Preview', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.locator('#function-settings').click();
  const toggle = page.locator('#toggle-number-row');
  await expect(toggle).toBeVisible();
  await expect(page.locator('#kbd .number-row')).toHaveCount(0);
  await toggle.click();
  await expect(page.locator('#kbd .number-row .key')).toHaveCount(10);
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await expect(toggle).toHaveText('隱藏數字列');
  await page.reload();
  await expect(page.locator('#kbd .number-row .key')).toHaveCount(10);
});

test('number row routes composing digits to candidate selection when enabled', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.locator('#function-settings').click();
  await page.locator('[data-settings-tab="keyboard"]').click();
  await page.locator('#toggle-number-row').click();
  await page.locator('[data-settings-tab="input"]').click();
  await page.locator('#toggle-numselect').click();
  await page.locator('[data-settings-tab="keyboard"]').click();
  await page.locator('#settings-close').click();
  for (const ch of ['t', 'a', 'i']) await page.locator('#kbd .key[data-key="' + ch + '"]').click();
  await expect.poll(() => page.locator('#cands li').count()).toBeGreaterThan(0);
  await page.locator('#kbd .number-row .key[data-key="1"]').click();
  await expect(page.locator('#buffer')).toBeEmpty();
  await expect.poll(() => page.locator('#pad').inputValue()).not.toBe('');
});

test('apostrophe is directly visible and exposes caret as a long-press variant', async ({ page }) => {
  await openIme(page, 390, 844);
  await page.locator('#kbd .key').filter({ hasText: '?123' }).click();
  const apostrophe = page.locator('#kbd .key[data-key="' + "'" + '"]');
  await expect(apostrophe).toBeVisible();
  await expect(apostrophe.locator('.secondary-hint')).toHaveText('^');
  const box = await apostrophe.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(450);
  await expect(page.locator('#popup span').filter({ hasText: /^\^$/ }).first()).toBeVisible();
  await page.mouse.up();
});

test('QWERTY matches Gboard three-letter-row geometry with number hints and compact toolbar', async ({ page }) => {
  await openIme(page, 390, 844);
  await expect(page.locator('#kbd .row')).toHaveCount(4);
  await expect(page.locator('#kbd .row').first().locator('.key')).toHaveCount(10);
  await expect(page.locator('#kbd .row').first().locator('.secondary-hint')).toHaveCount(10);
  await expect(page.locator('#kbd .row').nth(1).locator('.secondary-hint')).toHaveCount(9);
  await expect(page.locator('#kbd .row').nth(2).locator('.secondary-hint')).toHaveCount(7);
  await expect(page.locator('#function-row button')).toHaveCount(4);
  for (const button of await page.locator('#function-row button').all()) {
    const box = await button.boundingBox();
    expect(box.width).toBeGreaterThanOrEqual(40);
    expect(box.height).toBeGreaterThanOrEqual(38);
  }
});

test('Android IME sends the active input code as host composing text', async ({ page }) => {
  await openIme(page, 390, 844);
  await page.locator('#kbd .key[data-key="t"]').click();
  await page.locator('#kbd .key[data-key="a"]').click();
  await expect.poll(() => page.evaluate(() => window.__composingText || [])).toEqual(['t', 'ta']);
});

test('emoji panel does not open when a touch starts on the key and drags away', async ({ page }) => {
  await openIme(page, 390, 844);
  const emoji = page.locator('#kbd .emoji-key');
  const box = await emoji.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 55, box.y + box.height / 2, { steps: 5 });
  await page.mouse.up();
  await expect(page.locator('#emoji-panel')).toBeHidden();
});

test('candidate expand hit target has a dedicated non-overlapping touch column', async ({ page }) => {
  await openIme(page, 320, 740);
  for (const ch of ['t', 'a', 'i']) await page.locator('#kbd .key[data-key="' + ch + '"]').click();
  await pressDigit(page, '5');
  const list = await page.locator('#cands').boundingBox();
  const expand = await page.locator('#candidate-expand').boundingBox();
  expect(expand.width).toBeGreaterThanOrEqual(44);
  expect(expand.height).toBeGreaterThanOrEqual(44);
  expect(expand.x).toBeGreaterThanOrEqual(list.x + list.width - 1);
  await page.locator('#candidate-expand').click();
  await expect(page.locator('#candidate-page')).toBeVisible();
});

test('QWERTY variant and number hints occupy separate keycap corners', async ({ page }) => {
  await openIme(page, 390, 844);
  const key = page.locator('#kbd .key[data-key="q"]');
  const variant = await key.locator('.hint').boundingBox();
  const number = await key.locator('.secondary-hint').boundingBox();
  expect(variant).not.toBeNull();
  expect(number).not.toBeNull();
  expect(variant.x + variant.width).toBeLessThan(number.x + 1);
  expect(Math.abs(variant.y - number.y)).toBeLessThanOrEqual(2);
});

test('QWERTY top-row number hints insert digits on long press', async ({ page }) => {
  await openIme(page, 390, 844);
  await page.evaluate(() => {
    window.__commits = [];
    window.AndroidIME.commit = (text) => window.__commits.push(text);
  });
  const key = page.locator('#kbd .key[data-key="q"]');
  const box = await key.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(450);
  await expect(page.locator('#popup')).toBeVisible();
  const number = page.locator('#popup span').filter({ hasText: /^1$/ });
  await expect(number).toBeVisible();
  const item = await number.boundingBox();
  await page.mouse.move(item.x + item.width / 2, item.y + item.height / 2);
  await page.mouse.up();
  await expect.poll(() => page.evaluate(() => window.__commits)).toContain('1');
});

test('QWERTY long-press punctuation hints respect full-width mode', async ({ page }) => {
  await openIme(page, 390, 844);
  await page.evaluate(() => {
    window.__commits = [];
    window.AndroidIME.commit = (text) => window.__commits.push(text);
  });
  const key = page.locator('#kbd .key[data-key="a"]');
  const box = await key.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(450);
  const symbol = page.locator('#popup span').filter({ hasText: /^@$/ });
  await expect(symbol).toBeVisible();
  const item = await symbol.boundingBox();
  await page.mouse.move(item.x + item.width / 2, item.y + item.height / 2);
  await page.mouse.up();
  await expect.poll(() => page.evaluate(() => window.__commits)).toContain('＠');
});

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
  await pressDigit(page, '5');
  await expect(page.locator('#buffer')).toContainText('tai5');
  await page.locator('#kbd .key.fn').filter({ hasText: '😊' }).click();
  await expect(page.locator('#emoji-panel')).toBeVisible();
  await page.locator('#emoji-close').click();
  await expect(page.locator('#emoji-panel')).toBeHidden();
  await expect(page.locator('#buffer')).toContainText('tai5');
});

test('language picker and candidate expansion expose state changes', async ({ page }) => {
  await openIme(page, 390, 844);
  await page.locator('#function-language').click();
  await expect(page.locator('#language-panel')).toBeVisible();
  await page.locator('#language-list li[data-lang="cmn"]').click();
  await expect(page.locator('#language-list li[data-lang="cmn"]')).toHaveAttribute('aria-checked', 'false');
  await page.locator('#language-close').click();
  await expect(page.locator('#language-panel')).toBeHidden();
  await page.locator('#function-settings').click();
  await expect(page.locator('#settings-panel')).toBeVisible();
  await page.locator('#settings-close').click();
  await expect(page.locator('#settings-panel')).toBeHidden();
  await page.locator('#kbd .key[data-key="t"]').click();
  await page.locator('#kbd .key[data-key="a"]').click();
  await page.locator('#kbd .key[data-key="i"]').click();
  await pressDigit(page, '5');
  await page.locator('#candidate-expand').click();
  await expect(page.locator('#candidate-expand')).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#candidate-page')).toBeVisible();
});


test('candidate suggestions keep readable minimum touch widths', async ({ page }) => {
  await openIme(page, 320, 740);
  for (const ch of ['t', 'a', 'i']) await page.locator('#kbd .key[data-key="' + ch + '"]').click();
  await pressDigit(page, '5');
  await expect.poll(() => page.locator('#cands li').count()).toBeGreaterThan(0);
  const first = await page.locator('#cands li').first().boundingBox();
  expect(first.width).toBeGreaterThanOrEqual(64);
  expect(first.height).toBeGreaterThanOrEqual(38);
});

test('candidate band keeps keyboard key geometry stable before and during composition', async ({ page }) => {
  await openIme(page, 390, 844);
  const key = page.locator('#kbd .key[data-key="t"]');
  const before = await key.boundingBox();
  for (const ch of ['t', 'a', 'i']) await page.locator('#kbd .key[data-key="' + ch + '"]').click();
  await pressDigit(page, '5');
  await expect(page.locator('#candidate-strip')).toBeVisible();
  const after = await key.boundingBox();
  expect(Math.abs(after.x - before.x)).toBeLessThan(2);
  expect(Math.abs(after.y - before.y)).toBeLessThan(2);
  expect(Math.abs(after.width - before.width)).toBeLessThan(2);
  expect(Math.abs(after.height - before.height)).toBeLessThan(2);
});

test('language panel closes with Escape and emoji panel is independent from menu', async ({ page }) => {
  await openIme(page, 320, 740);
  await page.locator('#function-language').click();
  await expect(page.locator('#language-panel')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#language-panel')).toBeHidden();
  await page.locator('#kbd .key.fn').filter({ hasText: '😊' }).click();
  await expect(page.locator('#emoji-panel')).toBeVisible();
  await expect(page.locator('#menu')).toBeHidden();
});

for (const viewport of [{width:320,height:740},{width:360,height:800},{width:390,height:844},{width:411,height:915},{width:844,height:390}]) {
  test(`language and emoji panels fit ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await openIme(page, viewport.width, viewport.height);
    for (const [open, close] of [['#function-language','#language-close'],['#kbd .key.fn','#emoji-close']]) {
      if (open === '#kbd .key.fn') await page.locator(open).filter({hasText:'😊'}).click();
      else await page.locator(open).click();
      const sheet = page.locator(open === '#function-language' ? '#language-panel .ime-panel-sheet' : '#emoji-panel .ime-panel-sheet');
      const box = await sheet.boundingBox();
      expect(box.height).toBeGreaterThan(100);
      expect(box.height).toBeLessThanOrEqual(viewport.height + 1);
      await page.locator(close).click();
    }
  });
}


test('settings sheet exposes content instead of collapsing to a short strip', async ({ page }) => {
  await openIme(page, 320, 740);
  await page.locator('#function-settings').click();
  const sheet = page.locator('#settings-panel .settings-sheet');
  await expect(sheet).toBeVisible();
  const box = await sheet.boundingBox();
  expect(box.height).toBeGreaterThan(220);
  expect(box.height).toBeLessThanOrEqual(740);
  await expect(page.locator('[data-settings-tab="layout"]')).toBeVisible();
  await page.locator('[data-settings-tab="layout"]').click();
  await expect(page.locator('[data-settings-panel="layout"]')).toBeVisible();
  await page.locator('#settings-close').click();
});

test('spacebar keeps stable geometry with a long Indigenous-language label', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    localStorage.setItem('ime-tw-order', JSON.stringify(['ind', 'hak', 'cmn', 'nan', 'eng']));
    localStorage.setItem('ime-tw-ind', JSON.stringify('xnb'));
  });
  await page.goto('/');
  const space = page.locator('#kbd .key.wide');
  await expect(space.locator('.space-language')).toHaveText('族語');
  await expect(space.locator('.space-detail')).toHaveText('卡那卡那富語');
  const before = await space.boundingBox();
  await expect(space.locator('.space-detail')).toBeVisible();
  const after = await space.boundingBox();
  expect(Math.abs(after.width - before.width)).toBeLessThan(1);
  expect(Math.abs(after.height - before.height)).toBeLessThan(1);
});

test('Dachen tone key exposes mid and bottom level variants on long press', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(bridge);
  await page.addInitScript(() => { window.AndroidIME.getKbdMode = () => 'dachen'; });
  await page.goto('/');
  await page.waitForFunction(() => document.querySelector('#kbd .key[data-key="ˇ"]'));
  const key = page.locator('#kbd .key[data-key="ˇ"]');
  await page.mouse.move((await key.boundingBox()).x + 15, (await key.boundingBox()).y + 15);
  await page.mouse.down();
  await page.waitForTimeout(450);
  await expect(page.locator('#popup span').filter({ hasText: /^˫$/ })).toBeVisible();
  await expect(page.locator('#popup span').filter({ hasText: /^˪$/ })).toBeVisible();
  await page.mouse.up();
});

test('Dachen spacebar enters first tone before candidate commit', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(bridge);
  await page.addInitScript(() => { window.AndroidIME.getKbdMode = () => 'dachen'; });
  await page.goto('/');
  await page.waitForFunction(() => document.body.classList.contains('ime-mode') &&
    document.querySelector('#kbd .key[data-key="ㄅ"]'));
  const space = page.locator('#kbd .key.wide');
  await expect(space).toBeVisible();
  await expect(space.locator('.space-tone')).toHaveText('ˉ');
  await page.locator('#kbd .key[data-key="ㄅ"]').click();
  await expect(page.locator('#buffer')).toContainText('ㄅ');
  await space.click();
  await expect(page.locator('#buffer')).toHaveAttribute('data-dachen-tone-entered', 'true');
  await expect(page.locator('#buffer')).toHaveText('ㄅ');
  await expect(page.locator('#buffer')).not.toContainText('ˉ');
  await space.click();
  await expect(page.locator('#buffer')).toBeEmpty();
});

test('expanded candidate items receive taps without click-through', async ({ page }) => {
  await openIme(page, 390, 844);
  for (const ch of ['t', 'a', 'i']) await page.locator('#kbd .key[data-key="' + ch + '"]').click();
  await pressDigit(page, '5');
  await page.locator('#candidate-expand').click();
  const panel = page.locator('#candidate-page');
  await expect(panel).toBeVisible();
  const first = page.locator('#candidate-all li').first();
  await expect(first).toBeVisible();
  await first.click();
  await expect(panel).toBeHidden();
});


test('Dachen spacebar enters implicit first tone, then selects on the next tap', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    window.AndroidIME = {
      getTheme: () => 'light', getKbdMode: () => 'dachen',
      getOrder: () => null, getOff: () => null, getHakDialect: () => null,
      getNumSelect: () => false, getOneHand: () => 'off', getOneHandWidth: () => 80,
      getGlide: () => true, isSensitive: () => false,
      commit: () => {}, deleteBefore: () => {}, moveCaret: () => {},
      setComposingText: () => {}, finishComposingText: () => {},
      showInputMethodPicker: () => {}, setOrder: () => {}, setOff: () => {},
      setHakDialect: () => {}, setNumSelect: () => {}, setOneHand: () => {},
      setOneHandWidth: () => {}, setGlide: () => {},
    };
  });
  await page.goto('/');
  await page.waitForFunction(() => document.body.classList.contains('ime-mode') &&
    document.querySelector('#kbd .key[data-key="ㄅ"]'));
  await page.locator('#kbd .key[data-key="ㄅ"]').click();
  await expect(page.locator('#buffer')).toContainText('ㄅ');
  const space = page.locator('#kbd button.key.wide');
  await expect(space).toBeVisible();
  const tapSpace = async () => {
    const box = await space.boundingBox();
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.waitForTimeout(70);
    await page.mouse.up();
  };
  await tapSpace();
  await expect(page.locator('#buffer')).toHaveAttribute('data-dachen-tone-entered', 'true');
  await expect(page.locator('#buffer')).toHaveText('ㄅ');
  await expect(page.locator('#buffer')).not.toContainText('ˉ');
  await tapSpace();
  await expect(page.locator('#buffer')).toBeEmpty();
});

test('spacebar swipe browses candidates and a separate tap confirms the selection', async ({ page }) => {
  await openIme(page, 390, 844);
  for (const ch of ['t', 'a', 'i']) await page.locator('#kbd .key[data-key="' + ch + '"]').click();
  await pressDigit(page, '5');
  await expect(page.locator('#buffer')).toContainText('tai5');
  await expect.poll(() => page.locator('#cands li').count()).toBeGreaterThan(2);
  const initial = await page.locator('#cands li.sel').getAttribute('data-index');
  const box = await page.locator('#kbd button.key.wide').boundingBox();
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 66, y, { steps: 6 });
  await page.mouse.up();
  await expect(page.locator('#buffer')).toContainText('tai5');
  const selectedNode = page.locator('#cands li.sel');
  const selected = await selectedNode.getAttribute('data-index');
  expect(Number(selected)).toBeGreaterThan(Number(initial));
  const selectedBox = await selectedNode.boundingBox();
  const stripBox = await page.locator('#cands').boundingBox();
  expect(selectedBox.x).toBeGreaterThanOrEqual(stripBox.x - 1);
  expect(selectedBox.x + selectedBox.width).toBeLessThanOrEqual(stripBox.x + stripBox.width + 1);
  const tap = await page.locator('#kbd button.key.wide').boundingBox();
  await page.mouse.move(tap.x + tap.width / 2, tap.y + tap.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(70);
  await page.mouse.up();
  await expect(page.locator('#buffer')).toBeEmpty();
});


test('QWERTY and symbols keep Backspace, toggle, Emoji and Enter in matching slots', async ({ page }) => {
  await openIme(page, 390, 844);
  await expect(page.locator('#kbd .row')).toHaveCount(4);
  const backspace = page.locator('#kbd .key.fn').filter({ hasText: '⌫' });
  const beforeBack = await backspace.boundingBox();
  const bottom = page.locator('#kbd .row').last();
  const beforeEmoji = await bottom.locator('.key').filter({ hasText: '😊' }).boundingBox();
  const beforeSpace = await bottom.locator('.key.wide').boundingBox();
  const beforeEnter = await bottom.locator('.key').filter({ hasText: '↵' }).boundingBox();
  expect(beforeEmoji.x).toBeLessThan(beforeSpace.x);
  const beforeComma = await bottom.locator('.key[data-key=","]').boundingBox();
  const beforePeriod = await bottom.locator('.key[data-key="."]').boundingBox();
  const beforeSlash = await bottom.locator('.key[data-key="/"]').boundingBox();
  const toggle = bottom.locator('.key').filter({ hasText: '?123' });
  const beforeToggle = await toggle.boundingBox();
  await toggle.click();
  await expect(page.locator('#kbd .row')).toHaveCount(4);
  const afterBack = await page.locator('#kbd .key.fn').filter({ hasText: '⌫' }).boundingBox();
  const afterBottom = page.locator('#kbd .row').last();
  const afterEmoji = await afterBottom.locator('.key').filter({ hasText: '😊' }).boundingBox();
  const afterSpace = await afterBottom.locator('.key.wide').boundingBox();
  const afterEnter = await afterBottom.locator('.key').filter({ hasText: '↵' }).boundingBox();
  expect(afterEmoji.x).toBeLessThan(afterSpace.x);
  const afterComma = await afterBottom.locator('.key[data-key=","]').boundingBox();
  const afterPeriod = await afterBottom.locator('.key[data-key="."]').boundingBox();
  const afterSlash = await afterBottom.locator('.key[data-key="/"]').boundingBox();
  const afterToggle = await afterBottom.locator('.key').filter({ hasText: 'ABC' }).boundingBox();
  for (const [before, after] of [[beforeBack,afterBack],[beforeEmoji,afterEmoji],[beforeEnter,afterEnter],[beforeComma,afterComma],[beforePeriod,afterPeriod],[beforeSlash,afterSlash],[beforeToggle,afterToggle]]) {
    expect(after.x).toBeCloseTo(before.x, 0);
    expect(after.y).toBeCloseTo(before.y, 0);
  }
});

test('symbol punctuation honors Traditional Chinese full-width output', async ({ page }) => {
  await openIme(page, 390, 844);
  await page.evaluate(() => {
    window.__commits = [];
    window.AndroidIME.commit = (text) => window.__commits.push(text);
  });
  await page.locator('#kbd .key').filter({ hasText: '?123' }).click();
  await page.locator('#kbd .key[data-key="?"]').click();
  await expect.poll(() => page.evaluate(() => window.__commits)).toContain('？');
});

test('Android emoji picker replaces the keyboard without a dimmed modal backdrop', async ({ page }) => {
  await openIme(page, 390, 844);
  await page.locator('#kbd .key.fn').filter({ hasText: '😊' }).click();
  const panel = page.locator('#emoji-panel');
  await expect(panel).toBeVisible();
  const box = await panel.boundingBox();
  expect(box.y).toBeLessThanOrEqual(1);
  expect(box.height).toBeGreaterThanOrEqual(840);
  await expect(page.locator('#emoji-search')).toBeVisible();
  await expect(page.locator('#emoji-categories')).toBeVisible();
});

test('emoji picker has useful categories, searchable terms and local recent items', async ({ page }) => {
  await openIme(page, 390, 844);
  await page.locator('#kbd .key.fn').filter({ hasText: '😊' }).click();
  await expect(page.locator('#emoji-panel')).toBeVisible();
  await expect(page.locator('#emoji-categories button')).toHaveCount(9);
  await page.locator('#emoji-search').fill('咖啡');
  await expect(page.locator('#emoji-grid button')).toHaveCount(1);
  await expect(page.locator('#emoji-grid button').first()).toContainText('☕');
  await page.locator('#emoji-grid button').first().click();
  const recent = await page.evaluate(() => JSON.parse(localStorage.getItem('ime-tw-emojiRecent') || '[]'));
  expect(recent[0]).toBe('☕');
  await page.locator('#kbd .key.fn').filter({ hasText: '😊' }).click();
  await page.locator('#emoji-categories button').first().click();
  await expect(page.locator('#emoji-grid button').first()).toContainText('☕');
});

test('Dachen ㄅ sequence remains ㄅ → ㆠ → ㆴ after a vowel in the actual keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(bridge);
  await page.addInitScript(() => { window.AndroidIME.getKbdMode = () => 'dachen'; });
  await page.goto('/');
  await page.waitForFunction(() => document.body.classList.contains('ime-mode') &&
    document.querySelector('#kbd .key[data-key="ㄅ"]'));
  await page.locator('#kbd .key[data-key="ㄚ"]').click();
  await page.locator('#kbd .key[data-key="ㄅ"]').click();
  await expect(page.locator('#buffer')).toHaveText('ㄚㄅ');
  await page.locator('#kbd .key[data-key="ㄅ"]').click();
  await expect(page.locator('#buffer')).toHaveText('ㄚㆠ');
  await page.locator('#kbd .key[data-key="ㄅ"]').click();
  await expect(page.locator('#buffer')).toHaveText('ㄚㆴ');
});

test('Dachen ㄈ double-tap exposes Hakka ㄪ dictionary candidates', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => localStorage.setItem('ime-tw-order', JSON.stringify(['hak','nan','cmn','ind','eng'])));
  await page.addInitScript(bridge);
  await page.addInitScript(() => { window.AndroidIME.getKbdMode = () => 'dachen'; });
  await page.goto('/');
  await page.waitForFunction(() => document.body.classList.contains('ime-mode') &&
    document.querySelector('#kbd .key[data-key="ㄈ"]'));
  await page.locator('#kbd .key[data-key="ㄈ"]').click();
  await page.locator('#kbd .key[data-key="ㄈ"]').click();
  await expect(page.locator('#buffer')).toHaveText('ㄪ');
  await page.locator('#kbd .key[data-key="ㄚ"]').click();
  await expect(page.locator('#buffer')).toHaveText('ㄪㄚ');
  await expect.poll(() => page.locator('#cands').innerText()).toMatch(/挖|蛙|哇/);
});

test('Dachen and symbol layers preserve the Backspace row and bottom control positions', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(bridge);
  await page.addInitScript(() => { window.AndroidIME.getKbdMode = () => 'dachen'; });
  await page.goto('/');
  await page.waitForFunction(() => document.body.classList.contains('ime-mode') &&
    document.querySelector('#kbd .key[data-key="ㄅ"]'));
  await expect(page.locator('#kbd .row')).toHaveCount(5);
  const backBefore = await page.locator('#kbd .key.fn').filter({hasText:'⌫'}).boundingBox();
  const bottom = page.locator('#kbd .row').last();
  const emojiBefore = await bottom.locator('.key').filter({hasText:'😊'}).boundingBox();
  const spaceBefore = await bottom.locator('.key.wide').boundingBox();
  const enterBefore = await bottom.locator('.key').filter({hasText:'↵'}).boundingBox();
  expect(emojiBefore.x).toBeLessThan(spaceBefore.x);
  await bottom.locator('.key').filter({hasText:'?123'}).click();
  await expect(page.locator('#kbd .row')).toHaveCount(5);
  const backAfter = await page.locator('#kbd .key.fn').filter({hasText:'⌫'}).boundingBox();
  const afterBottom = page.locator('#kbd .row').last();
  const emojiAfter = await afterBottom.locator('.key').filter({hasText:'😊'}).boundingBox();
  const spaceAfter = await afterBottom.locator('.key.wide').boundingBox();
  const enterAfter = await afterBottom.locator('.key').filter({hasText:'↵'}).boundingBox();
  expect(emojiAfter.x).toBeLessThan(spaceAfter.x);
  for (const [before,after] of [[backBefore,backAfter],[emojiBefore,emojiAfter],[enterBefore,enterAfter]]) {
    expect(after.x).toBeCloseTo(before.x,0);
    expect(after.y).toBeCloseTo(before.y,0);
  }
});

test('Hakka spacebar shows dialect as a stable secondary label', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    localStorage.setItem('ime-tw-order', JSON.stringify(['hak', 'cmn', 'nan', 'ind', 'eng']));
    localStorage.setItem('ime-tw-hakDialect', JSON.stringify('sixian'));
  });
  await page.addInitScript(bridge);
  await page.goto('/');
  await page.waitForFunction(() => document.body.classList.contains('ime-mode') &&
    document.querySelector('#kbd .key.wide .space-language'));
  await expect(page.locator('#kbd .key.wide .space-language')).toHaveText('客語');
  await expect(page.locator('#kbd .key.wide .space-detail')).toHaveText('四縣腔');
  await expect(page.locator('#kbd .key.wide')).toHaveAttribute('aria-label', /客語（四縣腔）/);
});

test('Indigenous spacebar shows selected language name without changing key geometry', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    localStorage.setItem('ime-tw-order', JSON.stringify(['ind', 'cmn', 'nan', 'hak', 'eng']));
    localStorage.setItem('ime-tw-ind', JSON.stringify('ami'));
  });
  await page.addInitScript(bridge);
  await page.goto('/');
  await page.waitForFunction(() => document.body.classList.contains('ime-mode') &&
    document.querySelector('#kbd .key.wide .space-language'));
  const space = page.locator('#kbd .key.wide');
  const before = await space.boundingBox();
  await expect(space.locator('.space-language')).toHaveText('族語');
  await expect(space.locator('.space-detail')).toHaveText('阿美語');
  const after = await space.boundingBox();
  expect(after.width).toBeCloseTo(before.width, 0);
  expect(after.height).toBeCloseTo(before.height, 0);
});

test('expanded candidate overlay remains above keys and accepts independent scrolling', async ({ page }) => {
  await openIme(page, 320, 740);
  for (const ch of ['t', 'a', 'i']) await page.locator('#kbd .key[data-key="' + ch + '"]').click();
  await pressDigit(page, '5');
  await page.locator('#candidate-expand').click();
  const panel = page.locator('#candidate-page');
  await expect(panel).toBeVisible();
  const panelBox = await panel.boundingBox();
  const keyBox = await page.locator('#kbd .key').first().boundingBox();
  expect(panelBox.y).toBeLessThanOrEqual(keyBox.y);
  expect(panelBox.y + panelBox.height).toBeGreaterThan(keyBox.y);
  const keyCenter = { x: keyBox.x + keyBox.width / 2, y: keyBox.y + keyBox.height / 2 };
  const hitIsInsidePanel = await page.evaluate(({ x, y }) =>
    Boolean(document.elementFromPoint(x, y)?.closest('#candidate-page')), keyCenter);
  expect(hitIsInsidePanel).toBe(true);
  await expect(page.locator('#candidate-page .candidate-page-toolbar')).toBeVisible();
  await expect(page.locator('#candidate-all li').first()).toBeVisible();
  await page.locator('#candidate-page').evaluate(el => { el.scrollTop = el.scrollHeight; });
  await expect(panel).toBeVisible();
});


test('Dachen repeated-key variant cycle arms the next spacebar tap as candidate selection', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(bridge);
  await page.addInitScript(() => { window.AndroidIME.getKbdMode = () => 'dachen'; });
  await page.goto('/');
  await page.waitForFunction(() => document.body.classList.contains('ime-mode') &&
    document.querySelector('#kbd .key[data-key="ㄅ"]'));
  await page.locator('#kbd .key[data-key="ㄅ"]').click();
  await page.locator('#kbd .key[data-key="ㄅ"]').click();
  await expect(page.locator('#buffer')).toHaveText('ㆠ');
  await expect(page.locator('#buffer')).toHaveAttribute('data-spacebar-selection-armed', 'true');
  const space = page.locator('#kbd button.key.wide');
  const box = await space.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(70);
  await page.mouse.up();
  await expect(page.locator('#buffer')).toBeEmpty();
});

test('Dachen spacebar swipe arms candidate selection and requires a separate tap to commit', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(bridge);
  await page.addInitScript(() => { window.AndroidIME.getKbdMode = () => 'dachen'; });
  await page.goto('/');
  await page.waitForFunction(() => document.body.classList.contains('ime-mode') &&
    document.querySelector('#kbd .key[data-key="ㄇ"]'));
  await page.locator('#kbd .key[data-key="ㄇ"]').click();
  await page.locator('#kbd .key[data-key="ㄚ"]').click();
  await expect.poll(() => page.locator('#cands li').count()).toBeGreaterThan(1);
  const initial = Number(await page.locator('#cands li.sel').getAttribute('data-index'));
  const box = await page.locator('#kbd button.key.wide').boundingBox();
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 66, y, { steps: 6 });
  await page.mouse.up();
  await expect(page.locator('#buffer')).toHaveAttribute('data-spacebar-selection-armed', 'true');
  const selected = Number(await page.locator('#cands li.sel').getAttribute('data-index'));
  expect(selected).toBeGreaterThan(initial);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.waitForTimeout(70);
  await page.mouse.up();
  await expect(page.locator('#buffer')).toBeEmpty();
});


test('capture Unicode code points in the Android tai5 candidate strip for glyph audit', async ({ page }) => {
  await openIme(page, 390, 844);
  for (const ch of ['t', 'a', 'i']) await page.locator('#kbd .key[data-key="' + ch + '"]').click();
  await pressDigit(page, '5');
  await expect.poll(() => page.locator('#cands li').count()).toBeGreaterThan(2);
  const candidates = await page.locator('#cands li').allTextContents();
  const audit = candidates.map(text => ({
    text: text.trim(),
    codepoints: [...text.trim()].map(char => 'U+' + char.codePointAt(0).toString(16).toUpperCase()),
  }));
  console.log('IME_TW_TAI5_GLYPH_AUDIT ' + JSON.stringify(audit));
  expect(candidates.join('')).toContain('𧉟');
  expect(candidates.join('')).toContain('𩸙');
});


test('supplementary CJK candidate fallback fonts load locally', async ({ page }) => {
  await openIme(page, 390, 844);
  const result = await page.evaluate(async () => {
    const faces = await document.fonts.load('16px HanaMin', '𧉟𩸙');
    return { loaded: faces.length, checked: document.fonts.check('16px HanaMin', '𧉟𩸙') };
  });
  expect(result.loaded).toBeGreaterThan(0);
  expect(result.checked).toBe(true);
});


test('candidate details stay hidden until a candidate is actively inspected', async ({ page }) => {
  await openIme(page, 390, 844);
  for (const ch of ['t', 'a', 'i']) await page.locator('#kbd .key[data-key="' + ch + '"]').click();
  await pressDigit(page, '5');
  const detail = page.locator('#candidate-detail');
  await expect(detail).toBeHidden();
  await page.locator('#cands li').first().hover();
  await expect(detail).toBeVisible();
  await expect(detail).toContainText('語言');
  const keyboardKey = await page.locator('#kbd .key[data-key="a"]').boundingBox();
  await page.mouse.move(keyboardKey.x + keyboardKey.width / 2, keyboardKey.y + keyboardKey.height / 2);
  await expect(detail).toBeHidden();
  await page.locator('#cands li').first().hover();
  await expect(detail).toBeVisible();
  await page.locator('#kbd .key[data-key="a"]').click();
  await expect(detail).toBeHidden();
});

test('candidate long press shows metadata without committing or opening native context actions', async ({ page }) => {
  await openIme(page, 390, 844);
  for (const ch of ['t', 'a', 'i']) await page.locator('#kbd .key[data-key="' + ch + '"]').click();
  await pressDigit(page, '5');
  const first = page.locator('#cands li').first();
  const box = await first.boundingBox();
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await first.dispatchEvent('pointerdown', {
    pointerId: 7, pointerType: 'touch', isPrimary: true,
    button: 0, buttons: 1, clientX: x, clientY: y,
  });
  await page.waitForTimeout(500);
  await expect(page.locator('#candidate-detail')).toBeVisible();
  await first.dispatchEvent('pointerup', {
    pointerId: 7, pointerType: 'touch', isPrimary: true,
    button: 0, buttons: 0, clientX: x, clientY: y,
  });
  await expect(page.locator('#buffer')).toContainText('tai5');
  await expect(page.locator('#candidate-detail')).toBeVisible();
});


test('supplemental details list every language merged into one lexical candidate', async ({ page }) => {
  await openIme(page, 390, 844);
  for (const ch of ['s', 'u', 'i']) await page.locator('#kbd .key[data-key="' + ch + '"]').click();
  const shared = page.locator('#cands li[data-languages*="hak"][data-languages*="nan"]').filter({ hasText: '水' }).first();
  await expect(shared).toBeVisible();
  await shared.hover();
  const detail = page.locator('#candidate-detail');
  await expect(detail).toBeVisible();
  await expect(detail).toContainText('客語');
  await expect(detail).toContainText('臺語');
});


test('Android settings page fully covers the keyboard and keeps every tab usable', async ({ page }) => {
  await openIme(page, 390, 844);
  await page.locator('#function-settings').click();
  const panel = await page.locator('#settings-panel').boundingBox();
  const sheet = await page.locator('#settings-panel .settings-sheet').boundingBox();
  expect(panel.x).toBeLessThanOrEqual(1);
  expect(panel.y).toBeLessThanOrEqual(1);
  expect(panel.width).toBeGreaterThanOrEqual(389);
  expect(panel.height).toBeGreaterThanOrEqual(843);
  expect(sheet.height).toBeGreaterThanOrEqual(843);
  const key = await page.locator('#kbd .key[data-key="q"]').boundingBox();
  const hit = await page.evaluate(({ x, y }) => {
    const el = document.elementFromPoint(x, y);
    return Boolean(el?.closest('#settings-panel'));
  }, { x: key.x + key.width / 2, y: key.y + key.height / 2 });
  expect(hit).toBe(true);
  for (const tab of ['keyboard', 'input', 'layout']) {
    await page.locator('[data-settings-tab="' + tab + '"]').click();
    await expect(page.locator('[data-settings-panel="' + tab + '"]')).toBeVisible();
  }
  await page.locator('[data-settings-tab="layout"]').click();
  await page.locator('#toggle-autocap').scrollIntoViewIfNeeded();
  await expect(page.locator('#toggle-autocap')).toBeVisible();
  const close = await page.locator('#settings-close').boundingBox();
  expect(close.y).toBeGreaterThanOrEqual(0);
  expect(close.y + close.height).toBeLessThanOrEqual(844);
  await page.locator('#settings-close').click();
  await expect(page.locator('#settings-panel')).toBeHidden();
});

test('candidate details occupy a fixed row above candidates without moving the strip or keyboard', async ({ page }) => {
  await openIme(page, 390, 844);
  for (const ch of ['t', 'a', 'i']) await page.locator('#kbd .key[data-key="' + ch + '"]').click();
  await pressDigit(page, '5');
  await expect(page.locator('#candidate-detail')).toBeVisible();
  await expect(page.locator('#candidate-strip')).toBeVisible();
  const detailBefore = await page.locator('#candidate-detail').boundingBox();
  const stripBefore = await page.locator('#candidate-strip').boundingBox();
  const keyboardBefore = await page.locator('#kbd').boundingBox();
  const first = page.locator('#cands li').first();
  await first.hover();
  await expect(page.locator('#candidate-detail')).not.toContainText('長按候選查看');
  const detailAfter = await page.locator('#candidate-detail').boundingBox();
  const stripAfter = await page.locator('#candidate-strip').boundingBox();
  const keyboardAfter = await page.locator('#kbd').boundingBox();
  expect(detailAfter.height).toBeCloseTo(detailBefore.height, 0);
  expect(stripAfter.y).toBeCloseTo(stripBefore.y, 0);
  expect(stripAfter.height).toBeCloseTo(stripBefore.height, 0);
  expect(keyboardAfter.y).toBeCloseTo(keyboardBefore.y, 0);
  expect(keyboardAfter.height).toBeCloseTo(keyboardBefore.height, 0);
  expect(detailAfter.y + detailAfter.height).toBeLessThanOrEqual(stripAfter.y + 1);
  expect((await first.boundingBox()).height).toBeGreaterThanOrEqual(48);
});

test('Dachen Shift swaps primary and secondary key positions and stays active until toggled off', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(bridge);
  await page.addInitScript(() => { window.AndroidIME.getKbdMode = () => 'dachen'; });
  await page.goto('/');
  const key = page.locator('#kbd .key[data-key="ㄅ"]');
  await expect(key.locator('.lbl')).toHaveText('ㄅ');
  await expect(key.locator('.hint')).toHaveText('ㆠ');
  const shift = page.locator('#kbd .key[aria-label="變體切換 Shift"]');
  await shift.click();
  await expect(key.locator('.lbl')).toHaveText('ㆠ');
  await expect(key.locator('.hint')).toHaveText('ㄅ');
  const primary = await key.locator('.hint').boundingBox();
  const secondary = await key.locator('.lbl').boundingBox();
  expect(primary.y + primary.height / 2).toBeGreaterThan(secondary.y + secondary.height / 2);
  await key.click();
  await expect(key.locator('.lbl')).toHaveText('ㆠ');
  await expect(key.locator('.hint')).toHaveText('ㄅ');
  await shift.click();
  await expect(key.locator('.lbl')).toHaveText('ㄅ');
  await expect(key.locator('.hint')).toHaveText('ㆠ');
});


test('function menu is divided into short pages with no duplicate privacy links', async ({ page }) => {
  await openIme(page, 390, 844);
  await page.locator('#function-menu').click();
  await expect(page.locator('#menu')).toBeVisible();
  const sheet = await page.locator('#menu .sheet').boundingBox();
  expect(sheet.height).toBeGreaterThanOrEqual(843);
  for (const tab of ['language', 'personal', 'text', 'privacy']) {
    await page.locator('[data-menu-tab="' + tab + '"]').click();
    await expect(page.locator('[data-menu-panel="' + tab + '"]')).toBeVisible();
    const active = await page.locator('[data-menu-panel="' + tab + '"]').boundingBox();
    expect(active.y).toBeGreaterThanOrEqual(0);
    expect(active.y + active.height).toBeLessThanOrEqual(844);
  }
  await page.locator('[data-menu-tab="privacy"]').click();
  await expect(page.locator('[data-menu-panel="privacy"] a')).toHaveCount(2);
  await page.locator('#menu-close').click();
  await expect(page.locator('#menu')).toBeHidden();
});


test('Android IME exposes local next-word predictions after committing a word', async ({ page }) => {
  await openIme(page, 390, 844);
  await page.evaluate(() => { window.__commits = []; window.AndroidIME.commit = (text) => window.__commits.push(text); });
  for (const ch of 'taiwan') await page.locator('#kbd .key[data-key="' + ch + '"]').click();
  await expect.poll(() => page.locator('#cands li').count()).toBeGreaterThan(0);
  await page.locator('#kbd .key.wide').click();
  await expect(page.locator('body')).toHaveClass(/has-suggestions/);
  await expect(page.locator('#candidate-strip')).toBeVisible();
  await expect(page.locator('#cands li').first()).toBeVisible();
  await page.locator('#cands li').first().click();
  await expect.poll(() => page.evaluate(() => window.__commits.length)).toBeGreaterThanOrEqual(2);
});

test('correction suggestions and conservative auto-correction are separately configurable', async ({ page }) => {
  await openIme(page, 390, 844);
  await page.locator('#function-settings').click();
  await page.locator('[data-settings-tab="input"]').click();
  const typo = page.locator('#toggle-typo');
  const automatic = page.locator('#toggle-autocorrect');
  await expect(typo).toHaveAttribute('aria-pressed', 'true');
  await expect(automatic).toHaveAttribute('aria-pressed', 'false');
  await automatic.click();
  await typo.click();
  await expect(automatic).toHaveAttribute('aria-pressed', 'true');
  await expect(typo).toHaveAttribute('aria-pressed', 'false');
  await page.reload();
  await page.locator('#function-settings').click();
  await page.locator('[data-settings-tab="input"]').click();
  await expect(page.locator('#toggle-autocorrect')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#toggle-typo')).toHaveAttribute('aria-pressed', 'false');
});


test('typo correction stays a suggestion by default and applies only when opted in', async ({ page }) => {
  await page.goto('/');
  await page.locator('#pad').focus();
  await page.keyboard.type('tqi5');
  await expect(page.locator('#cands')).toContainText('台');
  await page.keyboard.press('Space');
  await expect(page.locator('#pad')).toHaveValue('tqi5');

  await page.addInitScript(() => {
    localStorage.setItem('ime-tw-autoCorrect', JSON.stringify(true));
  });
  await page.reload();
  await page.locator('#pad').focus();
  await page.keyboard.type('tqi5');
  await expect(page.locator('#cands')).toContainText('台');
  await page.keyboard.press('Space');
  await expect(page.locator('#pad')).toHaveValue('台');
});
