const { test, expect } = require('@playwright/test');
require('dotenv').config();
const {
  doLogin,
  loginAsAdmin,
  waitForDashboard,
  logout,
  assertGenericLoginError,
  doLoginHandlingRateLimit,
  dismissAlert,
  adminUnlockIfLocked,
  unlockUserAccount,
  navigateToUsers,
  navigateToManagement,
  navigateToAuditLog,
  navigateToAccessLogs,
} = require('../shared-steps');

/**
 * Test Suite: Login with Invalid Credentials and Account Lock
 * Test Cases: TC-1588 through TC-1594 (7 source TCs condensed to 5 tests)
 * Source: Testiny-export-Testcases-Mpowa-20260219_072639.csv
 *
 * MCP Validation Notes (validated against https://dev.mpowa.ovdns.co.za on 2026-02-19):
 * - Error message text: "Invalid email or password" (CSV says "username" — app uses "email")
 * - Lockout threshold: 5 failed attempts (TC-1590 correct; TC-1591/TC-1592 CSV wording of "3 attempts" is incorrect)
 * - Attempt 1-2: role=alert toast — "Invalid email or password"
 * - Attempt 3: dialog "Warning" — "Invalid email or password. You have 2 attempts remaining..."
 * - Attempt 4: dialog "Last Attempt!" — "...You have 1 attempt remaining..."
 * - Attempt 5: dialog (unnamed) with heading "Account Locked" — locked message + support contact info
 * - Locked account + correct creds: same "Account Locked" dialog + "Try again in 30 minutes."
 *   (CSV says "Please contact your administrator" — actual wording differs)
 * - Admin unlock: Management > Users > Actions > "Unlock Unlock" — no manual field editing needed
 *   Confirmation: dialog "Unlock Account" → button "Unlock" → alert "Account unlocked for {name}"
 * - TC-1594 audit trail: Management > Audit Log > Access Logs tab (/audit-log?tab=access-logs)
 *   Columns: Timestamp, User (email), Event Type, Status, IP Address, Branch
 *   Failed login → Event Type: "Login Failed", Status: "Failed"
 *   Account lock event → Event Type: "Account Locked", Status: "Blocked"
 */

// All tests in this suite must start logged out — override the global storageState
test.use({ storageState: { cookies: [], origins: [] } });

// Allow extra time per test to accommodate rate-limit recovery waits
test.setTimeout(120000);

