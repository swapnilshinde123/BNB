'use client';
import {useEffect,useState} from 'react';
import {BadgeCheck,Banknote,Clock3,Landmark,Pencil,ShieldCheck,TriangleAlert} from 'lucide-react';
import {money} from '@/lib/properties';
import {GomzoGateway} from './gomzo-gateway';
import './payout-account.css';

type Account={method:'bank'|'upi';upiId:string;holder:string;accountLast4:string;ifsc:string;panLast4:string;accountType:string;phone:string;status:string;remarks:string;env:string;updatedAt:number};
type Info={enabled:boolean;mode:'sandbox'|'production'|null;fee:number|null;feeGstPct?:number;gstTo?:'gomzo'|'host';chargePct?:number|null;platform:boolean;upiId?:string;account?:Account|null;hosts?:(Account&{company:string})[]};
const STATUS:Record<string,{label:string;tone:string}>={ACTIVE:{label:'Active',tone:'ok'},IN_BENE_CREATION:{label:'Verifying',tone:'wait'},BLOCKED:{label:'Blocked',tone:'bad'},DELETED:{label:'Removed',tone:'bad'}};
const statusOf=(s:string)=>STATUS[s]||{label:s?s.toLowerCase().replace(/_/g,' '):'Verifying',tone:'wait'};

