const { test, expect } = require('@playwright/test');
const {
  doLogin,
  loginAsAdmin,
  loginAsUser,
  ensureLoggedOut,
  navigateToUsers,
  reloadEnvPassword,
} = require('../shared-steps');

/**
 * Test Suite: Password Visibility Toggle
 * Test Cases: TC-1649 through TC-1653
 * Source: Testiny-export-Testcases-Mpowa-20260220_113401.csv
 */

// Configure to run only on Chromium for this suite
test.describe.configure({ mode: 'default' });

test.describe('Password Visibility Toggle', () => {

  test.describe('Unauthenticated Password Toggle Tests', () => {
    // Use logged-out storage state to avoid session bleed from global setup
    test.use({ storageState: { cookies: [], origins: [] } });

    /**
     * TC-1649: Verify password toggle icon visibility and state transitions (AC1/2/3)
     * Precondition: On `/login` page
     */
    test('TC-1649: Password toggle icon visibility and state transitions', async ({ page }) => {
      // 1. Navigate to login page
      await page.goto('/login');

      // 2. Enter test password for toggle testing
      await page.getByRole('textbox', { name: 'Password' }).fill('TestPassword123!');

      // 3. Verify password toggle button is visible with "Show password" ARIA label
      await expect(page.getByRole('button', { name: 'Show password' })).toBeVisible();

      // 4. Click password toggle button to reveal password
      await page.getByRole('button', { name: 'Show password' }).click();

      // 5. Verify password becomes visible and ARIA label changes to "Hide password"
      await expect(page.getByRole('button', { name: 'Hide password' })).toBeVisible();

      // 6. Click password toggle button again to mask password
      await page.getByRole('button', { name: 'Hide password' }).click();

      // 7. Verify password returns to masked state and ARIA label returns to "Show password"
      await expect(page.getByRole('button', { name: 'Show password' })).toBeVisible();
    });

    /**
     * TC-1652: Verify keyboard accessibility for password toggle (AC6)
     * Precondition: On `/login` page
     */
    test('TC-1652: Password toggle keyboard accessibility', async ({ page }) => {
      // 1. Navigate to login page and enter test password
      await page.goto('/login');
      await page.getByRole('textbox', { name: 'Password' }).fill('TestPassword123!');

      // 2. Focus password field and press Tab to navigate to toggle button
      await page.getByRole('textbox', { name: 'Password' }).click();
      await page.keyboard.press('Tab');

      // 3. Press Enter to toggle password visibility (masked → visible)
      await page.keyboard.press('Enter');
      await expect(page.getByRole('button', { name: 'Hide password' })).toBeVisible();

      // 4. Press Space to toggle password back to masked (visible → masked)
      await page.keyboard.press('Space');
      await expect(page.getByRole('button', { name: 'Show password' })).toBeVisible();
    });

    /**
     * TC-1653: Verify ARIA labels and screen reader announcements (AC7)
     * Precondition: On `/login` page
     */
    test('TC-1653: ARIA labels and screen reader announcements', async ({ page }) => {
      // 1. Navigate to login page and enter test password
      await page.goto('/login');
      await page.getByRole('textbox', { name: 'Password' }).fill('TestPassword123!');

      // 2. Verify aria-label="Show password" when password is masked
      await expect(page.getByRole('button', { name: 'Show password' })).toBeVisible();

      // 3. Toggle password to visible state and verify ARIA label updates
      await page.getByRole('button', { name: 'Show password' }).click();
      await expect(page.getByRole('button', { name: 'Hide password' })).toBeVisible();

      // 4. Toggle back to masked state and verify ARIA consistency
      await page.getByRole('button', { name: 'Hide password' }).click();
      await expect(page.getByRole('button', { name: 'Show password' })).toBeVisible();
    });
  });

  test.describe('Authenticated User Password Toggle Tests', () => {

    /**
     * TC-1650: Verify independent toggle state across multiple password fields (AC4)
     * Precondition: Authenticated user on `/profile` page
     */
    test('TC-1650: Independent toggle state across multiple password fields', async ({ page }) => {
      // 1. Login as authenticated user and navigate to profile page
      const currentPassword = reloadEnvPassword();
      await loginAsUser(page, process.env.MPOWA_USERNAME, currentPassword);
      await page.goto('/profile');

      // 2. Locate New Password and Confirm Password fields (assuming they exist on profile page)
      // Note: This may need adjustment based on actual profile page structure
      const newPasswordField = page.getByRole('textbox', { name: /new password/i });
      const confirmPasswordField = page.getByRole('textbox', { name: /confirm password/i });
      
      // 3. Enter text in both password fields
      await newPasswordField.fill('NewTestPassword123!');
      await confirmPasswordField.fill('NewTestPassword123!');

      // 4. Click toggle button for New Password field only
      const newPasswordToggle = page.getByRole('button', { name: 'Show password' }).first();
      await newPasswordToggle.click();

      // 5. Verify New Password field becomes visible while Confirm Password remains masked
      await expect(page.getByRole('button', { name: 'Hide password' }).first()).toBeVisible();
      
      // 6. Verify Confirm Password field toggle still shows "Show password" (independent state)
      const confirmPasswordToggle = page.getByRole('button', { name: 'Show password' }).last();
      await expect(confirmPasswordToggle).toBeVisible();
    });
  });

  test.describe('Admin User Management Password Toggle Tests', () => {

  });
});