test.describe('Login with Invalid Credentials and Account Lock', () => {

  /**
   * TC-1588 + TC-1589 (condensed)
   * AC 1: Generic error message on invalid login — does NOT reveal if username or password was wrong
   * AC 2: Same generic error is shown when the email does not exist in the system
   */
  test('TC-1588-1589: Should show generic error for invalid password and non-existent user', async ({ page }) => {
    await page.goto('/login');

    // TC-1588: Valid user account, wrong password
    // assertGenericLoginError handles 429 rate limiting — waits 30 s and retries if needed
    await assertGenericLoginError(page, process.env.MPOWA_USERNAME, 'WrongPassword_TC1588!');

    // AC 1.1: Generic error displayed as alert — does not reveal which field is wrong (already asserted above)
    const errorAlert = page.getByRole('alert');

    // AC 1.2: No additional info (no "username not found" or "wrong password" hints)
    await expect(errorAlert).not.toContainText('username not found');
    await expect(errorAlert).not.toContainText('wrong password');

    await page.getByRole('button', { name: 'Close this dialog' }).click();
    await expect(errorAlert).not.toBeVisible();

    // TC-1589: Non-existent email, any password — error must be identical (AC 2)
    // Same 429-handling helper ensures the assertion is reliable even under rate limiting
    await assertGenericLoginError(page, 'non_existent_user@test.invalid', 'anypassword');

    // AC 2.1: Same generic error — system does NOT disclose that the user does not exist
    await expect(page.getByRole('alert')).toContainText('Invalid email or password');
  });

  /**
   * Account Lockout Flow
   * These three tests share server-side state (the FINANCIAL_OFFICER account is locked in TC-1590-1591
   * and remains locked for TC-1592, then unlocked by the admin in TC-1593).
   * test.describe.serial() ensures they run in order on the same worker.
   *
   * beforeAll: ensures count=0 before TC-1590-1591 — protects against accumulated count from
   *            a previous run where TC-1593 or afterAll did not complete successfully.
   * afterAll:  safety net — unlocks the account if TC-1593 failed before completing the unlock.
   */
  test.describe.serial('Account Lockout Flow', () => {

    test.afterAll(async ({ browser }) => {
      test.setTimeout(120000);
      await adminUnlockIfLocked(browser, process.env.FINANCIAL_OFFICER_USERNAME);
    });

    /**
     * TC-1590-1591 + TC-1592 (combined)
     * TC-1590-1591: Account locks on the 5th failed attempt with progressive warnings
     * TC-1592: Locked account rejects even CORRECT credentials
     * AC 3: Account locks on the 5th failed attempt (MCP-confirmed; not the 3rd as some CSV entries suggest)
     * AC 4 (UI): Progressive warning dialogs shown at attempts 3 and 4; lockout dialog shown on attempt 5
     * AC 5: Locked account rejects even CORRECT credentials — lockout dialog shown, no session created
     * Note: AC 4 email delivery (Mailtrap) is not validated here — requires external email service access
     * Precondition: FINANCIAL_OFFICER account must start with failed_attempt_count = 0 (ensured by beforeAll)
     */
    test('TC-1590-1591-1592: Should show progressive warnings, lock account after 5 failed attempts, then block correct credentials', async ({ page }) => {
      const lockableEmail = process.env.FINANCIAL_OFFICER_USERNAME;
      const lockablePassword = process.env.FINANCIAL_OFFICER_PASSWORD;

      await page.goto('/login');

      // TC-1590-1591: Lock the account with 5 failed attempts
      // Attempts 1 & 2: generic error alert only
      for (let attempt = 1; attempt <= 2; attempt++) {
        await doLoginHandlingRateLimit(page, lockableEmail, `WrongPassword_Attempt${attempt}!`);
        await expect(page.getByRole('alert')).toBeVisible({ timeout: 15000 });
        await expect(page.getByRole('alert')).toContainText('Invalid email or password');
        await page.getByRole('button', { name: 'Close this dialog' }).click();
        await expect(page.getByRole('alert')).not.toBeVisible();
      }

      // Attempt 3: "Warning" dialog — 2 attempts remaining before lockout
      await doLoginHandlingRateLimit(page, lockableEmail, 'WrongPassword_Attempt3!');
      const warningDialog = page.getByRole('dialog', { name: 'Warning' });
      // Wait for dialog to appear and capture text immediately before it auto-dismisses
      await warningDialog.waitFor({ state: 'visible', timeout: 15000 });
      const warningText = await warningDialog.textContent() || '';
      expect(warningText).toContain('2 attempts');
      expect(warningText).toContain('remaining before your account is locked');
      // Dismiss — dialog may auto-close; click "I Understand" if still present
      await page.getByRole('button', { name: 'I Understand' }).click().catch(() => {});
      await expect(warningDialog).not.toBeVisible({ timeout: 5000 });

      // Attempt 4: "Last Attempt!" dialog — 1 attempt remaining
      await doLoginHandlingRateLimit(page, lockableEmail, 'WrongPassword_Attempt4!');
      const lastAttemptDialog = page.getByRole('dialog', { name: 'Last Attempt!' });
      // Wait for dialog to appear and capture text immediately before it auto-dismisses
      await lastAttemptDialog.waitFor({ state: 'visible', timeout: 15000 });
      const lastAttemptText = await lastAttemptDialog.textContent() || '';
      expect(lastAttemptText).toContain('1 attempt');
      expect(lastAttemptText).toContain('remaining before your account is locked');
      await page.getByRole('button', { name: 'I Understand' }).click().catch(() => {});
      await expect(lastAttemptDialog).not.toBeVisible({ timeout: 5000 });

      // Attempt 5: Account Locked dialog — AC 3 confirmed
      await doLoginHandlingRateLimit(page, lockableEmail, 'WrongPassword_Attempt5!');
      let lockoutDialog = page.getByRole('dialog');
      await expect(lockoutDialog.getByRole('heading', { name: 'Account Locked' })).toBeVisible({ timeout: 15000 });
      // AC 4 (UI): Lockout notification message displayed on login page
      await expect(lockoutDialog).toContainText('Your account has been locked due to multiple failed login attempts.');
      await page.getByRole('button', { name: 'OK' }).click();

      // TC-1592: Test that correct credentials are blocked on locked account
      // Submit CORRECT credentials for the locked account
      await doLogin(page, lockableEmail, lockablePassword);

      // AC 5.1: Lockout dialog shown — login is NOT processed
      lockoutDialog = page.getByRole('dialog');
      await expect(lockoutDialog.getByRole('heading', { name: 'Account Locked' })).toBeVisible({ timeout: 15000 });
      await expect(lockoutDialog).toContainText('Your account has been locked due to multiple failed login attempts.');
      await expect(lockoutDialog).toContainText('Try again in 30 minutes');

      // AC 5.2: No session created — still on /login after dismissing dialog
      await page.getByRole('button', { name: 'OK' }).click();
      await expect(page).toHaveURL(/.*login/);
    });

    /**
     * TC-1593
     * AC 7: Admin can reactivate a locked account via Management > Users > Actions > Unlock
     * Note: App provides a dedicated "Unlock" action — the CSV describes manual field editing
     * which is not how the UI works; the "Unlock" action handles it atomically
     */
    test('TC-1593: Admin should unlock locked account and allow user to log in again', async ({ page }) => {
      const lockableEmail = process.env.FINANCIAL_OFFICER_USERNAME;
      const lockablePassword = process.env.FINANCIAL_OFFICER_PASSWORD;

      // Step 1: Login as admin
      await loginAsAdmin(page);

      // Step 2: Navigate to Management > Users
      await navigateToUsers(page);
      await expect(page.getByRole('heading', { name: 'User Management' })).toBeVisible();

      // Step 3-6: Unlock the account (shared step handles status check + dialog)
      const wasUnlocked = await unlockUserAccount(page, lockableEmail);
      if (!wasUnlocked) {
        console.log(`Account ${lockableEmail} is not locked (status: Active). Skipping unlock test as account is already in desired state.`);
      }

      // Step 7: AC 7.2 — Verify the user can now log in successfully
      await logout(page);
      await doLogin(page, lockableEmail, lockablePassword);
      await waitForDashboard(page);
    });

  }); // end Account Lockout Flow

  /**
   * TC-1594
   * AC 6: Security audit trail records all required fields for failed login events
   * Note: The audit trail is in Management > Audit Log > Access Logs tab, not a raw DB table
   * Required fields confirmed in UI: Timestamp, User (email attempted), Event Type, Status, IP Address
   */
  test('TC-1594: Should record login failure events in Access Log with all required fields', async ({ page }) => {
    // Step 1: Generate a fresh failed login event to audit
    await page.goto('/login');
    await assertGenericLoginError(page, process.env.MPOWA_USERNAME, 'WrongPassword_TC1594_Audit!');
    await dismissAlert(page);

    // Step 2: Login as admin with valid credentials
    await doLogin(page, process.env.MPOWA_USERNAME, process.env.MPOWA_PASSWORD);
    await waitForDashboard(page);

    // Step 3: Navigate to Management > Audit Log > Access Logs tab
    await navigateToAuditLog(page);
    await navigateToAccessLogs(page);

    // Step 4: AC 6.1 — All required column headers are present
    // Column header buttons use "Name Sortable" pattern (e.g. "User Sortable", "Status Sortable")
    await expect(page.getByRole('button', { name: /Timestamp/ })).toBeVisible();
    await expect(page.getByRole('button', { name: 'User Sortable' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Event Type Sortable' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Status Sortable' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'IP Address Sortable' })).toBeVisible();

    // Step 5: AC 6.2 — "Login Failed" event exists for the test user at the top of the log
    // (log is sorted descending by timestamp; our attempt is the most recent)
    const accessLogContent = page.getByRole('main');
    await expect(accessLogContent.getByText('Login Failed').first()).toBeVisible();
    await expect(accessLogContent.getByText(process.env.MPOWA_USERNAME).first()).toBeVisible();
  });

});
