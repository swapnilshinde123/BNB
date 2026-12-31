// Edge cache for public, signed-out API reads (listings, prices, calendars), keyed by a data
// version kept in KV so any change a host or guest makes retires older copies at once.
// Never used for signed-in requests, admin reads, bookings, payments or guest details.
declare const __GOMZO_BUILD__: string | undefined;

type Rule = { name: string; fresh: number; stale: number };
const SESSION = /(?:^|;\s*)(?:gomzo_session|aangan_google_session)=/;
const GUEST_HOSTS = new Set(['www.gomzo.co', 'gomzo.co', '127.0.0.1', 'localhost']);
const only = (url: URL, allowed: string[]) => [...url.searchParams.keys()].every((k) => allowed.includes(k));

/** Which public endpoint this is, and how long a copy stays fresh and then usable while refreshing. */
export function publicApiRule(request: Request, url: URL): Rule | null {
  if (request.method !== 'GET' || !GUEST_HOSTS.has(url.hostname)) return null;
  // Any sign of a signed-in visitor (cookie, app token, or the preview's identity header) skips the cache.
  if (request.headers.has('authorization') || request.headers.has('oai-authenticated-user-email') || SESSION.test(request.headers.get('cookie') || '')) return null;
  const p = url.pathname;
  if (p === '/api/properties' && only(url, ['id', 'limit', 'cursor'])) return { name: 'listings', fresh: 60, stale: 300 };
  if (p === '/api/pricing' && url.searchParams.get('propertyId') && only(url, ['propertyId', 'start', 'end', 'offer', 'coupon'])) return { name: 'pricing', fresh: 60, stale: 300 };
  // Calendars change with every booking: a short window, and no stale copies.
  if (p === '/api/bookings' && url.searchParams.get('availability') && only(url, ['availability'])) return { name: 'availability', fresh: 15, stale: 0 };
  return null;
}

// Writes to these change what the public endpoints return.
const DATA_WRITES = /^\/api\/(properties|pricing|photos|host-setup|company|team|payment-settings|reviews|bookings|channels|availability|payments|guest-id|claims|host-requests)(\/|$)/;
export function changesPublicData(request: Request, url: URL, status: number) {
  return request.method !== 'GET' && request.method !== 'HEAD' && status < 400 && DATA_WRITES.test(url.pathname);
}

// The version lives in KV (seen everywhere within about a minute) and in this data centre's own
// cache (seen here at once), so a guest who books, or a host who edits, sees the change right away.
const VKEY = 'https://api-cache.gomzo.internal/__data-version';
const localCache = () => (globalThis as unknown as { caches?: { default: Cache } }).caches?.default;
let memo: { v: string; at: number } | null = null;
let lastBump = 0;
/** Marks public data as changed so cached copies stop being used. */
export async function bumpDataVersion(kv: KVNamespace | undefined) {
  if (Date.now() - lastBump < 1000) return;
  lastBump = Date.now();
  const v = Date.now().toString(36);
  memo = { v, at: Date.now() };
  await Promise.all([
    localCache()?.put(VKEY, new Response(v, { headers: { 'Cache-Control': 'public, max-age=30' } })).catch(() => {}),
    kv?.put('v', v).catch(() => {}),
  ]);
}

export async function dataVersion(kv: KVNamespace | undefined) {
  if (memo && Date.now() - memo.at < 2000) return memo.v;
  const local = await localCache()?.match(VKEY).then((r) => r?.text()).catch(() => undefined);
  let v = local;
  if (!v) {
    v = (kv ? await kv.get('v', { cacheTtl: 60 }).catch(() => null) : null) || '0';
    await localCache()?.put(VKEY, new Response(v, { headers: { 'Cache-Control': 'public, max-age=30' } })).catch(() => {});
  }
  memo = { v, at: Date.now() };
  return v;
}

