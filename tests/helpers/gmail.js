const fs = require('fs');
const path = require('path');
const { google } = require('googleapis');

const CREDENTIALS_PATH = path.join(__dirname, '..', '..', 'Credentials.json');
const TOKEN_PATH = path.join(__dirname, '..', '..', '.gmail-token.json');

function decodeBase64Url(data) {
  if (!data) return '';
  const normalized = data.replace(/-/g, '+').replace(/_/g, '/');
  return Buffer.from(normalized, 'base64').toString('utf8');
}

function collectBodies(part, out = []) {
  if (!part) return out;

  if (part.body && part.body.data) {
    const decoded = decodeBase64Url(part.body.data);
    if (decoded) out.push(decoded);
  }

  if (Array.isArray(part.parts)) {
    for (const child of part.parts) collectBodies(child, out);
  }

  return out;
}

function extractResetLink(text) {
  if (!text) return null;

  const patterns = [
    /https?:\/\/[^\s"'<>]*\/reset-password\/[A-Za-z0-9._~%-]+/gi,
    /https?:\/\/[^\s"'<>]*\/reset-password\?token=[A-Za-z0-9._~%-]+/gi,
    /https?:\/\/[^\s"'<>]*\/reset[^\s"'<>]*/gi,
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match && match[0]) {
      return match[0].replace(/[)>\]"']+$/, '');
    }
  }
  return null;
}

function getOAuthConfig() {
  if (!fs.existsSync(CREDENTIALS_PATH)) {
    throw new Error('Missing Credentials.json in workspace root');
  }
  if (!fs.existsSync(TOKEN_PATH)) {
    throw new Error('Missing .gmail-token.json. Run npm run gmail:auth first');
  }

  const rawCreds = JSON.parse(fs.readFileSync(CREDENTIALS_PATH, 'utf8'));
  const creds = rawCreds.installed || rawCreds.web;
  if (!creds) {
    throw new Error('Credentials.json must contain installed/web credentials');
  }

  const tokens = JSON.parse(fs.readFileSync(TOKEN_PATH, 'utf8'));
  return {
    clientId: creds.client_id,
    clientSecret: creds.client_secret,
    redirectUri: (creds.redirect_uris && creds.redirect_uris[0]) || 'http://localhost',
    tokens,
  };
}

async function createGmailClient() {
  const { clientId, clientSecret, redirectUri, tokens } = getOAuthConfig();
  const oauth2 = new google.auth.OAuth2(clientId, clientSecret, redirectUri);
  oauth2.setCredentials(tokens);
  return google.gmail({ version: 'v1', auth: oauth2 });
}

async function waitForPasswordResetEmail({ toEmail, timeoutMs = 120000, pollMs = 4000 }) {
  const gmail = await createGmailClient();
  const deadline = Date.now() + timeoutMs;
  const afterEpochSec = Math.floor(Date.now() / 1000) - 5;

  const query = [
    toEmail ? `to:${toEmail}` : '',
    '(subject:reset OR subject:password)',
    `after:${afterEpochSec}`,
    'in:inbox',
  ].filter(Boolean).join(' ');

  while (Date.now() < deadline) {
    const list = await gmail.users.messages.list({
      userId: 'me',
      q: query,
      maxResults: 10,
    });

    const messages = list.data.messages || [];
    for (const m of messages) {
      const msg = await gmail.users.messages.get({
        userId: 'me',
        id: m.id,
        format: 'full',
      });

      const payload = msg.data.payload;
      const bodies = collectBodies(payload);
      const subjectHeader = (payload?.headers || []).find(
        (h) => h.name && h.name.toLowerCase() === 'subject'
      );
      const subject = subjectHeader?.value || '';

      const combined = `${subject}\n${bodies.join('\n')}`;
      const resetLink = extractResetLink(combined);
      if (resetLink) {
        return { resetLink, subject, messageId: m.id };
      }
    }

    await new Promise((r) => setTimeout(r, pollMs));
  }

  throw new Error(`No password reset email found within ${Math.round(timeoutMs / 1000)}s`);
}

module.exports = {
  waitForPasswordResetEmail,
  extractResetLink,
};
