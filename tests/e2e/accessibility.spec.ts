import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { open } from './helpers';
import { PAGES } from './pages';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function check(page: Page) {
  const r = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  const summary = r.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(', ')})`);
  expect(summary, summary.join('\n')).toEqual([]);
}

for (const p of PAGES) {
  for (const mode of ['3d', '2d'] as const) {
    test(`${p.name} (${mode}) has no WCAG 2.2 AA violations`, async ({ page }) => {
      await open(page, p.path, mode);
      await page.waitForTimeout(800);
      await check(page);
    });
  }
}

test('Explore with a point selected', async ({ page }) => {
  await open(page, '/#explore/sun-earth/L2', '2d');
  await expect(page.locator('#point-detail h3')).toHaveText('Sun – Earth L2');
  await check(page);
});

test('every orbits step with its "Go deeper" panel open', async ({ page }) => {
  await open(page, '/#orbits', '2d');
  for (let i = 0; i < 5; i++) {
    await page.locator('#orb-deeper summary').click();
    await check(page);
    if (i < 4) await page.locator('#orb-next').click();
  }
});

test('every lesson step', async ({ page }) => {
  await open(page, '/#learn', '2d');
  for (let i = 0; i < 6; i++) {
    const deeper = page.locator('#page-learn details.deeper summary');
    if (await deeper.count()) await deeper.first().click();
    await check(page);
    if (i < 5) await page.locator('#step-next').click();
  }
});

test('the directory showing everything', async ({ page }) => {
  await open(page, '/#now', '2d');
  await page.locator('select[name=show]').selectOption('all');
  await check(page);
});
