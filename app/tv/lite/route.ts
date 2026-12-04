import {database} from '@/lib/server';
import {liteCss} from '@/lib/tv-lite';
import {deviceFromToken,ensureTv,pairingCode,randomToken,sha256} from '@/lib/tv';

// Gomzo TV "lite": the welcome screen as plain HTML with no JavaScript, for basic AOSP TVs and old WebViews
// (Android 5–7 builds that can't run the full page). Pairing and refresh use cookies and <meta refresh>.
const esc=(v:unknown)=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const cookie=(req:Request,name:string)=>(req.headers.get('cookie')||'').split(/;\s*/).find(c=>c.startsWith(name+'='))?.slice(name.length+1)||'';
const set=(name:string,value:string,age:number)=>`${name}=${value}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Lax`;
function page(body:string,refresh:number,bg='#0b1730'){return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><meta http-equiv="refresh" content="${refresh}"><title>Welcome | Gomzo TV</title><style>${liteCss(bg)}</style></head><body>${body}</body></html>`}
const html=(body:string,headers:Record<string,string|string[]>={})=>{const h=new Headers({'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});for(const [k,v] of Object.entries(headers))for(const x of ([] as string[]).concat(v))h.append(k,x);return new Response(body,{headers:h})};

export async function GET(req:Request){
 await ensureTv();const db=database(),ua=req.headers;
 const device=await deviceFromToken(cookie(req,'gomzo_tv'),req);
 if(device)return new Response(null,{status:302,headers:{Location:'/tvscreen'}});
 // Not paired yet: show a code, and check every 5 seconds whether the host has entered it.
 const poll=cookie(req,'gomzo_tv_poll');
 if(/^[a-f0-9]{64}$/.test(poll)){
  const p=await db.prepare('SELECT id,code,expires_at,claimed_at,device_token FROM tv_pairings WHERE poll_hash=?').bind(await sha256(poll)).first<{id:string;code:string;expires_at:number;claimed_at:number|null;device_token:string|null}>();
  if(p?.claimed_at&&p.device_token){await db.prepare('DELETE FROM tv_pairings WHERE id=?').bind(p.id).run();return new Response(null,{status:302,headers:[['Location','/tvscreen'],['Set-Cookie',set('gomzo_tv',p.device_token,315360000)],['Set-Cookie',set('gomzo_tv_poll','',0)]]})}
  if(p&&p.expires_at>Date.now())return html(pairing(p.code),{});
 }
 const token=randomToken(),now=Date.now();let code='';
 for(let i=0;i<5&&!code;i++){const c=pairingCode();try{await db.prepare('INSERT INTO tv_pairings(id,code,poll_hash,expires_at,created_at) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),c,await sha256(token),now+15*60000,now).run();code=c}catch{}}
 void ua;
 return html(pairing(code||'------'),{'Set-Cookie':set('gomzo_tv_poll',token,900)});
}
function pairing(code:string){return page(`<div class="center"><div><div style="font-size:1.4vw;letter-spacing:.4vw;color:#f3c06b;font-weight:bold">GOMZO TV</div><h1 style="font-size:4vw;margin-top:2vh">Connect this TV</h1><p style="color:#a9b7d3">Open <b style="color:#fff">admin.gomzo.co</b> → <b style="color:#fff">TV screen</b> → <b style="color:#fff">Connect a TV</b> and enter:</p><div class="code">${code.split('').map(c=>`<span>${esc(c)}</span>`).join('')}</div><p style="color:#a9b7d3;font-size:1.3vw">Waiting for the host… this page checks every few seconds.</p></div></div>`,5,'#17241d')}
