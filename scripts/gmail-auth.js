const fs = require('fs');
const path = require('path');
const http = require('http');
const { exec } = require('child_process');
const readline = require('readline');
const { google } = require('googleapis');
require('dotenv').config();

const CREDENTIALS_PATH = path.join(__dirname, '..', 'Credentials.json');
const TOKEN_PATH = path.join(__dirname, '..', '.gmail-token.json');

function loadOAuthConfig() {
  if (!fs.existsSync(CREDENTIALS_PATH)) {
    throw new Error(`Missing Credentials.json at ${CREDENTIALS_PATH}`);
  }

  const raw = JSON.parse(fs.readFileSync(CREDENTIALS_PATH, 'utf8'));
  const creds = raw.installed || raw.web;
  if (!creds) {
    throw new Error('Credentials.json must contain "installed" or "web" OAuth config');
  }

  return {
    clientId: creds.client_id,
    clientSecret: creds.client_secret,
    redirectUri: (creds.redirect_uris && creds.redirect_uris[0]) || 'http://localhost',
  };
}

async function askQuestion(prompt) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  const answer = await new Promise((resolve) => rl.question(prompt, resolve));
  rl.close();
  return answer.trim();
}

function openBrowser(url) {
  const safeUrl = `"${url}"`;
  const platform = process.platform;

  if (platform === 'win32') {
    exec(`start "" ${safeUrl}`);
    return;
  }
  if (platform === 'darwin') {
    exec(`open ${safeUrl}`);
    return;
  }
  exec(`xdg-open ${safeUrl}`);
}

async function waitForOAuthCode(oAuth2Client, timeoutMs = 180000) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      try {
        const url = new URL(req.url, 'http://localhost:53682');
        const code = url.searchParams.get('code');
        const error = url.searchParams.get('error');

        if (error) {
          res.writeHead(400, { 'Content-Type': 'text/html' });
          res.end('<h2>Authorization failed.</h2><p>You can close this tab and retry.</p>');
          clearTimeout(timer);
          server.close();
          reject(new Error(`Google OAuth error: ${error}`));
          return;
        }

        if (code) {
          res.writeHead(200, { 'Content-Type': 'text/html' });
          res.end('<h2>Authorization successful ✅</h2><p>You can close this tab and return to VS Code.</p>');
          clearTimeout(timer);
          server.close();
          resolve(code);
          return;
        }

        res.writeHead(200, { 'Content-Type': 'text/html' });
        res.end('<h2>Waiting for authorization...</h2>');
      } catch (err) {
        clearTimeout(timer);
        server.close();
        reject(err);
      }
    });

    const timer = setTimeout(() => {
      server.close();
      reject(new Error('Timed out waiting for OAuth callback on localhost:53682'));
    }, timeoutMs);

    server.listen(53682, '127.0.0.1');
  });
}

async function main() {
  const { clientId, clientSecret, redirectUri } = loadOAuthConfig();
  const preferredRedirect = 'http://localhost:53682';
  const effectiveRedirect = (redirectUri || '').startsWith('http://localhost')
    ? preferredRedirect
    : redirectUri;

  const oAuth2Client = new google.auth.OAuth2(clientId, clientSecret, effectiveRedirect);
  const scopes = [
    'https://www.googleapis.com/auth/gmail.readonly',
  ];

  const authUrl = oAuth2Client.generateAuthUrl({
    access_type: 'offline',
    prompt: 'consent',
    scope: scopes,
  });

  console.log('\n1) Opening Google consent in your default browser...\n');
  openBrowser(authUrl);

  console.log('If browser did not open, use this URL manually:\n');
  console.log(authUrl);
  console.log('\n2) Approve access. We will capture the callback automatically.\n');

  let code;
  try {
    code = await waitForOAuthCode(oAuth2Client, 180000);
  } catch (e) {
    console.log('\nAutomatic callback capture failed. Falling back to manual code paste.\n');
    code = await askQuestion('Authorization code: ');
    if (!code) {
      throw new Error('No authorization code provided.');
    }
  }

  const { tokens } = await oAuth2Client.getToken(code);
  if (!tokens.refresh_token) {
    console.warn('\nNo refresh token returned. Re-run and ensure consent prompt appears.\n');
  }

  fs.writeFileSync(TOKEN_PATH, JSON.stringify(tokens, null, 2), 'utf8');
  console.log(`\nSaved Gmail token to ${TOKEN_PATH}`);
  console.log('You can now run forgot-password Gmail tests.\n');
}

main().catch((err) => {
  console.error('\nGmail auth setup failed:', err.message);
  process.exit(1);
});
