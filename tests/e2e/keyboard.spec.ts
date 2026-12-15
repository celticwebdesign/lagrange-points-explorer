import { expect, test } from '@playwright/test';
import { open } from './helpers';

test.describe('keyboard', () => {
  test.skip(({ isMobile }) => isMobile, 'keyboard checks run on desktop');

  test('Explore: choose a system and a point without a mouse', async ({ page }) => {
    const s = await open(page, '/#explore', '2d');
    await page.getByRole('button', { name: 'Earth – Moon' }).focus();
    await page.keyboard.press('Enter');
    await page.getByRole('button', { name: 'L2: show details' }).focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#point-detail h3')).toHaveText('Earth – Moon L2');
    // Focus stays on the button after the panel redraws.
    await expect(page.getByRole('button', { name: 'L2: show details' })).toBeFocused();
    s.noErrors();
  });

  test('3D stages take focus and respond to the camera keys', async ({ page }) => {
    for (const path of ['/#explore', '/#learn', '/#orbits']) {
      const s = await open(page, path, '3d');
      const stage = page.locator('.page:not([hidden]) .viewport');
      await expect(stage).toHaveAttribute('tabindex', '0');
      await expect(stage).toHaveAttribute('aria-label', /arrow keys/);
      await stage.focus();
      for (const k of ['ArrowLeft', 'ArrowUp', '+', '-', '0']) await page.keyboard.press(k);
      await expect(stage).toBeFocused();
      s.noErrors();
    }
  });

  test('Explore 3D: arrow keys turn the camera, + zooms, 0 resets', async ({ page }) => {
    const s = await open(page, '/#explore', '3d');
    const stage = page.locator('#explore-viewport');
    const label = page.locator('#explore-viewport .label', { hasText: 'L3' }).first();
    await expect(label).toBeVisible();
    await page.waitForTimeout(500);
    const box = async () => {
      const b = (await label.boundingBox())!;
      return { x: Math.round(b.x), y: Math.round(b.y) };
    };
    const home = await box();
    await stage.focus();
    await page.keyboard.press('ArrowLeft');
    await page.waitForTimeout(300);
    const turned = await box();
    expect(turned).not.toEqual(home);
    await page.keyboard.press('0');
    await expect.poll(box, { timeout: 5000 }).toEqual(home);
    await page.keyboard.press('+');
    await page.waitForTimeout(300);
    const zoomed = await box();
    // L3 is left of centre, so zooming in moves its label further left.
    expect(zoomed.x).toBeLessThan(home.x);
    s.noErrors();
  });

  test('2D stages are not in the tab order', async ({ page }) => {
    await open(page, '/#explore', '2d');
    await expect(page.locator('#explore-viewport')).not.toHaveAttribute('tabindex', /.*/);
  });

  test('lesson and orbit steps can be walked through with the keyboard', async ({ page }) => {
    const s = await open(page, '/#orbits', '2d');
    for (let i = 0; i < 4; i++) {
      await page.locator('#orb-next').focus();
      await page.keyboard.press('Enter');
    }
    await expect(page.locator('#orb-step-title')).toHaveText('The end of a mission');
    await page.locator('#orb-deeper summary').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#orb-deeper')).toHaveAttribute('open', '');
    await page.goto('/#learn');
    for (let i = 0; i < 5; i++) {
      await page.locator('#step-next').focus();
      await page.keyboard.press('Enter');
    }
    await expect(page.locator('#step-title')).toHaveText('Check yourself');
    s.noErrors();
  });
});
