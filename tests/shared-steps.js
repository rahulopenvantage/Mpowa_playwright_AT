/**
 * Shared Steps — single import point for all reusable test helpers.
 *
 * Usage in any spec file:
 *   const { loginAsAdmin, navigateToUsers, unlockUserAccount } = require('../shared-steps');
 *   // or from a subfolder:
 *   const { doLogin, waitForDashboard } = require('../../shared-steps');
 *
 * Backend files (implementation):
 *   ./backend/auth.js          — login, logout, session helpers
 *   ./backend/navigation.js    — sidebar menu navigation
 *   ./backend/admin-actions.js — user management actions (unlock, etc.)
 *   ./backend/assertions.js    — login error assertions, rate-limit handling
 *   ./backend/utility.js       — password generation, .env management
 */

const auth = require('./backend/auth');
const navigation = require('./backend/navigation');
const adminActions = require('./backend/admin-actions');
const assertions = require('./backend/assertions');
const utility = require('./backend/utility');

module.exports = {
  ...auth,
  ...navigation,
  ...adminActions,
  ...assertions,
  ...utility,
};
