import { test, expect } from '@playwright/test';

const viewports = [
  { name: 'mobile', width: 390, height: 844 },
  { name: 'desktop', width: 1365, height: 900 },
];

for (const viewport of viewports) {
  test(`Cloudflare Preview boots and renders keyboard at ${viewport.name} size`, async ({ browser }) => {
    const context = await browser.newContext({ viewport });
    const page = await context.newPage();
    const pageErrors = [];
    page.on('pageerror', error => pageErrors.push(error.message));

    const response = await page.goto('/', { waitUntil: 'domcontentloaded' });
    expect(response, 'Preview should return a document response').not.toBeNull();
    expect(response.status(), 'Preview document should load successfully').toBe(200);
    await expect(page).toHaveTitle(/IME-TW/);
    await expect(page.locator('#pad')).toBeVisible();
    await expect(page.locator('#kbd')).toBeVisible();
    await page.locator('#kbd button').first().waitFor({ state: 'visible', timeout: 20000 });
    expect(await page.locator('#kbd button').count()).toBeGreaterThan(20);
    await expect(page.locator('#candidate-strip')).toBeVisible();

    const letterKey = page.locator('.key[data-key="a"]');
    await expect(letterKey).toBeVisible();
    await letterKey.click();
    await expect(page.locator('#buffer')).not.toBeEmpty();
    await expect(page.locator('#cands li').first()).toBeVisible();

    await page.screenshot({
      path: `test-results/cloudflare-preview-${viewport.name}.png`,
      fullPage: true,
    });
    expect(pageErrors, 'Browser runtime should not emit uncaught page errors').toEqual([]);
    await context.close();
  });
}

test('Cloudflare Preview serves local PWA resources', async ({ page }) => {
  const response = await page.goto('/', { waitUntil: 'domcontentloaded' });
  expect(response.status()).toBe(200);

  const resources = await page.evaluate(async () => {
    const paths = ['/manifest.webmanifest', '/style.css', '/sw.js', '/icons/icon.svg'];
    return Promise.all(paths.map(async path => {
      const resource = await fetch(path, { cache: 'no-store' });
      return { path, status: resource.status, contentType: resource.headers.get('content-type') || '' };
    }));
  });

  expect(resources.filter(resource => resource.status !== 200)).toEqual([]);
  expect(resources.find(resource => resource.path === '/manifest.webmanifest').contentType).toMatch(/json|manifest/i);
  expect(resources.find(resource => resource.path === '/style.css').contentType).toMatch(/css/i);
});
