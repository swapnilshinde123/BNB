'use client';
import {useEffect,useState} from 'react';
import {Banknote,BadgeCheck,ShieldCheck,TriangleAlert} from 'lucide-react';
import {money} from '@/lib/properties';

type Gateway={source:'dashboard'|'worker'|'none';enabled:boolean;appId:string;secretSet:boolean;secretLast4:string;mode:'sandbox'|'production';fee:number;feeGstPct:number;gstTo:'gomzo'|'host';chargePct:number;switchedOn:boolean;canStoreSecret:boolean;updatedAt:number|null;updatedBy:string|null;summary:{bookings:number;collected:number;gomzo:number;fees:number;gst:number;feeGst:number;charges:number;held:number;paidOut:number;refunded:number}};

/** Super admin → Payments: Gomzo’s own Cashfree account (keys, Test/Live, fee per booking) and where the money is. */
export function GomzoGateway(){
 const [g,setG]=useState<Gateway|null>(null);const [loadError,setLoadError]=useState('');
 const [f,setF]=useState({appId:'',secret:'',mode:'sandbox' as 'sandbox'|'production',fee:'100',feeGstPct:'18',gstTo:'gomzo' as 'gomzo'|'host',chargePct:'2.3',enabled:true});
 const [busy,setBusy]=useState(false);const [error,setError]=useState('');const [field,setField]=useState('');const [saved,setSaved]=useState(false);
 const load=()=>fetch('/api/payments/gateway',{cache:'no-store'}).then(r=>r.json()).then((d:any)=>{if(d.error)throw new Error(d.error);setG(d);setF({appId:d.appId,secret:'',mode:d.mode,fee:String(d.fee),feeGstPct:String(d.feeGstPct??18),gstTo:d.gstTo==='host'?'host':'gomzo',chargePct:String(d.chargePct),enabled:d.source==='none'?true:d.switchedOn})}).catch(e=>setLoadError(e instanceof Error?e.message:'Could not load the Cashfree settings.'));
 useEffect(()=>{void load()},[]);
 if(loadError)return <p className="error" role="alert">{loadError}</p>;
 if(!g)return null;
 const fee=Number(f.fee)||0,pct=Number(f.chargePct)||0,stay=3000,gst=f.gstTo==='gomzo'?stay*.05:0,total=stay*1.05,charge=Math.round(total*pct)/100,feeGst=Math.round(fee*(Number(f.feeGstPct)||0))/100,hostGets=Math.max(0,total-fee-feeGst-gst-charge);
 async function save(e:React.FormEvent){e.preventDefault();setBusy(true);setError('');setField('');setSaved(false);
  try{const r=await fetch('/api/payments/gateway',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({appId:f.appId.trim(),secret:f.secret.trim(),mode:f.mode,fee:Number(f.fee),feeGstPct:Number(f.feeGstPct),gstTo:f.gstTo,chargePct:Number(f.chargePct),enabled:f.enabled})});const d:any=await r.json().catch(()=>({}));if(!r.ok){setField(d.field||'');throw new Error(d.error||'Could not save.')}setSaved(true);await load()}
  catch(err){setError(err instanceof Error?err.message:'Could not save.')}finally{setBusy(false)}}
 const s=g.summary;
 return <section className="payout-card gomzo-gateway">
  <div className="payout-head"><span className="payout-icon"><Banknote size={18}/></span><div><b>Gomzo’s Cashfree account {g.enabled?<em className="payout-pill ok"><BadgeCheck size={13}/>{g.mode==='production'?'Live':'Test mode'}</em>:<em className="payout-pill wait">Off</em>}</b><small>Guests pay Gomzo through Cashfree. Gomzo keeps the fee per booking; each host’s share goes to their own payout account after check-out. Gomzo’s share is settled by Cashfree to the bank account on your Cashfree account.</small></div></div>
  {g.enabled&&<div className="gg-sum">
   <div><small>Collected</small><b>{money(s.collected)}</b><span>{s.bookings} booking{s.bookings===1?'':'s'}</span></div>
   <div className="gg-gomzo"><small>Gomzo fees</small><b>{money(s.fees)}</b><span>₹{fee} per booking</span></div>
   <div><small>GST to file</small><b>{money(s.gst+s.feeGst)}</b><span>booking 5% + fee GST</span></div>
   <div><small>Cashfree charges</small><b>{money(s.charges)}</b><span>taken from hosts</span></div>
   <div><small>Held for hosts</small><b>{money(s.held)}</b><span>until check-out</span></div>
   <div><small>Paid to hosts</small><b>{money(s.paidOut)}</b><span>released</span></div>
   {s.refunded>0&&<div><small>Refunded</small><b>{money(s.refunded)}</b><span>to guests</span></div>}
  </div>}
  <form className="payout-form" onSubmit={save} noValidate>
   <div className="payout-method" role="radiogroup" aria-label="Mode">{(['sandbox','production'] as const).map(m=><button type="button" key={m} role="radio" aria-checked={f.mode===m} className={f.mode===m?'on':''} onClick={()=>{setF({...f,mode:m});setSaved(false)}}>{m==='sandbox'?'Test mode':'Live'}</button>)}</div>
   <label className={field==='appId'?'bad':''}>App ID<input value={f.appId} onChange={e=>{setF({...f,appId:e.target.value});setSaved(false)}} autoComplete="off" spellCheck={false} placeholder="From Cashfree → Developers → API keys"/></label>
   <label className={field==='secret'?'bad':''}>Secret key<input type="password" value={f.secret} onChange={e=>{setF({...f,secret:e.target.value});setSaved(false)}} autoComplete="new-password" spellCheck={false} placeholder={g.secretSet?`Saved ••••${g.secretLast4} · paste to replace`:'Paste the secret key'}/>{!g.canStoreSecret&&<span className="hint">To save the key here, the server needs a SETTINGS_ENCRYPTION_KEY secret (32+ characters). Or add it in Cloudflare as CASHFREE_SECRET_KEY.</span>}</label>
   <label className={field==='fee'?'bad':''}>Gomzo fee per booking (₹)<input value={f.fee} onChange={e=>{setF({...f,fee:e.target.value.replace(/[^\d.]/g,'')});setSaved(false)}} inputMode="decimal" maxLength={7}/></label>
   <label className={field==='chargePct'?'bad':''}>Cashfree charge, cut from host (%)<input value={f.chargePct} onChange={e=>{setF({...f,chargePct:e.target.value.replace(/[^\d.]/g,'')});setSaved(false)}} inputMode="decimal" maxLength={5}/><span className="hint">1.95% + 18% GST = 2.3%. During Cashfree’s free ₹20 lakh offer only the GST is charged: 0.35%.</span></label>
   <label className={field==='feeGstPct'?'bad':''}>GST on Gomzo fee, cut from host (%)<input value={f.feeGstPct} onChange={e=>{setF({...f,feeGstPct:e.target.value.replace(/[^\d.]/g,'')});setSaved(false)}} inputMode="decimal" maxLength={5}/><span className="hint">18% on Gomzo’s fee, so Gomzo keeps the full fee. 0 if Gomzo is not GST-registered.</span></label>
   <div className="payout-method" role="radiogroup" aria-label="Booking GST">{(['gomzo','host'] as const).map(m=><button type="button" key={m} role="radio" aria-checked={f.gstTo===m} className={f.gstTo===m?'on':''} onClick={()=>{setF({...f,gstTo:m});setSaved(false)}}>{m==='gomzo'?'5% GST: Gomzo keeps & files':'5% GST: host keeps & files'}</button>)}</div>
   <p className="gg-example">₹3,000 stay + ₹150 GST = <b>{money(total)}</b> → Gomzo fee {money(fee)}{feeGst?<> · GST on fee {money(feeGst)}</>:null}{gst?<> · booking GST {money(gst)}</>:null} · Cashfree {money(charge)} → <b>host {money(hostGets)}</b> · Gomzo keeps {money(fee)}</p>
   <label className="gg-switch"><input type="checkbox" checked={f.enabled} onChange={e=>{setF({...f,enabled:e.target.checked});setSaved(false)}}/><span><b>Take payments online</b><small>Off: every guest pays the host by UPI as before.</small></span></label>
   {error&&<p className="upi-error" role="alert">{error}</p>}
   {saved&&<p className="upi-fixed"><ShieldCheck size={14}/>Saved. Cashfree accepted the keys.</p>}
   <div className="payout-actions"><button className="primary" disabled={busy}>{busy?'Checking with Cashfree…':'Save & test connection'}</button></div>
   <p className="hint"><TriangleAlert size={13}/>In the Cashfree dashboard, turn on Easy Split and vendor “Defer settlement” (more days than guests book ahead) so hosts are paid only after check-out.</p>
  </form>
 </section>;
}
