'use client';
import {useState} from 'react';
import {Dialog} from 'radix-ui';
import {Eye,Pencil,TicketPercent,X} from 'lucide-react';
import {OfferPopup,offerWords} from './offer-popup';
import {money} from '@/lib/properties';
import type {RatePlan} from '@/lib/date-pricing';
import './coupon-setting.css';

// First-stay coupon for one home: an on/off switch on the card, and an Edit popup for the % with a worked example.
const QUICK=[10,15,20,25,30];
export function CouponSetting({plan,basePrice,busy,onSave}:{plan:RatePlan;basePrice:number;busy:boolean;onSave:(next:RatePlan)=>Promise<boolean>}){
 const on=plan.firstStayEnabled!==false&&(plan.firstStayPercent??20)>0,percent=plan.firstStayPercent||20;
 const [open,setOpen]=useState(false),[draftOn,setDraftOn]=useState(on),[draft,setDraft]=useState(percent),[title,setTitle]=useState(plan.firstStayTitle||''),[message,setMessage]=useState(plan.firstStayMessage||''),[preview,setPreview]=useState(false),[name,setName]=useState(plan.firstStayName||'');
 const shown=offerWords(draft,title,message);
 const example=(p:number)=>{const nights=2,subtotal=basePrice*nights,off=Math.round(subtotal*p/100),after=subtotal-off,gst=Math.round(after*0.05);return {nights,subtotal,off,after,gst,total:after+gst,full:subtotal+Math.round(subtotal*0.05)}};
 const now=example(percent),ex=example(draftOn?draft:0);
 const toggle=()=>void onSave({...plan,firstStayEnabled:!on,firstStayPercent:on?percent:Math.max(1,percent)});
 return <div className="coupon-card">
  <div className="coupon-card-top">
   <span className="coupon-icon"><TicketPercent size={20}/></span>
   <div><b>{plan.firstStayName||'First-stay coupon'}</b><small>{on?`${percent}% off a guest’s first Gomzo booking`:'Off: guests pay the full price'}</small></div>
   <button type="button" role="switch" aria-checked={on} aria-label={`${plan.firstStayName||'First-stay coupon'} on or off`} className={'coupon-switch'+(on?' on':'')} disabled={busy} onClick={toggle}><i/></button>
  </div>
  {on&&<p className="coupon-example">At {money(basePrice)} a night, 2 nights cost <s>{money(now.full)}</s> <b>{money(now.total)}</b> with GST.</p>}
  <Dialog.Root open={open} onOpenChange={o=>{setOpen(o);if(o){setDraftOn(on);setDraft(percent);setName(plan.firstStayName||'');setTitle(plan.firstStayTitle||'');setMessage(plan.firstStayMessage||'')}}}>
   <div className="coupon-buttons"><Dialog.Trigger asChild><button type="button" className="outline coupon-edit"><Pencil size={15}/>Edit coupon</button></Dialog.Trigger>{on&&<button type="button" className="outline coupon-edit" onClick={()=>{setDraft(percent);setTitle(plan.firstStayTitle||'');setMessage(plan.firstStayMessage||'');setPreview(true)}}><Eye size={15}/>View popup</button>}</div>
   <Dialog.Portal><Dialog.Overlay className="coupon-overlay"/><Dialog.Content className="coupon-dialog" aria-describedby={undefined} onInteractOutside={e=>{if(preview)e.preventDefault()}} onEscapeKeyDown={e=>{if(preview){e.preventDefault();setPreview(false)}}}>
    <Dialog.Close className="coupon-x" aria-label="Close"><X size={18}/></Dialog.Close>
    <Dialog.Title>Edit coupon</Dialog.Title>
    <div className="coupon-text"><label>Coupon name<input value={name} maxLength={80} placeholder="First-stay coupon" onChange={e=>setName(e.target.value)}/></label><small>This name appears on your coupon card. Guest popup text can be set below.</small></div>
    <p className="coupon-lead">Guests booking with Gomzo for the first time get this discount on the nightly price.</p>
    <div className="coupon-row"><span><b>Coupon</b><small>{draftOn?'On':'Off'}</small></span><button type="button" role="switch" aria-checked={draftOn} aria-label="Coupon on or off" className={'coupon-switch'+(draftOn?' on':'')} onClick={()=>setDraftOn(v=>!v)}><i/></button></div>
    <fieldset className="coupon-percent" disabled={!draftOn}>
     <legend>Discount</legend>
     <div className="coupon-quick">{QUICK.map(q=><button type="button" key={q} className={draft===q?'on':''} onClick={()=>setDraft(q)}>{q}%</button>)}</div>
     <label className="coupon-range"><input type="range" min={1} max={50} value={draft} onChange={e=>setDraft(Number(e.target.value))} aria-label="Discount percent"/><span><input type="number" min={1} max={50} value={draft} onChange={e=>setDraft(Math.max(1,Math.min(50,Math.round(Number(e.target.value)||1))))} aria-label="Discount percent number"/>%</span></label>
    </fieldset>
    <fieldset className="coupon-text" disabled={!draftOn}>
     <legend>What guests see</legend>
     <label>Title<input value={title} maxLength={80} placeholder="Take {percent}% off your first stay" onChange={e=>setTitle(e.target.value)}/></label>
     <label>Message<textarea value={message} maxLength={220} rows={3} placeholder="Claim it and {percent}% comes off the nightly price of your first booking on Gomzo." onChange={e=>setMessage(e.target.value)}/></label>
     <small>Write <b>{'{percent}'}</b> to show the discount, e.g. “{shown.title}”. Leave empty for the standard words.</small>
     <button type="button" className="outline coupon-preview-btn" onClick={()=>setPreview(true)}><Eye size={15}/>Preview popup</button>
    </fieldset>
    <div className="coupon-bill" aria-live="polite">
     <b>What a guest pays · {ex.nights} nights at {money(basePrice)}</b>
     <div><span>Nightly price</span><span>{money(ex.subtotal)}</span></div>
     {draftOn&&<div className="off"><span>First-stay coupon ({draft}%)</span><span>−{money(ex.off)}</span></div>}
     <div><span>GST (5%)</span><span>{money(ex.gst)}</span></div>
     <div className="total"><span>Total</span><span>{money(ex.total)}</span></div>
     {draftOn&&<small>Guest saves {money(ex.full-ex.total)} on this stay.</small>}
    </div>
    <div className="coupon-actions"><Dialog.Close asChild><button type="button" className="outline">Cancel</button></Dialog.Close><button type="button" className="primary" disabled={busy} onClick={async()=>{if(await onSave({...plan,firstStayEnabled:draftOn,firstStayPercent:draft,firstStayName:name.trim()||undefined,firstStayTitle:title.trim()||undefined,firstStayMessage:message.trim()||undefined}))setOpen(false)}}>{busy?'Saving…':'Save coupon'}</button></div>
   </Dialog.Content></Dialog.Portal>
  </Dialog.Root>
  {preview&&<OfferPopup preview percent={draft} homeId="preview" title={title} message={message} onClose={()=>setPreview(false)}/>}
 </div>;
}
