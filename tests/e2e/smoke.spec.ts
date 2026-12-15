import { expect, test } from '@playwright/test';
import { open } from './helpers';
import { PAGES, THREE_D_CHUNK } from './pages';

for (const p of PAGES) {
  for (const mode of ['3d', '2d'] as const) {
    test(`${p.name} (${mode}) loads without errors`, async ({ page }) => {
      const s = await open(page, p.path, mode);
      await expect(page.getByRole('heading', { level: 1, name: p.heading })).toBeAttached();
      await page.waitForTimeout(800);
      s.noErrors();
    });
  }
}

test('2D is used when WebGL is missing, and the toggle is disabled', async ({ page }) => {
  await page.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext;
    // @ts-expect-error test stub
    HTMLCanvasElement.prototype.getContext = function (type: string, ...rest: unknown[]) {
      return type.startsWith('webgl') ? null : orig.call(this, type, ...(rest as []));
    };
  });
  const chunks: string[] = [];
  page.on('request', (r) => THREE_D_CHUNK.test(r.url()) && chunks.push(r.url()));
  await page.goto('/#explore');
  await expect(page.locator('svg.overview-2d')).toBeVisible();
  await expect(page.locator('#view-toggle')).toBeDisabled();
  expect(chunks).toEqual([]);
});

test('2D is the default with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#explore');
  await expect(page.locator('svg.overview-2d')).toBeVisible();
});

test('no 3D code is loaded on the text pages, even in 3D mode', async ({ page }) => {
  const chunks: string[] = [];
  page.on('request', (r) => THREE_D_CHUNK.test(r.url()) && chunks.push(r.url()));
  await open(page, '/#now', '3d');
  await page.goto('/#glossary');
  await page.reload();
  await page.waitForTimeout(500);
  expect(chunks).toEqual([]);
});

test('no 3D code is loaded in 2D mode', async ({ page }) => {
  const chunks: string[] = [];
  page.on('request', (r) => THREE_D_CHUNK.test(r.url()) && chunks.push(r.url()));
  await open(page, '/#explore', '2d');
  for (const path of ['/#learn', '/#orbits']) {
    await page.goto(path);
    await page.reload();
  }
  await page.waitForTimeout(500);
  expect(chunks).toEqual([]);
});

test('the 3D view loads its chunk and draws to a WebGL canvas', async ({ page }) => {
  const chunks: string[] = [];
  page.on('request', (r) => THREE_D_CHUNK.test(r.url()) && chunks.push(r.url()));
  const s = await open(page, '/#explore', '3d');
  await expect(page.locator('#explore-viewport canvas').first()).toBeVisible();
  expect(chunks.length).toBeGreaterThan(0);
  s.noErrors();
});

test('switching views keeps exactly one stage', async ({ page }) => {
  const s = await open(page, '/#explore', '3d');
  await page.locator('#view-toggle').click();
  await expect(page.locator('#explore-viewport svg.overview-2d')).toHaveCount(1);
  await page.locator('#view-toggle').click();
  await expect(page.locator('#explore-viewport svg')).toHaveCount(0);
  await expect(page.locator('#explore-viewport > canvas')).toHaveCount(1);
  s.noErrors();
});
