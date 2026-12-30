import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  outputDir: 'e2e/.work/results',
  timeout: 60_000,
  expect: { timeout: 15_000 },
  // The tests share one cluster but use separate resources.
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    baseURL: process.env.HEADLAMP_URL ?? 'http://localhost:4466',
    // Installed on GitHub's runners and most desktops, no download needed
    channel: 'chrome',
    actionTimeout: 10_000,
    trace: 'off',
    screenshot: 'off',
    video: 'off',
  },
});
