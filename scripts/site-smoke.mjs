// Live smoke test: every main page and API answers, pages render without script errors,
// home cards and photos appear, and the property page shows its gallery.
import { writeFileSync } from 'node:fs';
const SITE = 'https://www.gomzo.co';
const ADMIN = 'https://admin.gomzo.co';
const out = [];
const ok = (name, pass, note = '') => out.push({ name, pass, note });

const homes = await (await fetch(SITE + '/api/properties')).json();
const home = homes.find((h) => h.active !== false) || homes[0];
ok('Listings API returns homes', Array.isArray(homes) && homes.length > 0, `${homes.length} homes`);

const urls = [
  [SITE + '/', 200], [SITE + '/stays/pune', 200], [SITE + `/rooms/${home.id}`, 200], [SITE + '/my-bookings', 200],
  [SITE + '/saved-homes', 200], [SITE + '/login', 200], [SITE + '/about', 200], [SITE + '/faq', 200], [SITE + '/host-plan', 200],
  [SITE + '/sitemap.xml', 200], [SITE + '/robots.txt', 200], [SITE + '/api/status', 200],
  [SITE + `/api/pricing?propertyId=${home.id}&start=2027-02-10&end=2027-02-12&offer=1`, 200],
  [SITE + `/api/bookings?availability=${home.id}`, 200], [SITE + '/api/bookings', 401], [ADMIN + '/', 200],
];
for (const [u, want] of urls) {
  const r = await fetch(u, { redirect: 'follow' }).catch((e) => ({ status: 'ERR ' + e.message }));
  ok('GET ' + u.replace(SITE, '').replace(ADMIN, 'admin'), r.status === want, `status ${r.status}`);
}
const img = home.image?.startsWith('/') ? SITE + home.image : home.image;
if (img) {
  const r = await fetch(img);
  ok('Home photo loads', r.ok && /image\//.test(r.headers.get('content-type') || ''), `${r.status} ${r.headers.get('content-type')}`);
}
// Signed-in style request must never be served from the public cache.
const priv = await fetch(SITE + '/api/properties', { headers: { Authorization: 'Bearer test-not-a-real-token-000000000000000' } });
ok('Signed-in request bypasses public cache', /private/.test(priv.headers.get('cache-control') || '') && !priv.headers.get('x-cache'), priv.headers.get('cache-control') || '');

const { chromium } = await import('playwright');
const browser = await chromium.launch();
for (const [name, url, check] of [
  ['Home page', SITE + '/', 'img'],
  ['Pune stays page', SITE + '/stays/pune', 'img'],
  ['Property page', SITE + `/rooms/${home.id}`, 'img'],
  ['Admin login page', ADMIN + '/', 'body'],
]) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 160)));
  const broken = [];
  page.on('response', (r) => { if (r.status() >= 500) broken.push(r.status() + ' ' + r.url().slice(0, 100)); });
  await page.goto(url, { waitUntil: 'load', timeout: 60000 });
  await page.waitForTimeout(3500);
  const imgs = await page.evaluate(() => [...document.images].filter((i) => i.complete && i.naturalWidth > 0).length);
  const text = (await page.evaluate(() => document.body.innerText)).length;
  await page.screenshot({ path: `smoke-${name.replace(/\s+/g, '-').toLowerCase()}.png` });
  ok(name + ' renders', text > 200 && (check !== 'img' || imgs > 0), `${imgs} images shown, ${text} chars`);
  ok(name + ' has no script errors', errors.length === 0, errors.join(' | '));
  ok(name + ' has no server errors', broken.length === 0, broken.join(' | '));
  await ctx.close();
}
await browser.close();
const failed = out.filter((x) => !x.pass);
const md = ['## Live smoke test', '', `${out.length - failed.length}/${out.length} checks passed`, '', '| Check | Result | Note |', '|---|---|---|', ...out.map((x) => `| ${x.name} | ${x.pass ? 'pass' : '**FAIL**'} | ${x.note.replace(/\|/g, '/')} |`)].join('\n');
writeFileSync('smoke.md', md);
console.log(md);
