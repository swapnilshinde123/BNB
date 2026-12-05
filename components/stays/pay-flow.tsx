'use client';
import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {Dialog} from 'radix-ui';
import {QRCodeSVG,QRCodeCanvas} from 'qrcode.react';
import {ArrowLeft,ArrowRight,Download,ScanLine,CalendarDays,Check,ChevronRight,Clock3,Copy,LockKeyhole,MessageCircle,QrCode,RotateCcw,ShieldCheck,Smartphone,TimerOff,Users,X} from 'lucide-react';
import {money,photo} from '@/lib/properties';
import {countLabel} from '@/lib/count-label';
import {deadlineLabel} from '@/lib/cancellation';
import './pay-flow.css';

export type Gateway={sessionId:string;orderId:string;mode:'sandbox'|'production'};
export type PayFlowData={propertyId?:string;gateway?:Gateway;holdSeconds?:number;direct?:boolean;qr?:boolean;bookingId:string;amount:number;upiId:string;payee:string;expiresAt:number;skew:number;hostWhatsapp:string;home:{name:string;area:string;image:string};checkIn:string;checkOut:string;guests:number;guestName:string;app?:AppKey|null;step?:Step};
type Step='choose'|'waiting'|'checking'|'failed'|'review'|'expired';
type AppKey='phonepe'|'gpay'|'paytm'|'other';
type Platform='android'|'ios'|'desktop';
const STORE='gomzo-pay-flow';
const HOLD_SECONDS=180;

// Cashfree's checkout script, loaded only when a guest pays online.
declare global{interface Window{Cashfree?:(o:{mode:'sandbox'|'production'})=>{checkout:(o:{paymentSessionId:string;redirectTarget:'_modal'|'_self'})=>Promise<{error?:{message?:string};redirect?:boolean;paymentDetails?:{paymentMessage?:string}}>}}}
let sdk:Promise<NonNullable<Window['Cashfree']>>|null=null;
function loadCashfree(){
 if(window.Cashfree)return Promise.resolve(window.Cashfree);
 sdk??=new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='https://sdk.cashfree.com/js/v3/cashfree.js';s.async=true;s.onload=()=>window.Cashfree?resolve(window.Cashfree):reject(new Error('load'));s.onerror=()=>{sdk=null;s.remove();reject(new Error('load'))};document.head.appendChild(s)});
 return sdk;
}

// App logos live in /public/payments/<key>.png (all 256×256, transparent);
// if one fails to load the app shows a tile in its brand colour.
// home: opens the app itself (no payment filled in). Apps refuse web links that fill in a payment to a personal
// UPI ID, so unless the UPI ID is a merchant one (direct) the guest pastes the ID in the app.
const APPS:Record<AppKey,{name:string;short:string;tint:string;ink:string;scheme:Record<'android'|'ios',string>;home:Record<'android'|'ios',string>}>={
 phonepe:{name:'PhonePe',short:'Pe',tint:'#5f259f',ink:'#fff',scheme:{android:'phonepe://pay?',ios:'phonepe://pay?'},home:{android:'intent://#Intent;package=com.phonepe.app;end',ios:'phonepe://'}},
 gpay:{name:'Google Pay',short:'GPay',tint:'#1a73e8',ink:'#fff',scheme:{android:'tez://upi/pay?',ios:'gpay://upi/pay?'},home:{android:'intent://#Intent;package=com.google.android.apps.nbu.paisa.user;end',ios:'gpay://'}},
 paytm:{name:'Paytm',short:'P',tint:'#00baf2',ink:'#fff',scheme:{android:'paytmmp://pay?',ios:'paytmmp://pay?'},home:{android:'intent://#Intent;package=net.one97.paytm;end',ios:'paytmmp://'}},
 other:{name:'Other UPI app',short:'UPI',tint:'#eef1e8',ink:'#263f33',scheme:{android:'upi://pay?',ios:'upi://pay?'},home:{android:'',ios:''}},
};

export function savedPayFlow():PayFlowData|null{
 try{const d=JSON.parse(sessionStorage.getItem(STORE)||'null') as PayFlowData|null;if(!d?.bookingId)return null;if(d.step==='review'||d.step==='expired'||Date.now()+d.skew>d.expiresAt+60_000){sessionStorage.removeItem(STORE);return null}return d}catch{return null}
}
const remember=(d:PayFlowData|null)=>{try{d?sessionStorage.setItem(STORE,JSON.stringify(d)):sessionStorage.removeItem(STORE)}catch{}};

