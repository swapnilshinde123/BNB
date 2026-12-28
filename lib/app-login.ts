import {database} from '@/lib/server';

// Sign-in for the Gomzo phone app. The app opens /api/auth/app/start in the phone's browser with a
// challenge (SHA-256 of a secret only the app knows). After Google sign-in the browser hands a one-time
// code back to the app, and the app swaps code + secret for its own session token. A code works once,
// for two minutes, and only with the matching secret, so a copied code is useless.
export const CODE_MS=2*60_000;
let ready=false;
export async function ensureAppLogin(){if(ready)return;await database().prepare('CREATE TABLE IF NOT EXISTS app_login_codes(code_hash TEXT PRIMARY KEY,token TEXT NOT NULL,challenge TEXT NOT NULL,expires_at INTEGER NOT NULL)').run();ready=true}
export async function sha256Hex(v:string){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v))),b=>b.toString(16).padStart(2,'0')).join('')}
export async function sha256Url(v:string){let s='';for(const b of new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v))))s+=String.fromCharCode(b);return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}
export function randomCode(){const b=crypto.getRandomValues(new Uint8Array(24));let s='';for(const x of b)s+=String.fromCharCode(x);return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}
export const validChallenge=(v:unknown):v is string=>typeof v==='string'&&/^[A-Za-z0-9_-]{43}$/.test(v);
export const APP_RETURN='gomzo://auth';
