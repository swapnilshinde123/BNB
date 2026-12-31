// Measures the live GOMZO site from outside: API latency, payload size, server DB time,
// cache status and conditional requests, then page paint times in a real browser.
// Usage: node scripts/perf-probe.mjs <label>   (writes perf/<label>.json)
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';

const SITE = process.env.SITE || 'https://www.gomzo.co';
const label = process.argv[2] || 'run';
const RUNS = Number(process.env.RUNS || 8);

function curl(url, extra = []) {
  const fmt = '%{http_code}|%{time_starttransfer}|%{time_total}|%{size_download}';
  const out = execFileSync('curl', ['-s', '-o', '/dev/null', '-D', '/tmp/h.txt', '-w', fmt, ...extra, url], { encoding: 'utf8' });
  const [code, ttfb, total, size] = out.split('|');
  const raw = execFileSync('cat', ['/tmp/h.txt'], { encoding: 'utf8' });
  const h = {};
  for (const line of raw.split(/\r?\n/)) {
    const i = line.indexOf(':');
    if (i > 0) h[line.slice(0, i).toLowerCase()] = line.slice(i + 1).trim();
  }
  return { code: Number(code), ttfb: Number(ttfb) * 1000, total: Number(total) * 1000, bytes: Number(size), h };
}
const median = (a) => {
  const s = [...a].sort((x, y) => x - y);
  return s.length ? Math.round(s[Math.floor(s.length / 2)]) : null;
};
const p90 = (a) => {
  const s = [...a].sort((x, y) => x - y);
  return s.length ? Math.round(s[Math.min(s.length - 1, Math.floor(s.length * 0.9))]) : null;
};
const dbOf = (st = '') => {
  const m = st.match(/db;desc="(\d+) queries";dur=(\d+)/);
  const a = st.match(/app;dur=(\d+)/);
  return { queries: m ? Number(m[1]) : null, dbMs: m ? Number(m[2]) : null, appMs: a ? Number(a[1]) : null };
};

function probe(name, url) {
  const runs = [];
  for (let i = 0; i < RUNS; i++) runs.push(curl(url, ['-H', 'Accept-Encoding: br, gzip']));
  const plain = curl(url, ['-H', 'Accept-Encoding: identity']);
  const gz = curl(url, ['-H', 'Accept-Encoding: gzip']);
  const last = runs[runs.length - 1];
  const etag = last.h.etag;
  const cond = etag ? curl(url, ['-H', `If-None-Match: ${etag}`, '-H', 'Accept-Encoding: br, gzip']) : null;
  const dbs = runs.map((r) => dbOf(r.h['server-timing']));
  const hits = runs.filter((r) => /HIT/i.test(r.h['cf-cache-status'] || r.h['x-edge-cache'] || '')).length;
  return {
    name,
    url: url.replace(SITE, ''),
    status: last.code,
    ttfbMedian: median(runs.map((r) => r.ttfb)),
    ttfbP90: p90(runs.map((r) => r.ttfb)),
    totalMedian: median(runs.map((r) => r.total)),
    firstTtfb: Math.round(runs[0].ttfb),
    bytesRaw: plain.bytes,
    bytesGzip: gz.bytes,
    bytesBr: last.bytes,
    encoding: last.h['content-encoding'] || 'none',
    cacheControl: last.h['cache-control'] || '',
    cacheStatus: last.h['cf-cache-status'] || last.h['x-edge-cache'] || '',
    cacheHits: `${hits}/${RUNS}`,
    etag: !!etag,
    conditional: cond ? cond.code : null,
    conditionalBytes: cond ? cond.bytes : null,
    dbQueries: dbs[dbs.length - 1].queries,
    dbMsMedian: median(dbs.map((d) => d.dbMs).filter((x) => x !== null)),
    serverMsMedian: median(dbs.map((d) => d.appMs).filter((x) => x !== null)),
  };
}

const homes = JSON.parse(execFileSync('curl', ['-s', '--compressed', SITE + '/api/properties'], { encoding: 'utf8' }));
const home = homes.find((h) => h.active !== false) || homes[0];
const d = new Date(Date.now() + 20 * 864e5);
const ymd = (x) => x.toISOString().slice(0, 10);
const start = ymd(d);
const end = ymd(new Date(d.getTime() + 2 * 864e5));

