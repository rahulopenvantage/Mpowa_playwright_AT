const { test, expect } = require('@playwright/test');
const {
  doLogin,
  waitForDashboard,
  reAuthenticateIfSessionExpired,
  navigateToBranches,
  navigateToManagement,
} = require('./shared-steps');

test('create branch (uses saved session)', async ({ page }) => {
  test.setTimeout(300000); // 5 minutes timeout for this test
  
  // Go to dashboard first
  await page.goto('/dashboard');
  await page.waitForTimeout(2000);

  // Re-authenticate if session expired
  await reAuthenticateIfSessionExpired(page);

  // Verify we are logged in, then navigate to Branches
  await waitForDashboard(page, 30000);
  await navigateToBranches(page);

  // Loop to create branches
  for (let i = 1; i <= 2; i++) {
    // Check if session expired during the loop
    if (page.url().includes('/login')) {
      console.log(`Session expired at iteration ${i}, re-authenticating...`);
      await reAuthenticateIfSessionExpired(page);
      await navigateToBranches(page);
    }

    await page.getByRole('button', { name: 'Add Create New' }).click();
    await page.getByRole('textbox', { name: 'Branch Name*' }).click();
    await page.getByRole('textbox', { name: 'Branch Name*' }).fill(`Paris${i}`);
    await page.getByRole('button', { name: 'Country*' }).click();
    await page.getByRole('option', { name: 'South Africa' }).click();
    await page.getByRole('button', { name: 'Create Branch' }).click();
  }
});