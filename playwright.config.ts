import { defineConfig, devices } from '@playwright/test';

/**
 * Browser tests: smoke, keyboard and axe accessibility checks against the
 * built site (`vite preview`), not the dev server. Run with `npm run test:e2e`.
 *
 * Projects: desktop and phone Chromium. Firefox and WebKit run when
 * E2E_ALL_BROWSERS=1 (they need `npx playwright install firefox webkit`).
 */
const all = process.env.E2E_ALL_BROWSERS === '1';

export default defineConfig({
  testDir: './tests/e2e',
  workers: 2,
  retries: 0,
  timeout: 30_000,
  reporter: [['list'], ['html', { outputFolder: 'tests/e2e/report', open: 'never' }]],
  use: {
    baseURL: 'http://localhost:4179',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'npm run build && npx vite preview --port 4179 --strictPort',
    url: 'http://localhost:4179',
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
    ...(all
      ? [
          { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
          { name: 'webkit', use: { ...devices['Desktop Safari'] } },
          { name: 'iphone', use: { ...devices['iPhone 15'] } },
        ]
      : []),
  ],
});
