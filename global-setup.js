// Global setup: logs in once and saves storage state for all tests.
// Uses credentials + base URL from .env

const fs = require('fs');
const path = require('path');

// Load .env into process.env
require('dotenv').config();

const { chromium, expect } = require('@playwright/test');
const { requiredEnv, doLogin, waitForDashboard } = require('./tests/shared-steps');

const STORAGE_STATE_PATH = path.join(
  __dirname,
  'playwright',
  '.auth',
  'storageState.json'
);

module.exports = async () => {
  const baseURL = requiredEnv('MPOWA_BASE_URL', process.env.MPOWA_BASE_URL);
  // IMPORTANT (Windows): process.env.USERNAME is usually set to the OS account name (e.g. "User"),
  // so we avoid using USERNAME/PASSWORD as primary keys.
  const username = requiredEnv(
    'MPOWA_USERNAME',
    process.env.MPOWA_USERNAME ||
      process.env.OPENVANTAGE_USERNAME ||
      process.env.USERNAME
  );
  const password = requiredEnv(
    'MPOWA_PASSWORD',
    process.env.MPOWA_PASSWORD ||
      process.env.OPENVANTAGE_PASSWORD ||
      process.env.PASSWORD
  );

  // If you want to force re-login, set MPOWA_REAUTH=1
  if (fs.existsSync(STORAGE_STATE_PATH) && !process.env.MPOWA_REAUTH) {
    return;
  }

  fs.mkdirSync(path.dirname(STORAGE_STATE_PATH), { recursive: true });

  const browser = await chromium.launch();
  const page = await browser.newPage();

  const loginUrl = new URL('/login', baseURL).toString();
  await page.goto(loginUrl, { waitUntil: 'domcontentloaded' });

  // Login flow (uses shared doLogin helper)
  await doLogin(page, username, password);

  // Some validation errors appear only after submit.
  const invalidEmailAlert = page
    .getByRole('alert')
    .filter({ hasText: /invalid email address/i });
  if (await invalidEmailAlert.first().isVisible().catch(() => false)) {
    throw new Error(
      `Login failed: the app reports "Invalid email address" for USERNAME="${username}". ` +
        'Update USERNAME in .env to an email allowed by this environment.'
    );
  }

  // Wait for a post-login UI element.
  // Using a control you click right after login in your recorded test.
  try {
    await expect(
      page.getByRole('button', { name: 'CardsThree Management Expand/' })
    ).toBeVisible({ timeout: 60_000 });
  } catch (err) {
    const failurePath = path.join(
      __dirname,
      'playwright',
      '.auth',
      'login-failure.png'
    );
    const htmlPath = path.join(
      __dirname,
      'playwright',
      '.auth',
      'login-failure.html'
    );
    try {
      await page.screenshot({ path: failurePath, fullPage: true });
    } catch {
      // ignore screenshot errors
    }

    try {
      const html = await page.content();
      fs.mkdirSync(path.dirname(htmlPath), { recursive: true });
      fs.writeFileSync(htmlPath, html, 'utf8');
    } catch {
      // ignore html dump errors
    }

    const currentUrl = page.url();
    throw new Error(
      [
        'Login did not reach an authenticated state within 60s.',
        `URL: ${currentUrl}`,
        `Screenshot (if captured): ${failurePath}`,
        `HTML dump (if captured): ${htmlPath}`,
        'If the UI label changed, update the post-login locator in global-setup.js.',
      ].join('\n')
    );
  }

  await page.context().storageState({ path: STORAGE_STATE_PATH });
  await browser.close();
};
