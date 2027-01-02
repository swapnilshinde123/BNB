// Fails if a secret-looking value is in the browser bundle (dist/client) or in a tracked file.
// Usage: node scripts/secret-scan.mjs   (run after `npm run build` to include the bundle)
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const PATTERNS = [
  ['Google API key', /AIza[0-9A-Za-z_-]{35}/],
  ['Stripe/Cashfree-style live key', /\b(?:sk|rk)_live_[0-9A-Za-z]{10,}/],
  ['Private key block', /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/],
  ['GitHub token', /\bgh[pousr]_[0-9A-Za-z]{36}\b/],
  ['Slack token', /\bxox[abprs]-[0-9A-Za-z-]{10,}/],
  ['AWS access key', /\bAKIA[0-9A-Z]{16}\b/],
  ['Cloudflare API token', /\bcfut_[0-9A-Za-z]{30,}/],
];
// Names of server-only settings that must never reach browser code.
const SERVER_NAMES = /\b(?:CASHFREE_SECRET_KEY|GMAIL_RELAY_SECRET|ID_FILE_SIGNING_KEY|ID_STORAGE_SUPABASE_KEY|RESEND_API_KEY|SETTINGS_ENCRYPTION_KEY|WHATSAPP_ACCESS_TOKEN|WHATSAPP_APP_SECRET|WHATSAPP_VERIFY_TOKEN|GOOGLE_CLIENT_SECRET)\b/;

const hits = [];
function scanText(label, text, serverNames) {
  for (const [name, re] of PATTERNS) if (re.test(text)) hits.push(`${label}: ${name}`);
  if (serverNames && SERVER_NAMES.test(text)) hits.push(`${label}: server-only setting name ${text.match(SERVER_NAMES)[0]}`);
}
function walk(dir) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    const s = statSync(p);
    if (s.isDirectory()) walk(p);
    else if (/\.(js|mjs|css|html|json|map|txt)$/.test(f) && s.size < 20e6) scanText(p, readFileSync(p, 'utf8'), true);
  }
}
if (existsSync('dist/client')) walk('dist/client');
else console.log('dist/client not built; scanning tracked files only.');

const tracked = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0').filter(Boolean);
for (const f of tracked) {
  if (/(^|\/)(package-lock\.json|.*\.(png|jpe?g|webp|gif|ico|mp4|woff2?|ttf|apk|aab|zip))$/i.test(f)) continue;
  if (/\.env(\..*)?$/.test(f) && !f.endsWith('.env.example')) hits.push(`${f}: an env file is committed`);
  try {
    const s = statSync(f);
    if (s.size < 5e6) scanText(f, readFileSync(f, 'utf8'), false);
  } catch {}
}
if (hits.length) {
  console.error('Possible secrets found:\n' + hits.map((h) => ' - ' + h).join('\n'));
  process.exit(1);
}
console.log(`Secret scan clean: ${tracked.length} tracked files${existsSync('dist/client') ? ' and the browser bundle' : ''}.`);
