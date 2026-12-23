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

async function pressDigit(page, digit) {
  const keyForDigit = { '1':'q', '2':'w', '3':'e', '4':'r', '5':'t', '6':'y', '7':'u', '8':'i', '9':'o', '0':'p' };
  const key = page.locator('#kbd .key[data-key="' + keyForDigit[digit] + '"]');
  const box = await key.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(450);
  const item = page.locator('#popup span').filter({ hasText: new RegExp('^' + digit + '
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
  expect(after.x).toBeCloseTo(before.x, 0);
  expect(after.y).toBeCloseTo(before.y, 0);
  expect(after.width).toBeCloseTo(before.width, 0);
  expect(after.height).toBeCloseTo(before.height, 0);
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

test('Dachen spacebar enters first tone before candidate commit', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(bridge);
  await page.addInitScript(() => { window.AndroidIME.getKbdMode = () => 'dachen'; });
  await page.goto('/');
  await page.waitForFunction(() => document.body.classList.contains('ime-mode') &&
    document.querySelector('#kbd .key[data-key="ㄅ"]'));
  const space = page.locator('#kbd .key.wide');
  await expect(space).toBeVisible();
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
  const selected = await page.locator('#cands li.sel').getAttribute('data-index');
  expect(Number(selected)).toBeGreaterThan(Number(initial));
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
  const beforeEnter = await bottom.locator('.key').filter({ hasText: '↵' }).boundingBox();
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
  const afterEnter = await afterBottom.locator('.key').filter({ hasText: '↵' }).boundingBox();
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
  const enterBefore = await bottom.locator('.key').filter({hasText:'↵'}).boundingBox();
  await bottom.locator('.key').filter({hasText:'?123'}).click();
  await expect(page.locator('#kbd .row')).toHaveCount(5);
  const backAfter = await page.locator('#kbd .key.fn').filter({hasText:'⌫'}).boundingBox();
  const afterBottom = page.locator('#kbd .row').last();
  const emojiAfter = await afterBottom.locator('.key').filter({hasText:'😊'}).boundingBox();
  const enterAfter = await afterBottom.locator('.key').filter({hasText:'↵'}).boundingBox();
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
) });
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
  expect(after.x).toBeCloseTo(before.x, 0);
  expect(after.y).toBeCloseTo(before.y, 0);
  expect(after.width).toBeCloseTo(before.width, 0);
  expect(after.height).toBeCloseTo(before.height, 0);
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

test('Dachen spacebar enters first tone before candidate commit', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(bridge);
  await page.addInitScript(() => { window.AndroidIME.getKbdMode = () => 'dachen'; });
  await page.goto('/');
  await page.waitForFunction(() => document.body.classList.contains('ime-mode') &&
    document.querySelector('#kbd .key[data-key="ㄅ"]'));
  const space = page.locator('#kbd .key.wide');
  await expect(space).toBeVisible();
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
  const selected = await page.locator('#cands li.sel').getAttribute('data-index');
  expect(Number(selected)).toBeGreaterThan(Number(initial));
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
  const beforeEnter = await bottom.locator('.key').filter({ hasText: '↵' }).boundingBox();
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
  const afterEnter = await afterBottom.locator('.key').filter({ hasText: '↵' }).boundingBox();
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
  const enterBefore = await bottom.locator('.key').filter({hasText:'↵'}).boundingBox();
  await bottom.locator('.key').filter({hasText:'?123'}).click();
  await expect(page.locator('#kbd .row')).toHaveCount(5);
  const backAfter = await page.locator('#kbd .key.fn').filter({hasText:'⌫'}).boundingBox();
  const afterBottom = page.locator('#kbd .row').last();
  const emojiAfter = await afterBottom.locator('.key').filter({hasText:'😊'}).boundingBox();
  const enterAfter = await afterBottom.locator('.key').filter({hasText:'↵'}).boundingBox();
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
