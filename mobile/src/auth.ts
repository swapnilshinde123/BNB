import * as Crypto from 'expo-crypto';
import { request } from '@/net';
import * as SecureStore from 'expo-secure-store';
import * as WebBrowser from 'expo-web-browser';
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import { SITE } from '@/api';

// Sign-in: Google runs in the phone's browser (Google blocks sign-in inside apps' web views), then the website
// hands the app a one-time code that only this app's secret can redeem for its own Gomzo session.
export type User = { name: string; email: string; picture: string | null };
type State = { ready: boolean; token: string | null; user: User | null };

const KEY = 'gomzo.session';
let state: State = { ready: false, token: null, user: null };
const subs = new Set<() => void>();
const set = (s: State) => {
  state = s;
  subs.forEach((f) => f());
};

const store = {
  get: () => (Platform.OS === 'web' ? Promise.resolve(globalThis.localStorage?.getItem(KEY) ?? null) : SecureStore.getItemAsync(KEY)),
  put: (v: string) => (Platform.OS === 'web' ? Promise.resolve(globalThis.localStorage?.setItem(KEY, v)) : SecureStore.setItemAsync(KEY, v)),
  drop: () => (Platform.OS === 'web' ? Promise.resolve(globalThis.localStorage?.removeItem(KEY)) : SecureStore.deleteItemAsync(KEY)),
};

store
  .get()
  .then((raw) => {
    const saved = raw ? (JSON.parse(raw) as { token: string; user: User }) : null;
    set({ ready: true, token: saved?.token ?? null, user: saved?.user ?? null });
  })
  .catch(() => set({ ready: true, token: null, user: null }));

export function useAuth() {
  return useSyncExternalStore(
    (cb) => {
      subs.add(cb);
      return () => subs.delete(cb);
    },
    () => state,
    () => state,
  );
}
export const token = () => state.token;

const b64url = (s: string) => s.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function bytes64(b: Uint8Array) {
  let s = '';
  b.forEach((x) => (s += String.fromCharCode(x)));
  return b64url(btoa(s));
}

/** Opens Google sign-in. Resolves with the user, or null if the guest closed it. */
export async function signIn(): Promise<User | null> {
  const verifier = bytes64(Crypto.getRandomBytes(32));
  const challenge = b64url(await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, verifier, { encoding: Crypto.CryptoEncoding.BASE64 }));
  const res = await WebBrowser.openAuthSessionAsync(`${SITE}/api/auth/app/start?challenge=${challenge}`, 'gomzo://auth');
  if (res.type !== 'success') return null;
  const code = new URL(res.url).searchParams.get('code');
  if (!code) throw new Error('Sign-in did not finish. Please try again.');
  const r = await fetch(`${SITE}/api/auth/app/claim`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code, verifier }) });
  const data = (await r.json().catch(() => ({}))) as { token?: string; user?: User; error?: string };
  if (!r.ok || !data.token || !data.user) throw new Error(data.error || 'Sign-in did not finish. Please try again.');
  await store.put(JSON.stringify({ token: data.token, user: data.user }));
  set({ ready: true, token: data.token, user: data.user });
  return data.user;
}

export async function signOut() {
  const t = state.token;
  set({ ready: true, token: null, user: null });
  await store.drop().catch(() => {});
  if (t) fetch(`${SITE}/api/auth/app/logout`, { method: 'POST', headers: { Authorization: 'Bearer ' + t } }).catch(() => {});
}

/** Signed-in request to gomzo.co. A dead token signs the guest out. */
export async function authed(path: string, init: RequestInit = {}) {
  const t = state.token;
  const r = await request(SITE + path, { ...init, headers: { Accept: 'application/json', ...(init.headers || {}), ...(t ? { Authorization: 'Bearer ' + t } : {}) } });
  if (r.status === 401 && t) await signOut();
  return r;
}
