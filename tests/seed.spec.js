const { test, expect } = require('@playwright/test');
const { doLogin, reloadEnvPassword } = require('./shared-steps');

test.describe('Test group', () => {
  test('seed', async ({ page }) => {
    const currentPassword = reloadEnvPassword();
    console.log(`Using current password: ${currentPassword}`);
    await page.goto('/login');
    await doLogin(page, process.env.MPOWA_USERNAME, currentPassword);
  });
});