/** Host → Payments → "Get paid online": bank account for the host's share of online (Cashfree) payments. */
export function PayoutAccount(){
 const [info,setInfo]=useState<Info|null>(null);const [error,setError]=useState('');
 const [editing,setEditing]=useState(false);
 const [f,setF]=useState({method:'bank' as 'bank'|'upi',upiId:'',holder:'',accountNumber:'',confirmAccount:'',ifsc:'',pan:'',phone:'',accountType:'INDIVIDUAL'});
 const [busy,setBusy]=useState(false);const [formError,setFormError]=useState('');const [field,setField]=useState('');const [saved,setSaved]=useState(false);
 useEffect(()=>{fetch('/api/payments/payout-account',{cache:'no-store'}).then(r=>r.json()).then((d:any)=>{if(d.error)throw new Error(d.error);setInfo(d);setF(x=>({...x,upiId:d.account?.upiId||d.upiId||'',...(d.account?{method:d.account.method==='upi'?'upi':'bank',holder:d.account.holder,ifsc:d.account.ifsc,phone:d.account.phone,accountType:d.account.accountType||'INDIVIDUAL'}:{})}))}).catch(e=>setError(e instanceof Error?e.message:'Could not load payout details.'))},[]);
 if(error)return <p className="error" role="alert">{error}</p>;
 if(!info)return null;
 const fee=info.fee??100,stay=3000,total=stay*1.05,gst=info.gstTo==='host'?0:stay*.05,charge=Math.round(total*(info.chargePct??2.3))/100,feeGst=Math.round(fee*(info.feeGstPct??18))/100,you=Math.max(0,total-fee-feeGst-gst-charge);
 const set=(k:keyof typeof f)=>(e:React.ChangeEvent<HTMLInputElement|HTMLSelectElement>)=>{setF({...f,[k]:k==='ifsc'||k==='pan'?e.target.value.toUpperCase():e.target.value});setFormError('');setField('');setSaved(false)};
 async function save(e:React.FormEvent){e.preventDefault();setBusy(true);setFormError('');setField('');
  try{const r=await fetch('/api/payments/payout-account',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(f)});const d:any=await r.json().catch(()=>({}));if(!r.ok){setField(d.field||'');throw new Error(d.error||'Could not save.')}setInfo(i=>i&&{...i,account:d.account});setEditing(false);setSaved(true);setF(x=>({...x,accountNumber:'',confirmAccount:'',pan:''}))}
  catch(err){setFormError(err instanceof Error?err.message:'Could not save.')}finally{setBusy(false)}}
 const test=info.mode==='sandbox'?<span className="payout-test">Test mode</span>:null;

 // Gomzo's super admin: Gomzo's own Cashfree account, the money summary and every host's payout.
 if(info.platform)return <><GomzoGateway/>
  <section className="payout-card"><div className="payout-head"><span className="payout-icon"><Landmark size={18}/></span><div><b>Host payout accounts</b><small>Each host adds their own bank account or UPI ID in their Payments page. Their share goes only to them.</small></div></div>
  <div className="payout-hosts">{(info.hosts||[]).length===0?<p className="hint">No host has added a payout account yet. Until they do, their guests pay them by UPI.</p>:(info.hosts||[]).map(h=>{const s=statusOf(h.status);return <div key={h.company} className="payout-host"><span><b>{h.company}</b><small>{h.holder} · {h.method==='upi'?'UPI '+h.upiId:`A/c ••••${h.accountLast4} · ${h.ifsc}`}</small></span><em className={'payout-pill '+s.tone}>{s.label}</em></div>})}</div>
 </section></>;

 if(!info.enabled)return <section className="payout-card payout-muted"><div className="payout-head"><span className="payout-icon"><Banknote size={18}/></span><div><b>Get paid online</b><small>Coming soon: guests pay by card or UPI on Gomzo and the money reaches your bank after check-out. Until then, guests pay you by UPI.</small></div></div></section>;

 const a=info.account,s=a?statusOf(a.status):null;
 return <section className="payout-card">
  <div className="payout-head"><span className="payout-icon"><Banknote size={18}/></span><div><b>Get paid online {test}</b><small>Guests pay on Gomzo by UPI, card or net banking. From each booking: Gomzo’s service fee {money(fee)}{feeGst?` + ${money(feeGst)} GST on it`:''}{gst?', the 5% booking GST (Gomzo files it)':''} and Cashfree’s payment charge. The rest reaches you after the guest checks out.</small></div></div>
  <div className="payout-split" aria-label="Example"><span>Booking {money(total)}</span><span>− Gomzo fee {money(fee)}</span>{feeGst?<span>− GST on fee {money(feeGst)}</span>:null}{gst?<span>− Booking GST {money(gst)}</span>:null}<span>− Cashfree {money(charge)}</span><span className="payout-you">= You {money(you)}</span></div>
  {a&&!editing?<div className="payout-account">
   <span className="payout-bank"><Landmark size={18}/></span>
   <span className="payout-acct"><b>{a.holder}</b><small>{a.method==='upi'?<>UPI {a.upiId}</>:<>A/c ••••{a.accountLast4} · {a.ifsc}</>} · PAN ••••{a.panLast4}</small></span>
   <em className={'payout-pill '+s!.tone}>{s!.tone==='ok'?<BadgeCheck size={13}/>:s!.tone==='bad'?<TriangleAlert size={13}/>:<Clock3 size={13}/>}{s!.label}</em>
   <button type="button" className="outline" onClick={()=>{setEditing(true);setSaved(false)}}><Pencil size={14}/>Change</button>
  </div>:null}
  {a&&!editing&&<p className="hint">{a.status==='ACTIVE'?'Online payments are on for your homes. Guests now pay through Gomzo instead of your UPI ID.':a.status==='IN_BENE_CREATION'?(a.method==='upi'?'Cashfree is verifying this UPI ID':'Cashfree is verifying this bank account')+' (usually a few minutes). Until then guests pay you by UPI as before.':`Cashfree couldn’t use this account${a.remarks?': '+a.remarks:''}. Check the details and save again.`}</p>}
  {saved&&<p className="upi-fixed"><ShieldCheck size={14}/>Saved and sent to Cashfree for verification.</p>}
  {(!a||editing)&&<form className="payout-form" onSubmit={save} noValidate>
   <div className="payout-method" role="radiogroup" aria-label="Get paid to">{(['bank','upi'] as const).map(m=><button type="button" key={m} role="radio" aria-checked={f.method===m} className={f.method===m?'on':''} onClick={()=>{setF({...f,method:m});setFormError('');setField('')}}>{m==='bank'?<><Landmark size={15}/>Bank account</>:<><Banknote size={15}/>UPI ID</>}</button>)}</div>
   <label className={field==='holder'?'bad':''}>Account holder name<input value={f.holder} onChange={set('holder')} autoComplete="off" maxLength={100} placeholder="As written in your bank"/></label>
   <label className={field==='accountType'?'bad':''}>Account type<select value={f.accountType} onChange={set('accountType')}><option value="INDIVIDUAL">Individual</option><option value="BUSINESS">Business / company</option></select></label>
   {f.method==='upi'?<label className={'payout-wide'+(field==='upiId'?' bad':'')}>UPI ID<input value={f.upiId} onChange={set('upiId')} autoComplete="off" spellCheck={false} placeholder="yourname@okhdfcbank"/><span className="hint">Your share is sent to this UPI ID after each guest checks out.</span></label>:<>
   <label className={field==='accountNumber'?'bad':''}>Bank account number<input value={f.accountNumber} onChange={set('accountNumber')} inputMode="numeric" autoComplete="off" maxLength={18} placeholder="e.g. 50100123456789"/></label>
   <label className={field==='confirmAccount'?'bad':''}>Confirm account number<input value={f.confirmAccount} onChange={set('confirmAccount')} inputMode="numeric" autoComplete="off" maxLength={18} onPaste={e=>e.preventDefault()}/></label>
   <label className={field==='ifsc'?'bad':''}>IFSC<input value={f.ifsc} onChange={set('ifsc')} autoComplete="off" maxLength={11} placeholder="HDFC0001234"/></label></>}
   <label className={field==='pan'?'bad':''}>PAN<input value={f.pan} onChange={set('pan')} autoComplete="off" maxLength={10} placeholder="ABCDE1234F"/></label>
   <label className={field==='phone'?'bad':''}>Mobile number<input value={f.phone} onChange={set('phone')} inputMode="tel" autoComplete="tel" maxLength={14} placeholder="98765 43210"/></label>
   {formError&&<p className="upi-error" role="alert">{formError}</p>}
   <div className="payout-actions"><button className="primary" disabled={busy}>{busy?'Sending to Cashfree…':f.method==='upi'?'Save & verify UPI ID':'Save & verify bank account'}</button>{a&&<button type="button" className="text-button" disabled={busy} onClick={()=>{setEditing(false);setFormError('')}}>Cancel</button>}</div>
   <p className="hint"><ShieldCheck size={13}/>Your full account number and PAN go only to Cashfree. Gomzo keeps the last 4 digits.</p>
  </form>}
 </section>;
}
