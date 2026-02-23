// spec: specs/session-logout-timeout-tests.plan.md  
// seed: tests/seed.spec.js

const { test, expect } = require('@playwright/test');
const { doLogin, reloadEnvPassword } = require('../shared-steps');

test.describe('Explicit Logout and Redirection', () => {
  test('Verify Explicit Logout UI and Redirection', async ({ page }) => {
    // 1. Navigate to the dashboard after successful login
    const currentPassword = reloadEnvPassword();
    console.log(`Using current password: ${currentPassword}`);
    await page.goto('/login');
    await doLogin(page, process.env.MPOWA_USERNAME, currentPassword);
    
    // Verify successful login by checking URL redirection to dashboard
    await expect(page).toHaveURL(/.*dashboard/);
    
    // Verify we're actually on the dashboard by checking for welcome message or dashboard elements
    await expect(page.getByText('Welcome to MPOWA')).toBeVisible({ timeout: 30000 });

    // 2. Click on the User Profile icon in the header
    await page.getByRole('button', { name: 'Rahu Test User User menu' }).click();
    
    // Verify dropdown menu opens with logout option visible
    await expect(page.getByRole('button', { name: 'Logout' })).toBeVisible();

    // 3. Select 'Logout' from the dropdown menu
    await page.getByRole('button', { name: 'Logout' }).click();

    // Verify session terminates immediately with redirect to '/login'
    await expect(page).toHaveURL(/.*login/);
    await expect(page.getByText('Please Login')).toBeVisible();

    // 4. Attempt to use browser back button to access protected pages
    await page.keyboard.press('Alt+ArrowLeft');

    // Verify user cannot access protected pages via back button
    await expect(page).toHaveURL(/.*login/);

    // 5. Verify that session remains terminated by attempting direct navigation to dashboard
    await page.goto('/dashboard');

    // Verify user is redirected back to login (session remains terminated)
    await expect(page).toHaveURL(/.*login/);
    await expect(page.getByText('Please Login')).toBeVisible();
  });
});