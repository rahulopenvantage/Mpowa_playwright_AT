/**
 * Navigation helpers — sidebar menu interactions, page navigation.
 */
const { expect } = require('@playwright/test');

/**
 * Expand the Management sidebar menu (if not already expanded).
 */
async function navigateToManagement(page) {
  await page.getByRole('button', { name: 'CardsThree Management Expand/' }).click();
}

/**
 * Navigate to Management > Users and assert the URL.
 * Assumes the user is already authenticated on the dashboard.
 */
async function navigateToUsers(page) {
  await page.getByRole('link', { name: 'UsersThree Users' }).click();
  await expect(page).toHaveURL(/.*management\/users/);
}

/**
 * Navigate to Management > Branches.
 * Expands the Management sidebar first.
 */
async function navigateToBranches(page) {
  await navigateToManagement(page);
  await page.getByRole('link', { name: 'Branches' }).click();
}

/**
 * Navigate to Management > Audit Log.
 * Expands the Management sidebar first.
 */
async function navigateToAuditLog(page) {
  await navigateToManagement(page);
  await page.getByRole('link', { name: 'Audit Log' }).click();
  await expect(page).toHaveURL(/.*audit-log/);
}

/**
 * Switch to the Access Logs tab on the Audit Log page.
 * Assumes already on /audit-log.
 */
async function navigateToAccessLogs(page) {
  await page.getByRole('tab', { name: 'Access Logs tab' }).click();
  await expect(page).toHaveURL(/.*access-logs/);
}

module.exports = {
  navigateToManagement,
  navigateToUsers,
  navigateToBranches,
  navigateToAuditLog,
  navigateToAccessLogs,
};
