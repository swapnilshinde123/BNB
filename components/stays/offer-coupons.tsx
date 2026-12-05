'use client';
import {useState} from 'react';
import {ChevronDown} from 'lucide-react';
import type {HomeOfferInfo} from './offer-popup';

// The coupon card in the booking form. One coupon shows as a single card; two or more get a dropdown
// listing the rest. Nothing comes off on its own: the guest taps Apply on one coupon (one per booking).
const day=(d:string)=>new Date(d+'T12:00:00Z').toLocaleDateString('en-IN',{day:'numeric',month:'short',timeZone:'UTC'});
export const couponCode=(o:HomeOfferInfo)=>o.kind==='first'?'GOMZO'+o.percent:o.kind==='weekend'?'WEEKEND'+o.percent:((o.name.toUpperCase().match(/[A-Z0-9]+/)||['OFFER'])[0].slice(0,12))+o.percent;
const headline=(o:HomeOfferInfo)=>`${o.percent}% off ${o.kind==='first'?'your first stay':o.kind==='weekend'?'weekend nights':o.name.replace(/\s*offer$/i,'')+' nights'}`;
const when=(o:HomeOfferInfo)=>o.kind==='first'?'Your first booking on Gomzo':`${o.kind==='weekend'?'Sat & Sun nights, ':''}${day(o.start)} – ${day(o.end)}`;

export function OfferCoupons({offers,chosen,applied,datesPicked,onPick}:{offers:HomeOfferInfo[];chosen:string|null;applied:string[];datesPicked:boolean;onPick:(id:string|null)=>void}){
 const [open,setOpen]=useState(false);
 if(!offers.length)return null;
 const sorted=[...offers].sort((a,b)=>Number(b.id===chosen)-Number(a.id===chosen)||Number(b.kind==='first')-Number(a.kind==='first')||b.percent-a.percent);
 const main=sorted[0],rest=sorted.slice(1);
 const on=(o:HomeOfferInfo)=>o.id===chosen;
 const note=(o:HomeOfferInfo)=>{
  if(!on(o))return o.kind==='first'?`Tap apply to take ${o.percent}% off the nightly price`:`${when(o)} · tap apply`;
  if(!datesPicked)return o.kind==='first'?'Applied — checked when you send your request':`Applied · ${when(o)}`;
  if(applied.includes(o.id))return o.kind==='first'?'Applied — checked when you send your request':'Applied to your dates';
  return o.kind==='first'?'Only for your first booking on Gomzo':`Applied, but your dates have no ${o.kind==='weekend'?'Sat or Sun':'offer'} nights`;
 };
 const button=(o:HomeOfferInfo)=><button type="button" className="offer-coupon-btn" aria-label={(on(o)?'Remove ':'Apply ')+couponCode(o)} onClick={()=>{onPick(on(o)?null:o.id);setOpen(false)}}>{on(o)?'Remove':'Apply'}</button>;
 return <div className={'offer-coupon'+(on(main)?' on':'')}>
  <div className="offer-coupon-main">
   <span className="offer-coupon-tag" aria-hidden="true">%</span>
   <div><b>{couponCode(main)} · {headline(main)}</b><small>{note(main)}</small></div>
   {button(main)}
  </div>
  {rest.length>0&&<>
   <button type="button" className="offer-coupon-more" aria-expanded={open} onClick={()=>setOpen(!open)}>
    <span>{offers.length} coupons for this home</span><span className="offer-coupon-more-cta">{open?'Hide':'View all'}<ChevronDown size={16} aria-hidden="true"/></span>
   </button>
   {open&&<ul className="offer-coupon-list">{rest.map(o=><li key={o.id}>
    <span className="offer-coupon-dot" aria-hidden="true">%</span>
    <div><b>{couponCode(o)} · {headline(o)}</b><small>{note(o)}</small></div>
    {button(o)}
   </li>)}</ul>}
  </>}
 </div>;
}
