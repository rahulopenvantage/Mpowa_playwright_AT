// spec: specs/session-logout-timeout-tests.plan.md
// seed: tests/seed.spec.js

const { test, expect } = require('@playwright/test');
const { doLogin, reloadEnvPassword } = require('../shared-steps');

test.describe('Session Termination and Storage Cleanup', () => {
  test('Verify Session Termination Processing and Storage Clearing', async ({ page }) => {
    // 1. Log in with specific Branch Context selected
    const currentPassword = reloadEnvPassword();
    console.log(`Using current password: ${currentPassword}`);
    await page.goto('/login');
    await doLogin(page, process.env.MPOWA_USERNAME, currentPassword);
    
    // Verify successful login by checking URL redirection to dashboard
    await expect(page).toHaveURL(/.*dashboard/);
    
    // Verify we're actually on the dashboard by checking for welcome message
    await expect(page.getByText('Welcome to MPOWA')).toBeVisible({ timeout: 30000 });

    // Verify branch context is visible in the UI (showing ##1)
    await expect(page.getByRole('button', { name: 'Select branch' })).toBeVisible();

    // 2. Capture session ID and storage state before logout
    const storageBeforeLogout = await page.evaluate(() => {
      return {
        localStorage: Object.fromEntries(Object.entries(localStorage)),
        sessionStorage: Object.fromEntries(Object.entries(sessionStorage)),
        cookies: document.cookie,
        url: window.location.href
      };
    });

    // Verify authentication tokens and branch context are present before logout
    expect(Object.keys(storageBeforeLogout.localStorage).length).toBeGreaterThan(0);
    // SessionStorage may or may not be used depending on the application implementation
    console.log('LocalStorage keys:', Object.keys(storageBeforeLogout.localStorage));
    console.log('SessionStorage keys:', Object.keys(storageBeforeLogout.sessionStorage));

    // 3. Perform explicit logout via user menu
    await page.getByRole('button', { name: 'Rahu Test User User menu' }).click();
    await page.getByRole('button', { name: 'Logout' }).click();

    // Verify redirection to login page
    await expect(page).toHaveURL(/.*login/);

    // 4. Inspect browser storage after logout using Developer Tools
    const storageAfterLogout = await page.evaluate(() => {
      return {
        localStorage: Object.fromEntries(Object.entries(localStorage)),
        sessionStorage: Object.fromEntries(Object.entries(sessionStorage)),
        cookies: document.cookie,
        url: window.location.href,
        storageCleared: {
          localStorageEmpty: localStorage.length === 0,
          sessionStorageEmpty: sessionStorage.length === 0,
          noCookies: document.cookie === ''
        }
      };
    });

    // Verify LocalStorage auth tokens are cleared
    expect(storageAfterLogout.storageCleared.localStorageEmpty).toBe(true);
    
    // Verify SessionStorage auth tokens are cleared (if sessionStorage was used)
    expect(storageAfterLogout.storageCleared.sessionStorageEmpty).toBe(true);
    
    // Verify Authentication cookies are removed
    expect(storageAfterLogout.storageCleared.noCookies).toBe(true);

    // 5. Verify session status through UI behavior - session cannot be restored
    await page.goto('/dashboard');
    
    // Verify user is redirected back to login (previous session cannot be reused)
    await expect(page).toHaveURL(/.*login/);
    await expect(page.getByText('Please Login')).toBeVisible();
  });
});