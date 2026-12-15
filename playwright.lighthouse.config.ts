import { defineConfig } from '@playwright/test';

/**
 * Lighthouse audits of the built site. Run with `npm run test:lighthouse`.
 * One worker: Lighthouse measures CPU work, so parallel audits distort each
 * other. Playwright is only the runner; each audit launches its own
 * headless Chromium (Playwright's, not the installed Google Chrome).
 */
export default defineConfig({
  testDir: './tests/lighthouse',
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 120_000,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:4179' },
  webServer: {
    command: 'npm run build && npx vite preview --port 4179 --strictPort',
    url: 'http://localhost:4179',
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
  projects: [{ name: 'desktop' }, { name: 'mobile' }],
});
