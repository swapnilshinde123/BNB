// Records DOM changes made before React finishes hydrating, to find what breaks hydration.
const { chromium } = await import('playwright');
const SITE = 'https://www.gomzo.co';
const b = await chromium.launch();
for (const path of ['/', '/stays/pune']) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => {
    window.__log = [];
    const t0 = performance.now();
    const d = (n) => n.nodeType === 1 ? n.tagName.toLowerCase() + (n.id ? '#' + n.id : '') + (n.className && typeof n.className === 'string' ? '.' + n.className.split(' ').slice(0, 2).join('.') : '') : n.nodeType === 3 ? 'text:' + n.textContent.slice(0, 30) : '#' + n.nodeType;
    new MutationObserver((ms) => {
      for (const m of ms) {
        if (window.__log.length > 60) return;
        const s = [...(m.addedNodes || [])].map(d).join(','), r = [...(m.removedNodes || [])].map(d).join(',');
        window.__log.push(Math.round(performance.now() - t0) + 'ms ' + m.type + ' on ' + d(m.target) + (m.attributeName ? ' [' + m.attributeName + ']' : '') + (s ? ' +' + s : '') + (r ? ' -' + r : ''));
      }
    }).observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
    window.addEventListener('error', (e) => window.__log.push(Math.round(performance.now() - t0) + 'ms ERROR ' + String(e.message).slice(0, 60)));
  });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e).slice(0, 80)));
  await page.goto(SITE + path, { waitUntil: 'load' });
  await page.waitForTimeout(2500);
  const log = await page.evaluate(() => window.__log);
  console.log('=== ' + path + ' errors: ' + errs.length);
  for (const l of log) console.log(l);
  await ctx.close();
}
await b.close();
