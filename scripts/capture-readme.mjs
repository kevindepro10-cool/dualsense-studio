import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../', import.meta.url));
const images = new URL('../docs/images/', import.meta.url);
await mkdir(images, { recursive: true });
const server = await createServer({
  root,
  logLevel: 'error',
  optimizeDeps: { entries: ['index.html'] },
  server: { host: '127.0.0.1', port: 0, watch: { ignored: ['**/.runtime/**'] } },
});
let browser;
try {
  await server.listen();
  const url = server.resolvedUrls.local[0];
  browser = await chromium.launch({
    headless: true,
    args: ['--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') console.error(message.text()); });
  page.on('requestfailed', request => console.error(request.url(), request.failure()?.errorText));
  async function ready() {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => document.querySelector('#loading')?.classList.contains('is-hidden'), null, { timeout: 60000 }).catch(async error => {
      console.error({ errors, status: await page.locator('#live-status').textContent(), url: page.url() });
      throw error;
    });
    assert.equal(await page.locator('html').getAttribute('lang'), 'en');
    assert.equal(await page.locator('#live-status').textContent(), 'High-detail controller model loaded');
    assert.equal(await page.locator('#error').isVisible(), false);
    await page.waitForTimeout(700);
  }
  async function capture(name, options = {}) {
    await page.mouse.move(0, 0);
    await page.screenshot({ path: fileURLToPath(new URL(name, images)), ...options });
    console.log(`docs/images/${name}`);
  }
  async function view(key) {
    await page.locator('#view-button').click();
    await page.locator(`#view-menu [data-view="${key}"]`).click();
    await page.waitForTimeout(1600);
  }

  if (!process.argv.includes('--models-only')) {
    await ready();
    await capture('website-desktop.png');
    await page.getByRole('button', { name: 'Starlight Blue', exact: true }).click();
    await page.waitForTimeout(1000);
    await page.locator('#view-button').click();
    await capture('website-blue.png');

    await page.setViewportSize({ width: 390, height: 844 });
    await ready();
    await capture('website-mobile.png');
  }

  await page.setViewportSize({ width: 1440, height: 900 });
  await ready();
  // Capture only the central model area; the website's controls stay outside the frame.
  const modelFrame = { x: 190, y: 100, width: 1060, height: 650 };
  await view('front');
  await capture('model-front.png', { clip: modelFrame });
  await view('back');
  await page.mouse.move(720, 450);
  await page.mouse.wheel(0, 650);
  await page.waitForTimeout(600);
  await capture('model-back.png', { clip: modelFrame });
  await view('top');
  await capture('model-triggers.png', { clip: modelFrame });
  assert.deepEqual(errors, [], 'Screenshots must show a working website without browser errors.');
} finally {
  if (browser) await browser.close();
  await server.close();
}
