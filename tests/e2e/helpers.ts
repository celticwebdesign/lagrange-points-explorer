import { expect, type Page } from '@playwright/test';

export type Mode = '3d' | '2d';

/** Open a page with a saved 2D/3D choice, failing on any console error. */
export async function open(page: Page, path: string, mode?: Mode) {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  if (mode) await page.addInitScript((m) => localStorage.setItem('lpe-view', m), mode);
  await page.goto(path);
  return {
    errors,
    noErrors: () => expect(errors, errors.join('\n')).toEqual([]),
  };
}
