/**
 * Admin action helpers — user management operations (unlock, etc.).
 */
const { expect } = require('@playwright/test');
const { doLogin, waitForDashboard } = require('./auth');
const { navigateToUsers } = require('./navigation');

/**
 * Unlock a user account via Management > Users > Actions > Unlock.
 * Assumes the page is already on the Users page and the admin is logged in.
 *
 * @param {import('@playwright/test').Page} page
 * @param {string} userEmail - email of the user to unlock
 * @returns {boolean} true if the account was unlocked, false if it was already active
 */
async function unlockUserAccount(page, userEmail) {
  const userRow = page.getByRole('button').filter({ hasText: userEmail });
  await expect(userRow.first()).toBeVisible({ timeout: 10000 });

  const rowText = await userRow.first().textContent() || '';
  if (!rowText.includes('Locked')) {
    console.log(`Account ${userEmail} is not locked (already Active). Skipping unlock.`);
    return false;
  }

  console.log(`Account ${userEmail} is locked. Proceeding with unlock.`);

  // Open Actions dropdown — menu is rendered at the page level (portal)
  await userRow.first().getByRole('button', { name: 'Actions' }).click();
  await page.getByRole('button', { name: 'Unlock Unlock' }).click();

  // Confirm in the Unlock Account dialog
  const confirmDialog = page.getByRole('dialog', { name: 'Unlock Account' });
  await expect(confirmDialog).toBeVisible();
  await expect(confirmDialog).toContainText('They will be able to sign in again');
  await confirmDialog.getByRole('button', { name: 'Unlock' }).click();

  // Wait for success indicator
  await expect(page.getByRole('alert')).toContainText('Account unlocked');
  await expect(userRow.first()).toContainText('Active');

  return true;
}

/**
 * Open a new browser context, log in as admin (with 429 retry), navigate to
 * Management > Users, and unlock the given user account if it is locked.
 *
 * Used in afterAll hooks as a safety net for lockout test flows.
 *
 * @param {import('@playwright/test').Browser} browser
 * @param {string} userEmail - email of the user to potentially unlock
 */
async function adminUnlockIfLocked(browser, userEmail) {
  const context = await browser.newContext({ baseURL: process.env.MPOWA_BASE_URL });
  const page = await context.newPage();
  try {
    // Admin login with 429 retry (up to 3 attempts)
    let loggedIn = false;
    for (let attempt = 0; attempt < 3 && !loggedIn; attempt++) {
      await page.goto('/login');
      await doLogin(page, process.env.MPOWA_USERNAME, process.env.MPOWA_PASSWORD);

      const mgmtButton = page.getByRole('button', { name: 'CardsThree Management Expand/' });
      try {
        await mgmtButton.waitFor({ timeout: 60000 });
        loggedIn = true;
      } catch {
        const alert = page.getByRole('alert');
        if (await alert.isVisible().catch(() => false)) {
          const text = await alert.textContent() || '';
          if (text.includes('429')) {
            await page.getByRole('button', { name: 'Close this dialog' }).click().catch(() => {});
            await page.waitForTimeout(30000);
          }
        }
      }
    }

    if (!loggedIn) {
      console.warn('[cleanup] Admin login failed after 3 attempts — skipping unlock');
      return;
    }

    // Navigate to Users page and attempt unlock
    await navigateToUsers(page);

    const userRow = page.getByRole('button').filter({ hasText: userEmail });
    await userRow.first().waitFor({ timeout: 10000 });
    const rowText = await userRow.first().textContent() || '';

    if (rowText.includes('Locked')) {
      await userRow.first().getByRole('button', { name: 'Actions' }).click();
      await page.getByRole('button', { name: 'Unlock Unlock' }).click();
      const confirmDialog = page.getByRole('dialog', { name: 'Unlock Account' });
      await confirmDialog.getByRole('button', { name: 'Unlock' }).click();
      await page.getByRole('alert').waitFor({ timeout: 5000 });
    }
  } catch (e) {
    console.warn(`[cleanup] adminUnlockIfLocked(${userEmail}) failed:`, e.message);
  } finally {
    await context.close();
  }
}

module.exports = {
  unlockUserAccount,
  adminUnlockIfLocked,
};
