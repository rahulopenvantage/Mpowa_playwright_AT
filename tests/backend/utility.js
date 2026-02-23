/**
 * Utility helpers — password generation, environment management.
 */
const fs = require('fs');
const path = require('path');

/**
 * Generate a unique password using the current timestamp.
 * Format: Rset!YYMMDDHHmmss  (always unique, never reused)
 * Meets typical password rules: uppercase, lowercase, special char, digit, 14+ chars.
 */
function generateUniquePassword() {
  const now = new Date();
  const ts = [
    String(now.getFullYear()).slice(2),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
    String(now.getHours()).padStart(2, '0'),
    String(now.getMinutes()).padStart(2, '0'),
    String(now.getSeconds()).padStart(2, '0'),
  ].join('');
  return `Rset!${ts}`;
}

/**
 * Persist a new MPOWA_PASSWORD value to the .env file.
 * Also updates process.env so subsequent tests in the same run pick it up.
 */
function updateEnvPassword(newPassword) {
  const envPath = path.join(__dirname, '..', '..', '.env');
  const envRaw = fs.readFileSync(envPath, 'utf8');

  if (/^MPOWA_PASSWORD=.*$/m.test(envRaw)) {
    const updated = envRaw.replace(/^MPOWA_PASSWORD=.*$/m, `MPOWA_PASSWORD=${newPassword}`);
    fs.writeFileSync(envPath, updated, 'utf8');
  } else {
    const appended = `${envRaw.trimEnd()}\nMPOWA_PASSWORD=${newPassword}\n`;
    fs.writeFileSync(envPath, appended, 'utf8');
  }

  process.env.MPOWA_PASSWORD = newPassword;
}

/**
 * Reload .env and return the current MPOWA_PASSWORD.
 * Useful after the forgot-password test has changed the password mid-run.
 */
function reloadEnvPassword() {
  // Clear the require cache for dotenv to force fresh reload
  delete require.cache[require.resolve('dotenv')];
  require('dotenv').config({ override: true });
  return process.env.MPOWA_PASSWORD;
}

/**
 * Throw if a required environment variable is missing or empty.
 * @param {string} name  - variable name for the error message
 * @param {string} value - the current value
 * @returns {string} the value if present
 */
function requiredEnv(name, value) {
  if (!value) {
    throw new Error(
      `Missing required environment variable ${name}. Add it to .env and try again.`
    );
  }
  return value;
}

module.exports = {
  generateUniquePassword,
  updateEnvPassword,
  reloadEnvPassword,
  requiredEnv,
};
