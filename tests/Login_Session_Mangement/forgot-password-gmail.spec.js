const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const { waitForPasswordResetEmail } = require('../helpers/gmail');
const {
  waitForDashboard,
  generateUniquePassword,
  updateEnvPassword,
} = require('../shared-steps');

test.describe('Forgot Password via Gmail API', () => {
  test('request reset email, submit new password, and verify login', async ({ page }) => {
    const tokenPath = path.join(__dirname, '..', '.gmail-token.json');
    const credentialsPath = path.join(__dirname, '..', 'Credentials.json');

    const appEmail = process.env.MPOWA_USERNAME;
    const currentPassword = process.env.MPOWA_PASSWORD;
    const inboxEmail = process.env.GMAIL_INBOX_EMAIL || appEmail;

    test.skip(!appEmail, 'MPOWA_USERNAME is required in .env');
    test.skip(!currentPassword, 'MPOWA_PASSWORD is required in .env');
    test.skip(!fs.existsSync(credentialsPath), 'Missing Credentials.json in workspace root');
    test.skip(!fs.existsSync(tokenPath), 'Run npm run gmail:auth to generate .gmail-token.json');

    // Generate a unique password — timestamp-based, guaranteed never reused
    const newPassword = generateUniquePassword();
    console.log(`[reset] Current password: ${currentPassword}`);
    console.log(`[reset] New password:     ${newPassword}`);

    // Step 1: Request password reset
    await page.goto('/login');
    await page.getByRole('link', { name: /forgot password/i }).click();
    await expect(page).toHaveURL(/\/forgot-password/);

    const emailInput = page.getByRole('textbox', { name: /email address/i });
    await emailInput.click();
    await emailInput.fill(appEmail);

    await page.getByRole('button', { name: /Send Reset Link/i }).click();

    // App-specific success modal/page
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('button', { name: /^ok$/i }).click();
    await expect(page.getByRole('heading', { name: /email sent/i })).toBeVisible();

    // Step 2: Poll Gmail inbox for reset link
    const email = await waitForPasswordResetEmail({
      toEmail: inboxEmail,
      timeoutMs: 120000,
      pollMs: 4000,
    });

    // Step 3: Open the reset link
    await page.goto(email.resetLink);
    await expect(page).toHaveURL(/\/reset-password/);

    // Step 4: Fill new password + confirm
    const passwordFields = page.locator('input[type="password"]');
    await expect(passwordFields.first()).toBeVisible({ timeout: 20000 });

    const fieldCount = await passwordFields.count();
    if (fieldCount < 2) {
      throw new Error(`Expected at least 2 password fields, found ${fieldCount}`);
    }

    await passwordFields.nth(0).fill(newPassword);
    await passwordFields.nth(1).fill(newPassword);

    const submitButton = page
      .getByRole('button', { name: /submit|reset password|update password|save|confirm/i })
      .first();
    await expect(submitButton).toBeVisible();
    await submitButton.click();

    // Step 5: Wait for redirect to login page (password accepted)
    await expect(page).toHaveURL(/\/login/, { timeout: 15000 });

    // Step 6: Verify login with the new password
    await page.getByRole('textbox', { name: /email address/i }).fill(appEmail);
    await page.getByRole('textbox', { name: /password/i }).fill(newPassword);
    await page.getByRole('button', { name: /login/i }).click();

    await expect(
      page.getByRole('button', { name: 'CardsThree Management Expand/' })
    ).toBeVisible({ timeout: 60000 });

    // Step 7: Save new password to .env for future runs
    updateEnvPassword(newPassword);
    console.log(`[reset] .env MPOWA_PASSWORD updated to: ${newPassword}`);
  });
});
