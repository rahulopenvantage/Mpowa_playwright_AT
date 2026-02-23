// @ts-check

// Load environment variables from .env (MPOWA_BASE_URL, USERNAME, PASSWORD, ...)
require('dotenv').config();

const { defineConfig, devices } = require('@playwright/test');
const path = require('path');

const storageStatePath = path.join(
  __dirname,
  'playwright',
  '.auth',
  'storageState.json'
);

/**
 * @see https://playwright.dev/docs/test-configuration
 */
module.exports = defineConfig({
  testDir: './tests',
  globalSetup: require.resolve('./global-setup'),
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 1,
  reporter: 'html',
  use: {
    baseURL: process.env.MPOWA_BASE_URL,
    storageState: storageStatePath,
    // Collect trace when retrying the failed test.
    trace: 'on-first-retry',
  },

  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'] },
    },
    {
      name: 'webkit',
      use: { ...devices['Desktop Safari'] },
    },
  ],
});
