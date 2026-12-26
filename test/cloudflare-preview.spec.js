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

    await page.screenshot({
      path: `test-results/cloudflare-preview-${viewport.name}.png`,
      fullPage: true,
    });
    expect(pageErrors, 'Browser runtime should not emit uncaught page errors').toEqual([]);
    await context.close();
  });
}

test('Cloudflare Preview serves protected PWA resources and dictionaries', async ({ page }) => {
  const response = await page.goto('/', { waitUntil: 'domcontentloaded' });
  expect(response?.status()).toBe(200);

  const resources = await page.evaluate(async () => {
    const paths = ['/manifest.webmanifest', '/style.css', '/sw.js', '/icons/icon.svg', '/data/freq.tsv'];
    return Promise.all(paths.map(async path => {
      const resource = await fetch(path, { cache: 'no-store' });
      return {
        path,
        status: resource.status,
        contentType: resource.headers.get('content-type') || '',
        body: path.endsWith('.tsv') ? await resource.text() : '',
      };
    }));
  });

  expect(resources.filter(resource => resource.status !== 200).map(resource => resource.path)).toEqual([]);
  expect(resources.find(resource => resource.path === '/manifest.webmanifest').contentType).toMatch(/json|manifest/i);
  expect(resources.find(resource => resource.path === '/style.css').contentType).toMatch(/css/i);
  expect(resources.find(resource => resource.path === '/data/freq.tsv').body).toContain('\\t');

  const serviceWorker = await page.request.get(new URL('/sw.js', process.env.IME_TW_PREVIEW_URL).toString(), { maxRedirects: 0 });
  expect(serviceWorker.status()).toBe(200);
  expect(serviceWorker.headers()['location']).toBeUndefined();
});

test.describe('Built runtime bundle offline behavior', () => {
  test.use({
    baseURL: 'http://127.0.0.1:4173',
    extraHTTPHeaders: {},
  });

  test('registers the service worker, caches a dictionary and serves it offline', async ({ page, context }) => {
    const response = await page.goto('/', { waitUntil: 'domcontentloaded' });
    expect(response?.status()).toBe(200);
    await expect(page).toHaveTitle(/IME-TW/);

    const registration = await page.evaluate(async () => {
      const value = await navigator.serviceWorker.register('/sw.js');
      await navigator.serviceWorker.ready;
      return { scope: value.scope, active: Boolean(value.active) };
    });
    expect(registration.scope).toBe('http://127.0.0.1:4173/');
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);

    const online = await page.evaluate(async () => {
      const response = await fetch('/data/freq.tsv');
      return { status: response.status, body: await response.text() };
    });
    expect(online.status).toBe(200);
    expect(online.body).toContain('\\t');

    await expect.poll(() => page.evaluate(async () => {
      for (const name of await caches.keys()) {
        const cache = await caches.open(name);
        if (await cache.match(new URL('/data/freq.tsv', location.origin))) return true;
      }
      return false;
    })).toBe(true);

    await context.setOffline(true);
    const offline = await page.evaluate(async () => {
      const response = await fetch('/data/freq.tsv');
      return { status: response.status, body: await response.text() };
    });
    expect(offline.status).toBe(200);
    expect(offline.body).toContain('\\t');
    await context.setOffline(false);
  });
});
