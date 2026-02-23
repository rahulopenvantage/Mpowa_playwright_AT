/**
 * Reusable login assertion helpers — error checking, rate-limit handling.
 */
const { expect } = require('@playwright/test');
const { doLogin } = require('./auth');

/**
 * Submit a login and assert the generic "Invalid email or password" error.
 * If a 429 rate-limit alert appears instead, dismisses it, waits 30 s, and retries once.
 */
async function assertGenericLoginError(page, email, password) {
  await doLogin(page, email, password);
  const alert = page.getByRole('alert');
  await expect(alert).toBeVisible({ timeout: 15000 });

  const alertText = await alert.textContent() || '';
  if (alertText.includes('429')) {
    await page.getByRole('button', { name: 'Close this dialog' }).click().catch(() => {});
    await page.waitForTimeout(30000);
    await doLogin(page, email, password);
    await expect(page.getByRole('alert')).toBeVisible({ timeout: 15000 });
  }

  await expect(page.getByRole('alert')).toContainText('Invalid email or password');
}

/**
 * Submit a login attempt and handle HTTP 429 before the caller checks the outcome.
 * If a 429 toast appears within 5 s, dismisses it, waits 30 s, and retries.
 * The caller then asserts whatever UI element (dialog or alert) is expected.
 */
async function doLoginHandlingRateLimit(page, email, password) {
  await doLogin(page, email, password);
  const alert = page.getByRole('alert');
  try {
    await alert.waitFor({ timeout: 5000 });
    const text = await alert.textContent() || '';
    if (text.includes('429')) {
      await page.getByRole('button', { name: 'Close this dialog' }).click().catch(() => {});
      await page.waitForTimeout(30000);
      await doLogin(page, email, password);
    }
  } catch {
    // No alert within 5 s — a dialog likely appeared, which is the expected outcome
  }
}

/**
 * Dismiss the current alert toast by clicking "Close this dialog".
 */
async function dismissAlert(page) {
  await page.getByRole('button', { name: 'Close this dialog' }).click();
}

module.exports = {
  assertGenericLoginError,
  doLoginHandlingRateLimit,
  dismissAlert,
};
