import { chromium, expect, test } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { PAGES } from '../e2e/pages';

/**
 * Lighthouse scores for each page, desktop and phone. Floors are set from
 * measured scores and never lowered: if a score drops, fix the page.
 * Reports go to tests/lighthouse/report (git-ignored).
 */
// Measured 15 Dec 2026: 100 everywhere, except performance 96–100 between
// runs. The performance floor leaves room for that run-to-run noise.
const FLOORS: Record<string, number> = {
  performance: 90,
  accessibility: 100,
  'best-practices': 100,
  seo: 100,
};

async function audit(url: string, mobile: boolean) {
  const { default: lighthouse } = await import('lighthouse');
  const { default: desktopConfig } = await import('lighthouse/core/config/desktop-config.js');
  const chromeLauncher = await import('chrome-launcher');
  const chrome = await chromeLauncher.launch({
    chromePath: chromium.executablePath(),
    chromeFlags: ['--headless=new', '--no-sandbox'],
  });
  try {
    const result = await lighthouse(
      url,
      { port: chrome.port, output: 'html', logLevel: 'error', onlyCategories: Object.keys(FLOORS) },
      mobile ? undefined : desktopConfig,
    );
    if (!result) throw new Error('Lighthouse returned no result');
    return result;
  } finally {
    await chrome.kill();
  }
}

for (const p of PAGES) {
  test(`${p.name}`, async ({ baseURL }, info) => {
    const mobile = info.project.name === 'mobile';
    const r = await audit(`${baseURL}${p.path}`, mobile);
    mkdirSync('tests/lighthouse/report', { recursive: true });
    writeFileSync(`tests/lighthouse/report/${p.name}-${info.project.name}.html`, r.report as string);
    const scores = Object.fromEntries(
      Object.entries(r.lhr.categories).map(([k, c]) => [k, Math.round((c.score ?? 0) * 100)]),
    );
    console.log(`${p.name} (${info.project.name})`, JSON.stringify(scores));
    for (const [k, floor] of Object.entries(FLOORS)) {
      expect.soft(scores[k], `${k} score`).toBeGreaterThanOrEqual(floor);
    }
  });
}
