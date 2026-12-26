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


test('Cloudflare Preview loads dictionaries and serves them from the service-worker cache offline', async ({ page, context }) => {
  const response = await page.goto('/', { waitUntil: 'domcontentloaded' });
  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle(/IME-TW/);
  await expect(page.locator('#kbd button').first()).toBeVisible();

  const serviceWorkerHttp = await page.request.get(new URL('/sw.js', process.env.IME_TW_PREVIEW_URL).toString(), { maxRedirects: 0 });
  console.log('Service Worker HTTP diagnostic:', JSON.stringify({
    status: serviceWorkerHttp.status(),
    url: serviceWorkerHttp.url(),
    location: serviceWorkerHttp.headers()['location'] || null,
    contentType: serviceWorkerHttp.headers()['content-type'] || null,
  }));
  const registrationResult = await page.evaluate(async () => {
    try {
      const registration = await navigator.serviceWorker.register('/sw.js');
      return { ok: true, scope: registration.scope, active: Boolean(registration.active), installing: Boolean(registration.installing), waiting: Boolean(registration.waiting) };
    } catch (error) {
      return { ok: false, name: error?.name || 'Error', message: error?.message || String(error) };
    }
  });
  console.log('Service Worker registration diagnostic:', JSON.stringify(registrationResult));
  expect(registrationResult, 'Service Worker registration should succeed; diagnostic is logged above').toMatchObject({ ok: true });
  await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) throw new Error('Service Worker API is unavailable');
    await navigator.serviceWorker.ready;
  });
  if (!await page.evaluate(() => Boolean(navigator.serviceWorker.controller))) {
    await page.reload({ waitUntil: 'domcontentloaded' });
  }
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);

  const dictionary = await page.evaluate(async () => {
    const result = await fetch('/data/freq.tsv');
    return { status: result.status, body: await result.text() };
  });
  expect(dictionary.status).toBe(200);
  expect(dictionary.body).toContain('\t');
  await expect.poll(() => page.evaluate(async () => {
    const keys = await caches.keys();
    for (const key of keys) {
      const cache = await caches.open(key);
      if (await cache.match(new URL('/data/freq.tsv', location.origin))) return true;
    }
    return false;
  })).toBe(true);

  await context.setOffline(true);
  const offline = await page.evaluate(async () => {
    const result = await fetch('/data/freq.tsv');
    return { status: result.status, body: await result.text() };
  });
  expect(offline.status).toBe(200);
  expect(offline.body).toContain('\t');
});
