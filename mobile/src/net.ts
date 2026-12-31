import * as Crypto from 'expo-crypto';

// Network helpers shared by every screen: a timeout on each request, one quiet retry for reads
// when the connection drops, and one request at a time for the same address.
const TIMEOUT = 15_000;

/** fetch with a timeout; reads (GET) are retried once after a network error or a 502–504. */
export async function request(url: string, init: RequestInit = {}, timeout = TIMEOUT): Promise<Response> {
  const read = !init.method || init.method === 'GET';
  const attempt = async () => {
    const c = new AbortController();
    const outer = init.signal;
    if (outer) outer.addEventListener('abort', () => c.abort(), { once: true });
    const timer = setTimeout(() => c.abort(), timeout);
    try {
      return await fetch(url, { ...init, signal: c.signal });
    } finally {
      clearTimeout(timer);
    }
  };
  try {
    const r = await attempt();
    if (read && r.status >= 502 && r.status <= 504) {
      await new Promise((res) => setTimeout(res, 600));
      return await attempt();
    }
    return r;
  } catch (e) {
    if (!read || init.signal?.aborted) throw e;
    await new Promise((res) => setTimeout(res, 600));
    return attempt();
  }
}

const inflight = new Map<string, Promise<unknown>>();
/** Runs `job` once for a key while it is still going; later callers share the same answer. */
export function once<T>(key: string, job: () => Promise<T>): Promise<T> {
  const running = inflight.get(key) as Promise<T> | undefined;
  if (running) return running;
  const p = job().finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

/** A small timed memory cache with request sharing, for prices and calendars. */
export function memo<T>(ttl: number) {
  const store = new Map<string, { at: number; value: T }>();
  return (key: string, job: () => Promise<T>): Promise<T> => {
    const hit = store.get(key);
    if (hit && Date.now() - hit.at < ttl) return Promise.resolve(hit.value);
    return once(key, async () => {
      const value = await job();
      store.set(key, { at: Date.now(), value });
      return value;
    });
  };
}

/** A fresh key for one booking attempt; the server uses it to ignore a repeated send. */
export const requestKey = () => Crypto.randomUUID().replace(/-/g, '');
