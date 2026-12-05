'use client';
import {useState} from 'react';
import {Check,ChevronDown} from 'lucide-react';
import type {HomeOfferInfo} from './offer-popup';

// The coupon card in the booking form. One coupon shows as a single card; two or more get a dropdown
// listing the rest. Only the first-stay coupon needs "Apply"; date offers (weekend, festival) come off on their own.
const day=(d:string)=>new Date(d+'T12:00:00Z').toLocaleDateString('en-IN',{day:'numeric',month:'short',timeZone:'UTC'});
export const couponCode=(o:HomeOfferInfo)=>o.kind==='first'?'GOMZO'+o.percent:o.kind==='weekend'?'WEEKEND'+o.percent:((o.name.toUpperCase().match(/[A-Z0-9]+/)||['OFFER'])[0].slice(0,12))+o.percent;
const headline=(o:HomeOfferInfo)=>`${o.percent}% off ${o.kind==='first'?'your first stay':o.kind==='weekend'?'weekend nights':o.name.replace(/\s*offer$/i,'')+' nights'}`;
const when=(o:HomeOfferInfo)=>o.kind==='first'?'Your first booking on Gomzo':`${o.kind==='weekend'?'Sat & Sun nights, ':''}${day(o.start)} – ${day(o.end)}`;

export function OfferCoupons({offers,claimed,applied,onToggle}:{offers:HomeOfferInfo[];claimed:boolean;applied:string[];onToggle:()=>void}){
 const [open,setOpen]=useState(false);
 if(!offers.length)return null;
 const sorted=[...offers].sort((a,b)=>(a.kind==='first'?-1:0)-(b.kind==='first'?-1:0)||b.percent-a.percent);
 const main=sorted[0],rest=sorted.slice(1);
 const isOn=(o:HomeOfferInfo)=>o.kind==='first'?claimed:applied.includes(o.id);
 const action=(o:HomeOfferInfo)=>o.kind==='first'
  ?<button type="button" className="offer-coupon-btn" onClick={onToggle}>{claimed?'Remove':'Apply'}</button>
  :<span className={'offer-coupon-auto'+(isOn(o)?' on':'')}>{isOn(o)?<><Check size={13}/>Applied</>:'Auto'}</span>;
 const note=(o:HomeOfferInfo)=>o.kind==='first'
  ?(claimed?'Applied — checked when you send your request':`Tap apply to take ${o.percent}% off the nightly price`)
  :(isOn(o)?'Taken off your dates below':`${when(o)} · comes off on its own`);
 return <div className={'offer-coupon'+(isOn(main)?' on':'')+(rest.length?' has-more':'')}>
  <div className="offer-coupon-main">
   <span className="offer-coupon-tag" aria-hidden="true">%</span>
   <div><b>{couponCode(main)} · {headline(main)}</b><small>{note(main)}</small></div>
   {action(main)}
  </div>
  {rest.length>0&&<>
   <button type="button" className="offer-coupon-more" aria-expanded={open} onClick={()=>setOpen(!open)}>
    <span>{offers.length} coupons for this home</span><span className="offer-coupon-more-cta">{open?'Hide':'View all'}<ChevronDown size={16} aria-hidden="true"/></span>
   </button>
   {open&&<ul className="offer-coupon-list">{rest.map(o=><li key={o.id} className={isOn(o)?'on':''}>
    <span className="offer-coupon-dot" aria-hidden="true">%</span>
    <div><b>{couponCode(o)} · {headline(o)}</b><small>{note(o)}</small></div>
    {action(o)}
   </li>)}</ul>}
  </>}
 </div>;
}