async function etagOf(text: string) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return '"' + [...new Uint8Array(d).slice(0, 12)].map((b) => b.toString(16).padStart(2, '0')).join('') + '"';
}
const matches = (request: Request, etag: string) => (request.headers.get('if-none-match') || '').split(',').map((s) => s.trim().replace(/^W\//, '')).includes(etag);

function publicHeaders(base: Headers, rule: Rule, etag: string, state: string, t0: number) {
  const h = new Headers(base);
  if (state !== 'MISS') h.set('Server-Timing', `db;desc="0 queries";dur=0, app;dur=${Date.now() - t0}`);
  h.set('Cache-Control', `public, max-age=0, s-maxage=${rule.fresh}${rule.stale ? `, stale-while-revalidate=${rule.stale}` : ''}`);
  h.delete('Pragma');
  h.delete('Set-Cookie');
  h.set('ETag', etag);
  h.set('X-Cache', state);
  h.set('Vary', 'Accept-Encoding');
  return h;
}
function reply(request: Request, body: string, headers: Headers, etag: string) {
  if (matches(request, etag)) {
    const h = new Headers(headers);
    h.delete('Content-Type');
    return new Response(null, { status: 304, headers: h });
  }
  return new Response(body, { status: 200, headers });
}

// One build per key at a time inside this isolate, so a burst of visitors makes one database read.
type Made = { status: number; body: string; headers: Headers };
const inflight = new Map<string, Promise<Made>>();

/** Serves a public endpoint from the edge cache, building it with `build` when needed. */
export async function cachedPublicApi(request: Request, url: URL, rule: Rule, kv: KVNamespace | undefined, ctx: ExecutionContext, build: () => Promise<Response>): Promise<Response> {
  const t0 = Date.now();
  const cache = (globalThis as unknown as { caches?: { default: Cache } }).caches?.default;
  const v = await dataVersion(kv);
  const params = [...url.searchParams.entries()].sort(([a], [b]) => a.localeCompare(b));
  const keyUrl = `https://api-cache.gomzo.internal${url.pathname}?${new URLSearchParams(params)}&__v=${v}&__b=${typeof __GOMZO_BUILD__ === 'string' ? __GOMZO_BUILD__ : 'dev'}`;
  const key = new Request(keyUrl);
  const fill = () => {
    let job = inflight.get(keyUrl);
    if (!job) {
      job = (async () => {
        const res = await build();
        const body = await res.text();
        const headers = new Headers(res.headers);
        if (res.status !== 200) return { status: res.status, body, headers };
        headers.set('X-Stored-At', String(Date.now()));
        headers.set('ETag', await etagOf(body));
        if (cache) {
          const store = new Response(body, { headers: new Headers(headers) });
          store.headers.set('Cache-Control', `public, max-age=${rule.fresh + rule.stale}`);
          ctx.waitUntil(cache.put(key, store).catch(() => {}));
        }
        return { status: 200, body, headers };
      })().finally(() => inflight.delete(keyUrl));
      inflight.set(keyUrl, job);
    }
    return job;
  };

  const hit = cache ? await cache.match(key).catch(() => undefined) : undefined;
  if (hit) {
    const age = (Date.now() - Number(hit.headers.get('X-Stored-At') || 0)) / 1000;
    const etag = hit.headers.get('ETag') || '';
    if (age < rule.fresh + rule.stale) {
      const stale = age >= rule.fresh;
      if (stale) ctx.waitUntil(fill().catch(() => null));
      return reply(request, await hit.text(), publicHeaders(hit.headers, rule, etag, stale ? 'STALE' : 'HIT', t0), etag);
    }
  }
  const made = await fill();
  // An error or a 404 goes back as it is, never cached.
  if (made.status !== 200) return new Response(made.body, { status: made.status, headers: made.headers });
  const etag = made.headers.get('ETag') || '';
  return reply(request, made.body, publicHeaders(made.headers, rule, etag, 'MISS', t0), etag);
}

/** ETag and 304 for any other successful JSON read; the body still is not stored anywhere. */
export async function withEtag(request: Request, response: Response): Promise<Response> {
  if (request.method !== 'GET' || response.status !== 200 || !(response.headers.get('content-type') || '').includes('application/json')) return response;
  const len = Number(response.headers.get('content-length') || 0);
  if (len > 512 * 1024) return response;
  const body = await response.text();
  const etag = await etagOf(body);
  const headers = new Headers(response.headers);
  headers.set('ETag', etag);
  return reply(request, body, headers, etag);
}
