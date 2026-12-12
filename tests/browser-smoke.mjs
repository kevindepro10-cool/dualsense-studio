import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const baseUrl = process.env.BASE_URL || 'http://127.0.0.1:4173';
const artifactDir = new URL('./artifacts/', import.meta.url);
await mkdir(artifactDir, { recursive: true });

const browser = await chromium.launch({
  headless: true,
  args: ['--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});

try {
  const errors = [];
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(baseUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction(() => document.querySelector('#loading')?.classList.contains('is-hidden'), null, { timeout: 60000 });
  assert.equal(await page.title(), 'DualSense — 3D Studio');
  assert.equal(await page.locator('html').getAttribute('lang'), 'en');
  assert.equal(await page.locator('#live-status').textContent(), 'High-detail controller model loaded');
  assert.deepEqual(await page.locator('#view-menu [data-view]').allTextContents(), [
    'Studio view', 'Front', 'Back', 'Top', 'Bottom', 'Side view', 'Trigger detail',
  ]);
  assert.equal(await page.locator('#error').isVisible(), false);
  await page.getByRole('button', { name: 'Show keyboard controls', exact: true }).click();
  assert.equal(await page.getByRole('heading', { name: 'Your perspective.', exact: true }).isVisible(), true);
  assert.equal(await page.locator('#help-dialog').getByText('Space', { exact: true }).isVisible(), true);
  await page.getByRole('button', { name: 'Close help', exact: true }).click();

  const model = await page.request.get(`${baseUrl}/assets/models/dualsense-hq.glb`);
  assert.equal(model.status(), 200, 'The high-detail GLB must be served locally.');
  assert.ok(Number(model.headers()['content-length']) > 1_000_000, 'The GLB response should contain the detailed model.');

  const desktopScreenshot = fileURLToPath(new URL('dualsense-desktop.png', artifactDir));
  await page.screenshot({ path: desktopScreenshot, fullPage: true });
  const shellBefore = await page.locator('#scene').screenshot();
  await page.getByRole('button', { name: 'Starlight Blue' }).click();
  await page.getByText('Starlight Blue', { exact: true }).waitFor();
  await page.waitForTimeout(650);
  const shellAfter = await page.locator('#scene').screenshot();
  assert.equal(shellBefore.equals(shellAfter), false, 'Changing the swatch should visibly recolor the 3D shell.');

  await page.locator('#view-button').click();
  await page.locator('#view-menu [data-view="back"]').click();
  await page.locator('#view-label').getByText('Back', { exact: true }).waitFor();
  await page.waitForTimeout(950);
  await page.locator('#view-button').click();
  await page.locator('#view-menu [data-view="front"]').click();
  await page.waitForTimeout(950);
  await page.screenshot({ path: fileURLToPath(new URL('dualsense-front.png', artifactDir)), fullPage: true });

  await page.locator('#scene').click({ position: { x: 1065, y: 352 } });
  await page.waitForFunction(() => document.querySelector('#live-status')?.textContent === 'Controller button pressed', null, { timeout: 3000 });

  const rotate = page.locator('#rotate-button');
  await rotate.click();
  assert.equal(await rotate.getAttribute('aria-pressed'), 'true');
  assert.equal(await rotate.getAttribute('aria-label'), 'Disable auto-rotate');
  await rotate.click();
  assert.equal(await rotate.getAttribute('aria-pressed'), 'false');
  assert.equal(await rotate.getAttribute('aria-label'), 'Enable auto-rotate');

  await page.locator('#reset-button').click();
  await page.getByText('Glacier White', { exact: true }).waitFor();

  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction(() => document.querySelector('#loading')?.classList.contains('is-hidden'), null, { timeout: 60000 });
  await page.screenshot({ path: fileURLToPath(new URL('dualsense-mobile.png', artifactDir)), fullPage: true });
  assert.equal(await page.locator('#error').isVisible(), false);
  assert.deepEqual(errors, [], 'The app should not emit uncaught browser errors.');
  await page.close();
  console.log(`Browser smoke test passed. Screenshots: ${desktopScreenshot}`);
} finally {
  await browser.close();
}
