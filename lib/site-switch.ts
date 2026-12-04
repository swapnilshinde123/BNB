// Moving one signed-in person between the guest site and the host/admin site without a second Google sign-in.
// Each site keeps its own login cookie, so the switch hands over a one-time code: made on the site the person is on,
// good for 60 seconds, once, and only on the paired Gomzo site it was made for.
const PAIRS:Array<[guest:string,admin:string]>=[
 ['www.gomzo.co','admin.gomzo.co'],
 ['gomzo.co','admin.gomzo.co'],
 ['aangan-stays.aangan-pune.workers.dev','aangan-stays-admin.aangan-pune.workers.dev'],
];
export type SiteKind='guest'|'admin';
/** Which kind of site a host name is, or null when it is not a Gomzo site (local preview). */
export function siteKind(host:string):SiteKind|null{host=host.toLowerCase();if(PAIRS.some(([,a])=>a===host))return 'admin';if(PAIRS.some(([g])=>g===host))return 'guest';return null}
/** The paired site of the other kind. */
export function siblingHost(host:string):string|null{host=host.toLowerCase();const p=PAIRS.find(([g,a])=>g===host||a===host);if(!p)return null;return p[0]===host?p[1]:p[0]==='gomzo.co'?'www.gomzo.co':p[0]}
/** A same-site path to land on; anything else falls back to the home page. */
export function safePath(value:string|null){if(!value||!value.startsWith('/')||value.startsWith('//')||value.startsWith('/api/'))return '/';try{const u=new URL(value,'https://gomzo.local');return u.origin==='https://gomzo.local'?u.pathname+u.search+u.hash:'/'}catch{return '/'}}
export const SWITCH_TTL_MS=60_000;