const api = [
  ['Listings API', `${SITE}/api/properties`],
  ['Pricing API', `${SITE}/api/pricing?propertyId=${home.id}&start=${start}&end=${end}&offer=1`],
  ['Availability API', `${SITE}/api/bookings?availability=${home.id}`],
  ['Reviews API', `${SITE}/api/reviews?propertyId=${home.id}`],
  ['Home page', `${SITE}/`],
  ['Pune stays page', `${SITE}/stays/pune`],
  ['Property page', `${SITE}/rooms/${home.id}`],
].map(([n, u]) => probe(n, u));

// Page paint times in Chromium, with a mobile viewport.
let pages = [];
try {
  const { chromium } = await import('playwright');
  const browser = await chromium.launch();
  for (const [name, path] of [['Home page', '/'], ['Pune stays page', '/stays/pune'], ['Property page', `/rooms/${home.id}`]]) {
    const samples = [];
    for (let i = 0; i < 3; i++) {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, userAgent: 'Mozilla/5.0 (Linux; Android 14) GomzoPerfProbe' });
      const page = await ctx.newPage();
      let bytes = 0, requests = 0, images = 0, imageBytes = 0;
      page.on('response', async (r) => {
        requests++;
        const len = Number(r.headers()['content-length'] || 0);
        bytes += len;
        if (r.request().resourceType() === 'image') { images++; imageBytes += len; }
      });
      await page.addInitScript(() => {
        window.__lcp = 0;
        new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lcp = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true });
      });
      const t0 = Date.now();
      await page.goto(SITE + path, { waitUntil: 'load', timeout: 60000 });
      const load = Date.now() - t0;
      await page.waitForTimeout(1500);
      const m = await page.evaluate(() => {
        const nav = performance.getEntriesByType('navigation')[0];
        const fcp = performance.getEntriesByName('first-contentful-paint')[0];
        return { ttfb: nav ? nav.responseStart : null, fcp: fcp ? fcp.startTime : null, lcp: window.__lcp || null, dom: nav ? nav.domContentLoadedEventEnd : null };
      });
      samples.push({ ...m, load, bytes, requests, images, imageBytes });
      await ctx.close();
    }
    const md = (k) => median(samples.map((s) => s[k]).filter((x) => x != null));
    pages.push({ name, path, ttfb: md('ttfb'), fcp: md('fcp'), lcp: md('lcp'), domReady: md('dom'), load: md('load'), requests: md('requests'), transferKB: Math.round(md('bytes') / 1024), images: md('images'), imageKB: Math.round(md('imageBytes') / 1024) });
  }
  await browser.close();
} catch (e) {
  pages = [{ error: String(e).slice(0, 300) }];
}

const result = { label, at: new Date().toISOString(), site: SITE, runsPerEndpoint: RUNS, runner: process.env.RUNNER_OS || 'local', api, pages };
mkdirSync('perf', { recursive: true });
writeFileSync(`perf/${label}.json`, JSON.stringify(result, null, 2));
const rows = api.map((a) => `| ${a.name} | ${a.status} | ${a.ttfbMedian} | ${a.ttfbP90} | ${a.serverMsMedian ?? '–'} | ${a.dbQueries ?? '–'} / ${a.dbMsMedian ?? '–'} | ${(a.bytesRaw / 1024).toFixed(1)} → ${(a.bytesBr / 1024).toFixed(1)} KB (${a.encoding}) | ${a.cacheStatus || '–'} ${a.cacheHits} | ${a.etag ? 'yes, ' + a.conditional : 'no'} |`);
const md = [`## GOMZO perf: ${label}`, '', '| Endpoint | Status | TTFB median ms | TTFB p90 | Server ms | DB queries / ms | Size raw → sent | Cache | ETag / 304 |', '|---|---|---|---|---|---|---|---|---|', ...rows, '', '| Page | TTFB | FCP | LCP | Load | Requests | KB | Images (KB) |', '|---|---|---|---|---|---|---|---|', ...pages.map((p) => `| ${p.name} | ${Math.round(p.ttfb)} | ${Math.round(p.fcp)} | ${Math.round(p.lcp)} | ${p.load} | ${p.requests} | ${p.transferKB} | ${p.images} (${p.imageKB}) |`)].join('\n');
writeFileSync(`perf/${label}.md`, md);
console.log(md);
