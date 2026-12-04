import {database,identity,json} from '@/lib/server';
import {hostAccess,sameOrigin,tokenHash} from '@/lib/tenancy';
import {cookieName,createSession,sessionCookie} from '@/app/google-auth';
import {SWITCH_TTL_MS,safePath,siblingHost,siteKind} from '@/lib/site-switch';

let ready=false;
async function ensure(){if(ready)return;await database().prepare('CREATE TABLE IF NOT EXISTS auth_switch_codes(code_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL,email TEXT NOT NULL,name TEXT NOT NULL,picture TEXT,host TEXT NOT NULL,path TEXT NOT NULL,expires_at INTEGER NOT NULL,used_at INTEGER)').run();ready=true}
function code(){const b=crypto.getRandomValues(new Uint8Array(32));let s='';for(const x of b)s+=String.fromCharCode(x);return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}

// Signed in on one Gomzo site: make a one-time link that signs the same person in on the paired site.
// Going to the admin site needs host or admin rights for this email.
export async function POST(req:Request){
 if(!sameOrigin(req))return json({error:'Open Gomzo to switch.'},403);
 const u=await identity();if(!u)return json({error:'Please sign in first.'},401);
 const host=new URL(req.url).host,from=siteKind(host),to=siblingHost(host);
 if(!from||!to)return json({error:'Switching is only available on gomzo.co.'},404);
 if(from==='guest'&&(await hostAccess()).role==='guest')return json({error:'This account has no host or admin access.'},403);
 let b:any={};try{b=await req.json()}catch{}
 const path=safePath(typeof b?.path==='string'?b.path:null),c=code(),now=Date.now();
 await ensure();
 const db=database();
 await db.prepare('DELETE FROM auth_switch_codes WHERE expires_at<?').bind(now-3600_000).run();
 await db.prepare('INSERT INTO auth_switch_codes(code_hash,user_id,email,name,picture,host,path,expires_at,used_at) VALUES(?,?,?,?,?,?,?,?,NULL)')
  .bind(await tokenHash(c),u.userId,u.email,u.displayName||u.email,(u as any).picture||null,to,path,now+SWITCH_TTL_MS).run();
 return json({url:`https://${to}/api/auth/switch?code=${encodeURIComponent(c)}`});
}

// On the paired site: use the code once, start this site's own session, and go to the chosen page.
export async function GET(req:Request){
 const url=new URL(req.url),c=url.searchParams.get('code')||'',secure=url.protocol==='https:';
 const fail=(path='/')=>new Response(null,{status:303,headers:{Location:new URL('/login?return_to='+encodeURIComponent(path),url.origin).toString(),'Cache-Control':'no-store','Referrer-Policy':'no-referrer'}});
 if(!/^[A-Za-z0-9_-]{40,60}$/.test(c))return fail();
 await ensure();
 const db=database(),hash=await tokenHash(c),now=Date.now();
 const row=await db.prepare('SELECT user_id,email,name,picture,host,path,expires_at FROM auth_switch_codes WHERE code_hash=? AND used_at IS NULL').bind(hash).first<{user_id:string;email:string;name:string;picture:string|null;host:string;path:string;expires_at:number}>();
 if(!row||row.expires_at<now||row.host!==url.host)return fail(row?.path||'/');
 const claimed=await db.prepare('UPDATE auth_switch_codes SET used_at=? WHERE code_hash=? AND used_at IS NULL').bind(now,hash).run();
 if(!claimed.meta.changes)return fail(row.path);
 const token=await createSession(db as any,{userId:row.user_id,displayName:row.name,email:row.email,fullName:row.name,picture:row.picture});
 const headers=new Headers({Location:new URL(safePath(row.path),url.origin).toString(),'Cache-Control':'no-store','Referrer-Policy':'no-referrer'});
 headers.append('Set-Cookie',sessionCookie(token,secure));
 // An older Google sign-in on this site would be read before the new session: clear it so the switched account is used.
 headers.append('Set-Cookie',`${cookieName()}=; Path=/; SameSite=Lax; Max-Age=0${secure?'; Secure':''}; HttpOnly`);
 return new Response(null,{status:303,headers});
}