function detectPlatform():Platform{
 if(typeof navigator==='undefined')return 'desktop';
 const ua=navigator.userAgent;
 if(/iPhone|iPad|iPod/i.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1))return 'ios';
 if(/Android/i.test(ua))return 'android';
 return 'desktop';
}
const day=(v:string)=>new Date(v+'T12:00:00').toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short'});
const clock=(s:number)=>`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;

function AppMark({app,size=44}:{app:AppKey;size?:number}){
 const [logo,setLogo]=useState(app!=='other');const a=APPS[app];
 return <span className={'pf-mark pf-mark-'+app+(logo?' pf-mark-logo':'')} style={{width:size,height:size,background:logo?'transparent':a.tint,color:a.ink}} aria-hidden="true">
  {logo?<img src={`/payments/${app}.png`} alt="" width={size} height={size} onError={()=>setLogo(false)}/>:app==='other'?<Smartphone size={size*.45}/>:<b style={{fontSize:size*(a.short.length>1?.34:.44)}}>{a.short}</b>}
 </span>;
}

function TimerRing({left,total=HOLD_SECONDS,children}:{left:number;total?:number;children?:React.ReactNode}){
 const r=54,c=2*Math.PI*r,frac=Math.max(0,Math.min(1,left/total));
 return <div className={'pf-ring'+(left<=60?' pf-ring-late':'')} role="timer" aria-label={`${clock(left)} left to pay`}>
  <svg viewBox="0 0 128 128" aria-hidden="true"><circle cx="64" cy="64" r={r} className="pf-ring-track"/><circle cx="64" cy="64" r={r} className="pf-ring-bar" strokeDasharray={c} strokeDashoffset={c*(1-frac)}/></svg>
  <div className="pf-ring-inner">{children}<b>{clock(left)}</b><small>left to pay</small></div>
 </div>;
}

export function PayFlow({data,onClose,onBookings,onChange,onRebook}:{data:PayFlowData;onClose:()=>void;onBookings:()=>void;onChange?:()=>void;onRebook?:()=>void}){
 // The booking ended unpaid (timer ran out or the guest cancelled): back to the home's page to book again.
 const rebook=()=>{remember(null);(onRebook||onClose)()};
 const [step,setStep]=useState<Step>(data.step||'choose');
 const [app,setApp]=useState<AppKey|null>(data.app||null);
 const [platform,setPlatform]=useState<Platform>('desktop');
 const [showQr,setShowQr]=useState(false);
 const [now,setNow]=useState(()=>Date.now());
 const [busy,setBusy]=useState<''|'paid'|'cancel'>('');
 const [askLeave,setAskLeave]=useState(false);
 const [copiedWhat,setCopiedWhat]=useState<''|'id'|'amount'>('');
 const [viaQr,setViaQr]=useState(!!data.qr);
 const online=!!data.gateway,holdTotal=data.holdSeconds||HOLD_SECONDS,holdMinutes=Math.round(holdTotal/60);
 const [inCheckout,setInCheckout]=useState(false);
 const qrCanvas=useRef<HTMLCanvasElement>(null);
 // Personal UPI IDs: apps refuse a web link with the amount filled in, but a scanned QR is fine.
 // Save the QR (with the amount in it) to the phone, then scan it from the gallery in any UPI app.
 async function saveQr(){
  const src=qrCanvas.current;if(!src)return;
  const W=900,H=1180,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');if(!g)return;
  g.fillStyle='#ffffff';g.fillRect(0,0,W,H);g.fillStyle='#263f33';g.font='800 46px system-ui,sans-serif';g.textAlign='center';
  g.fillText('Pay '+money(data.amount)+' to '+(data.payee||'Gomzo'),W/2,110);g.font='500 30px system-ui,sans-serif';g.fillStyle='#5f6a5c';g.fillText(data.home.name+' · '+data.bookingId,W/2,160);
  g.drawImage(src,90,210,720,720);g.font='600 30px system-ui,sans-serif';g.fillStyle='#24352c';g.fillText(data.upiId,W/2,1000);
  g.font='500 26px system-ui,sans-serif';g.fillStyle='#7f8879';g.fillText('Scan with any UPI app · amount fills in by itself',W/2,1060);g.fillText('gomzo.co',W/2,1110);
  const blob:Blob|null=await new Promise(r=>c.toBlob(r,'image/png'));if(!blob)return;
  const file=new File([blob],`Gomzo-pay-${data.bookingId}.png`,{type:'image/png'});
  setViaQr(true);setStep('waiting');setApp(null);setBack(false);
  try{if(platform==='ios'&&(navigator as any).canShare?.({files:[file]})){await (navigator as any).share({files:[file],title:'Gomzo payment QR'});return}}catch{}
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=file.name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),4000);
 }
 const openHome=(key:AppKey)=>{setApp(key);const h=APPS[key].home[platform==='ios'?'ios':'android'];if(h)window.location.href=h};
 const [error,setError]=useState('');
 const [copied,setCopied]=useState(false);
 const [back,setBack]=useState(false);
 const [utr,setUtr]=useState('');
 const utrClean=utr.replace(/[\s-]/g,'').toUpperCase(),utrOk=/^[A-Z0-9]{6,35}$/.test(utrClean);
 const expiring=useRef(false);
 useEffect(()=>{const p=detectPlatform();setPlatform(p);if(p!=='desktop'&&!data.direct&&!data.gateway)setStep(s=>s==='choose'?'waiting':s)},[data.direct,data.gateway]);
 const left=Math.max(0,Math.ceil((data.expiresAt-(now+data.skew))/1000));
 const live=step==='choose'||step==='waiting'||step==='checking'||step==='failed';
 const [failReason,setFailReason]=useState('');
 useEffect(()=>{if(!live)return;const t=setInterval(()=>setNow(Date.now()),250);return()=>clearInterval(t)},[live]);
 useEffect(()=>{remember({...data,step,app,qr:viaQr})},[data,step,app,viaQr]);
 // Coming back from the UPI app: nudge the "Yes, I've paid" button.
 useEffect(()=>{const seen=()=>{if(document.visibilityState==='visible'&&step==='waiting'){setNow(Date.now());setBack(true)}};document.addEventListener('visibilitychange',seen);window.addEventListener('pageshow',seen);return()=>{document.removeEventListener('visibilitychange',seen);window.removeEventListener('pageshow',seen)}},[step]);
 const post=useCallback(async(body:Record<string,unknown>)=>{const r=await fetch('/api/bookings/payment',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:data.bookingId,...body})});const d:any=await r.json().catch(()=>({}));return {ok:r.ok,status:r.status,d}},[data.bookingId]);
 useEffect(()=>{if(!live||left>0||expiring.current||busy||inCheckout)return;expiring.current=true;setStep('expired');void post({action:'expire'}).then(r=>{if(r.d?.status==='paid'){setStep('review');remember(null)}}).catch(()=>{}).finally(()=>onChange?.())},[left,live,busy,inCheckout,post,onChange]);
 // Online: ask Gomzo (which asks Cashfree) whether the payment went through.
 const verify=useCallback(async()=>{try{const {ok,d}=await post({action:'verify'});if(!ok)return 'pending';if(d.status==='paid'){setStep('review');remember(null);onChange?.();return 'paid'}if(d.booking==='cancelled'){setStep('expired');onChange?.();return 'cancelled'}if(d.status==='failed'){setFailReason('');setStep('failed')}return d.status as string}catch{return 'pending'}},[post,onChange]);
 // Back on the page after paying (or after a reload while checking): keep checking for a minute.
 useEffect(()=>{if(!online||step!=='checking')return;let n=0,stop=false;const tick=async()=>{if(stop)return;const s=await verify();if(stop||s==='paid'||s==='cancelled')return;if(++n<20)timer=setTimeout(tick,3000)};let timer=setTimeout(tick,600);return()=>{stop=true;clearTimeout(timer)}},[online,step,verify]);
 async function payOnline(){
  if(busy||!data.gateway)return;setBusy('paid');setError('');
  let Cashfree;try{Cashfree=await loadCashfree()}catch{setBusy('');setError('Could not open the payment page. Check your internet and try again.');return}
  setInCheckout(true);
  let res:{error?:{message?:string}}={};
  try{res=await Cashfree({mode:data.gateway.mode}).checkout({paymentSessionId:data.gateway.sessionId,redirectTarget:'_modal'})}catch{res={error:{message:''}}}
  setInCheckout(false);setBusy('');
  const s=await verify();
  if(s==='paid'||s==='cancelled')return;
  if(s==='failed')return;
  if(res.error){const msg=res.error.message||'';if(!msg||/closed|cancel|dropped/i.test(msg)){setStep('choose');setError('Payment wasn’t completed. Tap Pay to try again.')}else{setFailReason(msg);setStep('failed')}return}
  setStep('checking');
 }

 const params=useMemo(()=>new URLSearchParams({pa:data.upiId,pn:data.payee||'Gomzo',am:data.amount.toFixed(2),cu:'INR',tn:`Gomzo ${data.bookingId}`}).toString(),[data]);
 const upi='upi://pay?'+params;
 const apps:AppKey[]=platform==='ios'?['phonepe','gpay','paytm']:['phonepe','gpay','paytm','other'];
 const nights=Math.max(1,Math.round((Date.parse(data.checkOut)-Date.parse(data.checkIn))/86400000));
 const whatsapp=useMemo(()=>{const text=`Hi! 👋 I’m ${data.guestName}. I just booked and paid for my stay on Gomzo.\n\n🏠 *${data.home.name}*\n📍 ${data.home.area}\n📅 ${day(data.checkIn)} – ${day(data.checkOut)} (${countLabel(nights,'night')})\n👥 ${countLabel(data.guests,'guest')}\n💰 ${money(data.amount)} paid ${data.gateway?'online':'by UPI'}\n🧾 Booking ref: ${data.bookingId}\n\nPlease check my payment and ID. Thank you!`;return 'https://wa.me/'+data.hostWhatsapp.replace(/\D/g,'')+'?text='+encodeURIComponent(text)},[data,nights]);

 const copyText=async(text:string,what:'id'|'amount')=>{try{await navigator.clipboard.writeText(text)}catch{const t=document.createElement('textarea');t.value=text;document.body.appendChild(t);t.select();try{document.execCommand('copy')}catch{}t.remove()}setCopiedWhat(what);setTimeout(()=>setCopiedWhat(''),1800)};
 function open(key:AppKey){setApp(key);setError('');setBack(false);setStep('waiting');if(platform==='desktop')return;const os=platform==='ios'?'ios':'android';
  // Personal UPI IDs: the app is not opened from here (apps refuse a filled-in web payment). The guest follows the steps on the timer page.
  if(data.direct){window.location.href=APPS[key].scheme[os]+params;return}}
 async function paid(){if(busy)return;setBusy('paid');setError('');try{if(!utrOk){setError('Enter the UTR / UPI reference number from your payment app.');return}const {ok,status,d}=await post({paid:true,utr:utrClean});if(ok){setStep('review');remember(null);onChange?.();return}if(status===410||(status===409&&/cancel|Time ran out/i.test(d.error||''))){setStep('expired');onChange?.();return}setError(d.error||'Could not reach Gomzo. Check your internet and tap again.')}catch{setError('Could not reach Gomzo. Check your internet and tap again.')}finally{setBusy('')}}
 async function cancel(){if(busy)return;setBusy('cancel');try{await post({action:'cancel'})}catch{}onChange?.();setBusy('');rebook()}
 // While the timer runs, leaving the payment page cancels the booking, so ask first.
 function close(){if(live){setAskLeave(true);return}remember(null);onClose()}
 async function copy(){try{await navigator.clipboard.writeText(data.upiId);setCopied(true);setTimeout(()=>setCopied(false),1600)}catch{}}

 const desktop=platform==='desktop';
 const summary=<aside className="pf-summary">
  <div className="pf-home"><img src={photo(data.home.image,400)} alt=""/><div><b>{data.home.name}</b><small>{data.home.area}</small></div></div>
  <dl>
   <div><dt><CalendarDays size={15}/>Dates</dt><dd>{day(data.checkIn)} → {day(data.checkOut)}<small>{countLabel(nights,'night')} · check-in 12 PM</small></dd></div>
   <div><dt><Users size={15}/>Guests</dt><dd>{countLabel(data.guests,'guest')}</dd></div>
   <div className="pf-total"><dt>Total to pay</dt><dd>{money(data.amount)}</dd></div>
  </dl>
  <p className="pf-ref">Booking ref · {data.bookingId}</p>
 </aside>;

 const header=<div className="pf-head">
  {step==='waiting'&&!desktop&&data.direct?<button type="button" className="pf-icon-btn" onClick={()=>{setStep('choose');setBack(false)}} aria-label="Choose another app"><ArrowLeft size={18}/></button>:<img className="pf-logo" src="/brand/gomzo-wordmark.png" alt="Gomzo" width={86} height={20}/>}
  <div><span className="eyebrow"><LockKeyhole size={10}/>{online?'SECURE PAYMENT':'UPI PAYMENT'}</span><b>{money(data.amount)}</b></div>
  {live&&<span className={'pf-pill'+(left<=60?' pf-pill-late':'')}><Clock3 size={13}/><span className="pf-pill-label">Dates held · </span>{clock(left)}</span>}
  <Dialog.Close className="pf-icon-btn pf-close" aria-label="Close payment" onClick={close}><X size={18}/></Dialog.Close>
 </div>;

 const qr=<div className="pf-qr-card">
  <div className="pf-qr"><QRCodeSVG value={upi} size={desktop?168:176} level="M" marginSize={1} title={`Pay ${money(data.amount)} to ${data.payee}`}/><i className="pf-scan" aria-hidden="true"/><span className="pf-corner tl"/><span className="pf-corner tr"/><span className="pf-corner bl"/><span className="pf-corner br"/></div>
  <div className="pf-qr-info"><p>Scan with any UPI app. The amount <b>{money(data.amount)}</b> fills in by itself.</p>
  <div className="pf-qr-apps">{(['phonepe','gpay','paytm'] as AppKey[]).map(k=><AppMark key={k} app={k} size={30}/>)}<span>+ any UPI app</span></div>
  <button type="button" className="pf-upi-id" onClick={copy}><span>Pay to {data.payee}<b>{data.upiId}</b></span><em>{copied?<><Check size={15}/>Copied</>:<><Copy size={15}/>Copy</>}</em></button></div>
 </div>;

 const utrBox=<div className={'pf-utr'+(utrOk?' ok':'')}>
  <label htmlFor={'pf-utr-'+data.bookingId}>UTR / UPI reference number</label>
  <div className="pf-utr-field"><input id={'pf-utr-'+data.bookingId} value={utr} onChange={e=>{setUtr(e.target.value.toUpperCase());setError('')}} onKeyDown={e=>{if(e.key==='Enter'&&utrOk)void paid()}} inputMode="text" autoCapitalize="characters" autoComplete="off" autoCorrect="off" spellCheck={false} maxLength={40} placeholder="e.g. 412345678901"/>{utrOk&&<span className="pf-utr-tick" aria-hidden="true"><Check size={16}/></span>}</div>
  <small>{utrOk?'Looks good. Tap the button below.':'Copy the 12-digit UTR / transaction ID from the payment-successful screen in your UPI app.'}</small>
 </div>;
 const paidButton=<button type="button" className={'primary pf-paid'+(back&&utrOk?' pf-nudge':'')+(utrOk?'':' pf-locked')} disabled={!!busy||!utrOk} onClick={paid}>{busy==='paid'?<><span className="pf-spin" aria-hidden="true"/>Checking…</>:<><Check size={18}/>Yes, I’ve paid</>}</button>;

 let body:React.ReactNode;
 if(online&&step==='choose')body=<div className="pf-step pf-online" key="online">
  <h2>Pay securely</h2>
  <p className="pf-lead">Pay <b>{money(data.amount)}</b> by UPI, card or net banking. PhonePe, Google Pay and Paytm open with the amount already filled in.</p>
  <div className="pf-online-ways"><span className="pf-online-apps">{(['phonepe','gpay','paytm'] as AppKey[]).map(k=><AppMark key={k} app={k} size={30}/>)}</span><span>UPI · Cards · Net banking</span></div>
  {error&&<p className="error" role="alert">{error}</p>}
  <button type="button" className="primary pf-paid" disabled={!!busy} onClick={()=>void payOnline()}>{busy?<><span className="pf-spin" aria-hidden="true"/>Opening payment…</>:<><LockKeyhole size={17}/>Pay {money(data.amount)}</>}</button>
  <p className="pf-hint"><ShieldCheck size={15}/><span>Cashfree processes the payment, so Gomzo never sees your card or UPI PIN. Your host confirms the booking after checking your ID. If they decline, you get a full refund.</span></p>
  {data.gateway?.mode==='sandbox'&&<p className="pf-note pf-test">Test mode: no real money is taken.</p>}
  <button type="button" className="text-button pf-cancel" disabled={!!busy} onClick={()=>setAskLeave(true)}>Cancel booking</button>
 </div>;
 else if(online&&(step==='checking'||step==='waiting'))body=<div className="pf-step pf-wait" key="checking">
  <TimerRing left={left} total={holdTotal}/>
  <h2>Checking your payment…</h2>
  <p className="pf-lead">If you finished paying, this updates by itself in a few seconds. Don’t pay twice.</p>
  {error&&<p className="error" role="alert">{error}</p>}
  <div className="pf-row"><button type="button" className="outline" disabled={!!busy} onClick={()=>void verify()}><RotateCcw size={15}/>Check again</button><button type="button" className="outline" disabled={!!busy} onClick={()=>void payOnline()}>Pay now</button></div>
 </div>;
 else if(online&&step==='failed')body=<div className="pf-step pf-result" key="failed">
  <div className="pf-badge pf-badge-fail"><span><X size={30}/></span></div>
  <h2>Payment failed</h2>
  <p className="pf-lead">{failReason?<>{failReason}. </>:null}Your payment didn’t go through, so no money was taken. If any amount was debited, it comes back to you automatically.</p>
  <p className="pf-note pf-test">Your dates are still held for <b>{clock(left)}</b>. Try again with the same or another app or card.</p>
  {error&&<p className="error" role="alert">{error}</p>}
  <div className="pf-actions"><button type="button" className="primary" disabled={!!busy} onClick={()=>{setError('');void payOnline()}}>{busy?<><span className="pf-spin" aria-hidden="true"/>Opening payment…</>:<><RotateCcw size={17}/>Try again</>}</button><button type="button" className="outline" disabled={!!busy} onClick={()=>setAskLeave(true)}>Cancel booking</button></div>
 </div>;
 else if(step==='choose'&&!desktop)body=<div className="pf-step" key="choose">
  <h2>Pay with</h2>
  <p className="pf-lead">{data.direct?<>Pick your UPI app. It opens with {money(data.amount)} already filled in.</>:<>Pick the app you’ll pay with. We’ll show you the UPI ID and the amount to pay.</>}</p>
  <div className="pf-apps">{apps.map((k,i)=><button type="button" key={k} className="pf-app" style={{'--i':i} as React.CSSProperties} onClick={()=>{setViaQr(false);open(k)}}><AppMark app={k}/><span><b>{APPS[k].name}</b><small>{k==='other'?'BHIM, CRED, bank apps…':data.direct?'Opens the app':'Pay to our UPI ID'}</small></span><ChevronRight size={18}/></button>)}</div>
  <button type="button" className={'pf-app pf-app-qr'+(showQr?' open':'')} style={{'--i':apps.length} as React.CSSProperties} onClick={()=>setShowQr(v=>!v)} aria-expanded={showQr}><span className="pf-mark pf-mark-qr"><QrCode size={20}/></span><span><b>Show QR code</b><small>Pay from another phone</small></span><ChevronRight size={18}/></button>
  {showQr&&<div className="pf-qr-wrap">{qr}{utrBox}{error&&<p className="error" role="alert">{error}</p>}{paidButton}</div>}
  <p className="pf-hint"><ShieldCheck size={15}/><span>{data.direct?<>After paying, tap <b>Done</b> in your app to come back here.</>:<>After paying, come back to this page and enter the UTR from your app.</>}</span></p>
  <button type="button" className="text-button pf-cancel" disabled={!!busy} onClick={()=>setAskLeave(true)}>Cancel booking</button>
 </div>;
 else if(live&&desktop)body=<div className="pf-step" key="desktop">
  <h2>Scan to pay</h2>
  <p className="pf-lead">Open any UPI app on your phone and scan. When it shows payment successful, enter the UTR below and confirm.</p>
  {qr}
  {utrBox}
  {error&&<p className="error" role="alert">{error}</p>}
  {paidButton}
  <button type="button" className="text-button pf-cancel" disabled={!!busy} onClick={()=>setAskLeave(true)}>Cancel booking</button>
 </div>;
 else if(step==='waiting')body=<div className="pf-step pf-wait" key="wait">
  <TimerRing left={left}>{app&&<span className="pf-ring-app"><AppMark app={app} size={40}/></span>}</TimerRing>
  <h2>{back?'Did your payment go through?':viaQr?'Scan the saved QR in your app':!data.direct?`Pay ${money(data.amount)} by UPI`:`Finish paying in ${app?APPS[app].name:'your UPI app'}`}</h2>
  <p className="pf-lead">{viaQr&&!data.direct?<>The QR has the amount and our UPI ID in it, so nothing needs typing. After paying, enter the UTR here before the timer ends.</>:data.direct?<>Pay <b>{money(data.amount)}</b> and tap <b>Done</b> in the app. Back here, enter the UTR and confirm before the timer ends.</>:<>Follow these steps before the timer ends.</>}</p>
  {!data.direct&&viaQr&&<div className="pf-qr-steps">
   <ol><li><b>QR saved</b> to your phone (Photos / Downloads).</li><li>Open your UPI app and tap <b>Scan</b>.</li><li>Tap the <b>gallery / photo</b> icon and pick the Gomzo QR.</li><li><b>{money(data.amount)}</b> fills in by itself. Pay, then come back here.</li></ol>
   <div className="pf-qr-open">{(['phonepe','gpay','paytm'] as AppKey[]).map(k=><button type="button" key={k} onClick={()=>openHome(k)}><AppMark app={k} size={30}/><span>Open {APPS[k].name}</span></button>)}</div>
   <button type="button" className="text-button" onClick={()=>void saveQr()}><Download size={14}/>Save the QR again</button>
  </div>}
  {!data.direct&&!viaQr?<ol className="pf-steps">
   <li><span className="pf-step-n">1</span><div><b>Copy our UPI ID</b><button type="button" className="pf-copy" onClick={()=>void copyText(data.upiId,'id')}><span><small>UPI ID</small><b>{data.upiId}</b></span><em>{copiedWhat==='id'?<><Check size={14}/>Copied</>:<><Copy size={14}/>Copy</>}</em></button></div></li>
   <li><span className="pf-step-n">2</span><div><b>Open PhonePe, Google Pay or Paytm and pay</b><span className="pf-step-apps">{(['phonepe','gpay','paytm'] as AppKey[]).map(k=><AppMark key={k} app={k} size={26}/>)}<small>or any UPI app</small></span><small>Choose <b>Pay to UPI ID</b>, paste the ID and pay exactly this amount:</small><button type="button" className="pf-copy" onClick={()=>void copyText(String(data.amount),'amount')}><span><small>Amount</small><b>{money(data.amount)}</b></span><em>{copiedWhat==='amount'?<><Check size={14}/>Copied</>:<><Copy size={14}/>Copy</>}</em></button></div></li>
   <li><span className="pf-step-n">3</span><div><b>Copy the UTR</b><small>On the “payment successful” screen, copy the 12-digit UTR / UPI reference number.</small></div></li>
   <li><span className="pf-step-n">4</span><div><b>Come back, paste it below and tap “Yes, I’ve paid”</b></div></li>
  </ol>:<ol className="pf-guide"><li className="done"><Check size={13}/>App opened</li><li className={back?'done':'now'}>{back?<Check size={13}/>:<span className="pf-dots"><i/><i/><i/></span>}Pay &amp; tap Done</li><li className={back?'now':''}><span className="pf-num">3</span>Enter UTR &amp; confirm</li></ol>}
  {utrBox}
  {error&&<p className="error" role="alert">{error}</p>}
  {paidButton}
  {!data.direct&&<>
   <button type="button" className={'pf-app pf-app-qr'+(showQr?' open':'')} onClick={()=>setShowQr(v=>!v)} aria-expanded={showQr}><span className="pf-mark pf-mark-qr"><QrCode size={20}/></span><span><b>Show QR code</b><small>Pay from another phone · amount fills in by itself</small></span><ChevronRight size={18}/></button>
   {showQr&&qr}
   <button type="button" className="text-button pf-cancel" disabled={!!busy} onClick={()=>setAskLeave(true)}>Cancel booking</button>
  </>}
  {data.direct&&<div className="pf-row">{app&&<button type="button" className="outline" disabled={!!busy} onClick={()=>open(app)}><RotateCcw size={15}/>Open {APPS[app].name} again</button>}<button type="button" className="outline" disabled={!!busy} onClick={()=>{setStep('choose');setBack(false)}}>Another app</button></div>}
 </div>;
 else if(step==='review')body=<div className="pf-step pf-result" key="review">
  {online?<div className="pf-badge pf-badge-paid"><span><Check size={30}/></span></div>:<div className="pf-badge pf-badge-review"><span><Clock3 size={30}/></span></div>}
  <h2>{online?'Payment received':'Payment sent for review'}</h2>
  <p className="pf-lead">{online?<>We got your {money(data.amount)} payment. Your host will now check your ID and confirm the booking. If they decline, the full amount is refunded.</>:<>Your host will check the {money(data.amount)} payment and your ID. We’ll message you as soon as they approve the booking.</>}</p>
  {online&&<dl className="pf-receipt"><div><dt>Amount paid</dt><dd>{money(data.amount)}</dd></div><div><dt>Booking ref</dt><dd>{data.bookingId}</dd></div><div><dt>Free cancellation until</dt><dd>{deadlineLabel(data.checkIn)}</dd></div></dl>}
  <ol className="pf-progress"><li className="done"><span><Check size={13}/></span>{online?'Paid online':'Paid by UPI'}</li><li className="now"><span/>{online?'Host checks your ID':'Host checks payment & ID'}</li><li><span/>Booking confirmed</li></ol>
  <div className="pf-actions"><button type="button" className="primary" onClick={()=>{remember(null);onBookings()}}>OK<ArrowRight size={17}/></button><a className="outline pf-wa" href={whatsapp} target="_blank" rel="noreferrer"><MessageCircle size={17}/>Contact host on WhatsApp</a></div>
 </div>;
 else body=<div className="pf-step pf-result" key="expired">
  <div className="pf-badge pf-badge-late"><span><TimerOff size={30}/></span></div>
  <h2>Time’s up</h2>
  <p className="pf-lead">We didn’t get a payment confirmation in {holdMinutes} minutes, so this booking was cancelled and the dates are free again.</p>
  <p className="pf-note">{online?'If any money was taken, it is refunded to you automatically in a few working days.':'Paid but ran out of time? Message the host with your UPI reference and they’ll sort it out.'}</p>
  <div className="pf-actions"><button type="button" className="primary" onClick={rebook}>Book again<ArrowRight size={17}/></button><a className="outline pf-wa" href={whatsapp} target="_blank" rel="noreferrer"><MessageCircle size={17}/>Contact host on WhatsApp</a></div>
 </div>;

 return <Dialog.Root open={!inCheckout} onOpenChange={o=>{if(!o&&!busy&&!inCheckout)close()}}><Dialog.Portal><Dialog.Overlay className="pf-overlay"/>
  <Dialog.Content className={'pf-sheet'+(desktop?' pf-desktop':' pf-mobile')} onPointerDownOutside={e=>{if(live)e.preventDefault()}} onEscapeKeyDown={e=>{e.stopPropagation();e.preventDefault();if(!busy){if(askLeave)setAskLeave(false);else close()}}} aria-describedby={undefined}>
   <Dialog.Title className="pf-sr">Pay {money(data.amount)} for {data.home.name}</Dialog.Title>
   {!desktop&&<span className="pf-grip" aria-hidden="true"/>}
   {header}
   <div className="pf-body">{desktop&&summary}<div className="pf-main">{!desktop&&step==='choose'&&<div className="pf-mini"><img src={photo(data.home.image,200)} alt=""/><span><b>{data.home.name}</b><small>{day(data.checkIn)} → {day(data.checkOut)} · {countLabel(data.guests,'guest')}</small></span></div>}{body}</div></div>
   {!online&&<div aria-hidden="true" style={{position:'absolute',left:-9999,top:0,width:1,height:1,overflow:'hidden'}}><QRCodeCanvas ref={qrCanvas} value={upi} size={720} level="M" marginSize={2} bgColor="#ffffff" fgColor="#111111"/></div>}
   {askLeave&&<div className="pf-leave" role="alertdialog" aria-modal="true" aria-labelledby="pf-leave-title" aria-describedby="pf-leave-text">
    <div className="pf-leave-card">
     <span className="pf-leave-icon" aria-hidden="true"><TimerOff size={22}/></span>
     <b id="pf-leave-title">Cancel this booking?</b>
     <p id="pf-leave-text">If you leave the payment page now, your booking for {data.home.name} is cancelled and the dates are released for other guests.</p>
     <div className="pf-leave-actions"><button type="button" className="primary" autoFocus disabled={!!busy} onClick={()=>setAskLeave(false)}>Keep paying</button><button type="button" className="pf-leave-cancel" disabled={!!busy} onClick={cancel}>{busy==='cancel'?'Cancelling…':'Yes, cancel booking'}</button></div>
     <small>{online?'Already paid? Tap Keep paying and we’ll check it.':'Already paid? Tap Keep paying and enter your UTR.'}</small>
    </div>
   </div>}
  </Dialog.Content>
 </Dialog.Portal></Dialog.Root>;
}
