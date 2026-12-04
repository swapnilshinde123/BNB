import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {QRCodeSVG} from 'qrcode.react';
import {database} from '@/lib/server';
import {buildScreen,deviceFromToken,ensureTv,pairingCode,randomToken,sha256,COLOR_SETS} from '@/lib/tv';

// Gomzo TV "lite": the welcome screen as plain HTML with no JavaScript, for basic AOSP TVs and old WebViews
// (Android 5–7 builds that can't run the full page). Pairing and refresh use cookies and <meta refresh>.
const esc=(v:unknown)=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const cookie=(req:Request,name:string)=>(req.headers.get('cookie')||'').split(/;\s*/).find(c=>c.startsWith(name+'='))?.slice(name.length+1)||'';
const set=(name:string,value:string,age:number)=>`${name}=${value}; Path=/tv; Max-Age=${age}; HttpOnly; Secure; SameSite=Lax`;
const fmt=(iso:string)=>new Date(iso+'T00:00:00Z').toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'});
const t12=(hhmm:string)=>{const [h,m]=hhmm.split(':').map(Number);return `${((h+11)%12)+1}:${String(m).padStart(2,'0')} ${h<12?'AM':'PM'}`};
const nights=(a:string,b:string)=>Math.round((Date.parse(b)-Date.parse(a))/86400000);
function page(body:string,refresh:number,bg='#0b1730'){return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><meta http-equiv="refresh" content="${refresh}"><title>Welcome | Gomzo TV</title><style>
html,body{margin:0;height:100%;background:${bg};color:#f4f6fb;font-family:Roboto,'Helvetica Neue',Arial,sans-serif;overflow:hidden}
.wrap{display:-webkit-box;display:-webkit-flex;display:flex;height:100%}
.ph{width:26vw;background-size:cover;background-position:center;position:relative}.ph:after{content:'';position:absolute;top:0;right:0;bottom:0;width:60%;background:-webkit-linear-gradient(left,rgba(0,0,0,0),${bg});background:linear-gradient(90deg,rgba(0,0,0,0),${bg})}
.main{-webkit-box-flex:1;-webkit-flex:1;flex:1;padding:4.2vw 3.4vw 3vw 3vw;display:-webkit-box;display:-webkit-flex;display:flex}
.col{-webkit-box-flex:1;-webkit-flex:1;flex:1;padding-right:3vw}.side{width:23vw}
.name{font-size:2.8vw;font-weight:bold}.cap{font-size:1.15vw;letter-spacing:.25vw;text-transform:uppercase;color:#a9b7d3;margin-top:.7vw}.acc{color:var(--a)}
h1{font-size:5vw;line-height:1.05;margin:2.6vw 0 0;font-weight:bold}p{font-size:1.65vw;line-height:1.45;margin:1.5vw 0 0;color:#dfe6f3}
.box{margin-top:2.2vw;border:2px solid rgba(255,255,255,.16);background:rgba(255,255,255,.05);border-radius:1.6vw;padding:1.5vw 1.8vw;display:-webkit-box;display:-webkit-flex;display:flex}
.box div{-webkit-box-flex:1;-webkit-flex:1;flex:1}.big{font-size:1.9vw;font-weight:bold;margin-top:.4vw}
.wifi{border:2px solid rgba(255,255,255,.16);background:rgba(255,255,255,.06);border-radius:2vw;padding:2vw 1.6vw;text-align:center}
.qr{background:#fff;border-radius:1vw;width:13vw;height:13vw;margin:1.4vw auto 0;padding:.8vw;box-sizing:border-box}.qr svg{width:100%;height:100%}
.chips{margin-top:2vw}.chip{display:inline-block;font-size:1.05vw;padding:.45vw .9vw;border-radius:2vw;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.07);margin:0 .5vw .5vw 0}
.need{margin-top:2vw;border-left:2px solid rgba(255,255,255,.2);padding-left:1.4vw;font-size:1.2vw;color:#a9b7d3}.need b{display:block;color:#f4f6fb;font-size:1.5vw}
.code{margin:4vh 0}.code span{display:inline-block;width:7vw;height:9vw;line-height:9vw;font-size:6vw;font-weight:bold;margin:0 .5vw;border-radius:1.2vw;background:rgba(255,255,255,.07);border:2px solid rgba(243,192,107,.45);font-family:monospace}
.center{height:100%;display:-webkit-box;display:-webkit-flex;display:flex;-webkit-box-align:center;-webkit-align-items:center;align-items:center;-webkit-box-pack:center;-webkit-justify-content:center;justify-content:center;text-align:center}
</style></head><body>${body}</body></html>`}
const html=(body:string,headers:Record<string,string|string[]>={})=>{const h=new Headers({'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});for(const [k,v] of Object.entries(headers))for(const x of ([] as string[]).concat(v))h.append(k,x);return new Response(body,{headers:h})};

export async function GET(req:Request){
 await ensureTv();const db=database(),ua=req.headers;
 const device=await deviceFromToken(cookie(req,'gomzo_tv'),req);
 if(device){const s=await buildScreen(device.property_id);if(s)return html(screen(s,new URL('/',req.url).origin));}
 // Not paired yet: show a code, and check every 5 seconds whether the host has entered it.
 const poll=cookie(req,'gomzo_tv_poll');
 if(/^[a-f0-9]{64}$/.test(poll)){
  const p=await db.prepare('SELECT id,code,expires_at,claimed_at,device_token FROM tv_pairings WHERE poll_hash=?').bind(await sha256(poll)).first<{id:string;code:string;expires_at:number;claimed_at:number|null;device_token:string|null}>();
  if(p?.claimed_at&&p.device_token){await db.prepare('DELETE FROM tv_pairings WHERE id=?').bind(p.id).run();return new Response(null,{status:302,headers:[['Location','/tv/lite'],['Set-Cookie',set('gomzo_tv',p.device_token,315360000)],['Set-Cookie',set('gomzo_tv_poll','',0)]]})}
  if(p&&p.expires_at>Date.now())return html(pairing(p.code),{});
 }
 const token=randomToken(),now=Date.now();let code='';
 for(let i=0;i<5&&!code;i++){const c=pairingCode();try{await db.prepare('INSERT INTO tv_pairings(id,code,poll_hash,expires_at,created_at) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),c,await sha256(token),now+15*60000,now).run();code=c}catch{}}
 void ua;
 return html(pairing(code||'------'),{'Set-Cookie':set('gomzo_tv_poll',token,900)});
}
function pairing(code:string){return page(`<div class="center"><div><div style="font-size:1.4vw;letter-spacing:.4vw;color:#f3c06b;font-weight:bold">GOMZO TV</div><h1 style="font-size:4vw;margin-top:2vh">Connect this TV</h1><p style="color:#a9b7d3">Open <b style="color:#fff">admin.gomzo.co</b> → <b style="color:#fff">TV screen</b> → <b style="color:#fff">Connect a TV</b> and enter:</p><div class="code">${code.split('').map(c=>`<span>${esc(c)}</span>`).join('')}</div><p style="color:#a9b7d3;font-size:1.3vw">Waiting for the host… this page checks every few seconds.</p></div></div>`,5,'#17241d')}
function screen(s:NonNullable<Awaited<ReturnType<typeof buildScreen>>>,origin:string){
 const p=s.property,c=COLOR_SETS.find(x=>x.id===p.colorSet)||COLOR_SETS[0],st=s.stay,guest=st?.guestName?.split(' ')[0];
 const photo=p.photoUrls[0]?(p.photoUrls[0].startsWith('/')?origin+p.photoUrls[0]:p.photoUrls[0]):'';
 const qr=s.wifi?renderToStaticMarkup(createElement(QRCodeSVG,{value:s.wifi.qr,size:240,level:'M'})):'';
 const rules=[...p.houseRules.slice(0,3),...(p.maxGuests?[`Max ${p.maxGuests} guests`]:[]),...(p.quietHours?[`Quiet ${p.quietHours}`]:[])];
 const body=`<div class="wrap" style="--a:${c.accent}">${photo?`<div class="ph" style="background-image:url('${esc(photo)}')"></div>`:''}<div class="main"><div class="col">
 <div class="name">${esc(p.name)}</div>${[p.type,p.tag].filter(Boolean).length?`<div class="cap">${esc([p.type,p.tag].filter(Boolean).join(' · '))}</div>`:''}<div class="cap" style="color:${c.accent}">${esc(p.address)}</div>
 <h1>${st?`Welcome${guest?', ':''}<span style="color:${c.accent}">${esc(guest?guest+'!':'!')}</span>`:`Welcome to <span style="color:${c.accent}">${esc(p.name)}</span>`}</h1>
 <p>${st?.isCheckoutDay?`We hope you loved your stay. Check-out is at ${t12(p.checkOutTime)} today.`:esc(p.tagline||'Make yourself at home.')}</p>
 ${st?`<div class="box"><div><div class="cap">Your stay</div><div class="big">${fmt(st.checkIn)} → ${fmt(st.checkOut)}</div><div class="cap">${nights(st.checkIn,st.checkOut)} night${nights(st.checkIn,st.checkOut)===1?'':'s'}</div></div><div><div class="cap">Checkout</div><div class="big">${fmt(st.checkOut)}, ${t12(p.checkOutTime)}</div></div></div>`:''}
 ${st?.isCheckoutDay&&p.checkoutSteps.length?`<div class="chips">${p.checkoutSteps.slice(0,5).map((x,i)=>`<span class="chip">${i+1}. ${esc(x)}</span>`).join('')}</div>`:`<div class="chips">${p.amenities.slice(0,5).map(a=>`<span class="chip">${esc(a)}</span>`).join('')}</div><div>${rules.map(r=>`<span class="chip">${esc(r)}</span>`).join('')}</div>`}
 </div><div class="side">${s.wifi?`<div class="wifi"><div style="font-size:1.8vw;font-weight:bold">Connect to Wi-Fi</div><div class="cap">Scan the QR code with your phone</div><div class="qr">${qr}</div><div class="cap" style="margin-top:1.6vw">Network</div><div class="big">${esc(s.wifi.ssid)}</div>${s.wifi.password?`<div class="cap" style="margin-top:1vw">Password</div><div class="big">${esc(s.wifi.password)}</div>`:''}</div>`:''}
 <div class="need"><b>Need anything?</b>${p.hostWhatsapp?`WhatsApp ${esc(p.hostName||'your host')} on ${esc(p.hostWhatsapp.replace(/^91(?=\d{10}$)/,'+91 '))}`:`Message ${esc(p.hostName||'your host')} on Gomzo`}</div></div></div></div>`;
 return page(body,60,c.bg);
}
