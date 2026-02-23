/**
 * Authentication helpers — login, logout, session management.
 * All functions accept a Playwright `page` (or `browser`) as their first argument.
 */
const { expect } = require('@playwright/test');

// ---------------------------------------------------------------------------
// Core login
// ---------------------------------------------------------------------------

/**
 * Fill the login form and click Login.
 * Does NOT navigate — caller must already be on /login.
 */
async function doLogin(page, email, password) {
  await page.getByRole('textbox', { name: 'Email Address' }).fill(email);
  await page.getByRole('textbox', { name: 'Password' }).fill(password);
  await page.getByRole('button', { name: 'Login' }).click();
}

/**
 * Assert that the post-login dashboard has loaded by checking for the
 * "Welcome to MPOWA" heading.
 * @param {import('@playwright/test').Page} page
 * @param {number} [timeout=60000]
 */
async function waitForDashboard(page, timeout = 60000) {
  await expect(
    page.getByRole('heading', { name: /welcome to mpowa/i })
  ).toBeVisible({ timeout });
}

/**
 * Full admin login flow: navigate to /login, fill credentials from env, wait for dashboard.
 */
async function loginAsAdmin(page) {
  await page.goto('/login');
  await doLogin(page, process.env.MPOWA_USERNAME, process.env.MPOWA_PASSWORD);
  await waitForDashboard(page);
}

/**
 * Full login flow for any user: navigate to /login, fill credentials, wait for dashboard.
 */
async function loginAsUser(page, email, password) {
  await page.goto('/login');
  await doLogin(page, email, password);
  await waitForDashboard(page);
}

// ---------------------------------------------------------------------------
// Logout
// ---------------------------------------------------------------------------

/**
 * Log out the current user via the user-menu button.
 * Works with both `menuitem` and `button` role variants of the Logout entry.
 */
async function logout(page) {
  await page.getByRole('button', { name: /user menu/i }).click();

  // The app renders Logout as either a menuitem or a button depending on context
  const logoutMenuitem = page.getByRole('menuitem', { name: /logout/i });
  const logoutButton = page.getByRole('button', { name: /logout/i });

  if (await logoutMenuitem.isVisible().catch(() => false)) {
    await logoutMenuitem.click();
  } else {
    await expect(logoutButton).toBeVisible({ timeout: 10000 });
    await logoutButton.click();
  }

  await expect(page).toHaveURL(/.*login/);
}

/**
 * Navigate to /login. If the app redirects to /dashboard (still authenticated),
 * log out first so the login form is shown.
 */
async function ensureLoggedOut(page) {
  await page.goto('/login');
  await page.waitForTimeout(1000);

  if (page.url().includes('/dashboard')) {
    await logout(page);
  }
}

/**
 * Re-authenticate if the session has expired (page redirected to /login).
 * Reloads .env to pick up any password changes from the forgot-password test.
 * @returns {boolean} true if re-authentication was performed
 */
async function reAuthenticateIfSessionExpired(page) {
  if (!page.url().includes('/login')) return false;

  console.log('Session expired, re-authenticating...');
  require('dotenv').config();
  const currentPassword = process.env.MPOWA_PASSWORD;
  console.log(`Re-auth using current password: ${currentPassword}`);

  await doLogin(page, process.env.MPOWA_USERNAME, currentPassword);
  await waitForDashboard(page);
  return true;
}

module.exports = {
  doLogin,
  waitForDashboard,
  loginAsAdmin,
  loginAsUser,
  logout,
  ensureLoggedOut,
  reAuthenticateIfSessionExpired,
};
