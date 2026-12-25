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

    await page.screenshot({
      path: `test-results/cloudflare-preview-${viewport.name}.png`,
      fullPage: true,
    });
    expect(pageErrors, 'Browser runtime should not emit uncaught page errors').toEqual([]);
    await context.close();
  });
}

test('Cloudflare Preview serves local PWA resources', async ({ page, request }) => {
  const manifest = await request.get('/manifest.webmanifest');
  expect(manifest.status()).toBe(200);
  expect(manifest.headers()['content-type']).toMatch(/json|manifest/i);

  const stylesheet = await request.get('/style.css');
  expect(stylesheet.status()).toBe(200);
  expect(stylesheet.headers()['content-type']).toMatch(/css/i);

  const serviceWorker = await request.get('/sw.js');
  expect(serviceWorker.status()).toBe(200);
});
