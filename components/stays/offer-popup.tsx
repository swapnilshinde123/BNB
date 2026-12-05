'use client';
import {useEffect,useState} from 'react';
import {createPortal} from 'react-dom';
import {X} from 'lucide-react';
import './offer-popup.css';
// First-stay coupon popup: shows every time a home is opened until the guest claims it. The % comes from the host's pricing.
// Host-written title/message may use {percent}; empty ones fall back to the standard words.
export const offerWords=(percent:number,title?:string,message?:string)=>({title:(title||'Take {percent}% off your first stay').replaceAll('{percent}',String(percent)),message:(message||'Claim it and {percent}% comes off the nightly price of your first booking on Gomzo.').replaceAll('{percent}',String(percent))});
export type HomeOfferInfo={id:string;kind:'first'|'weekend'|'festival';name:string;percent:number;start:string;end:string;title:string;message:string};
const till=(d:string)=>new Date(d+'T12:00:00Z').toLocaleDateString('en-IN',{day:'numeric',month:'short',timeZone:'UTC'});
// A home's offers (its coupons). The main one is the next date offer, else the first-stay offer; others are listed below it.
export function OfferPopup({percent,homeId,title,message,preview,onClose,offers}:{percent:number;homeId:string;title?:string;message?:string;preview?:boolean;onClose?:()=>void;offers?:HomeOfferInfo[]}){
 const list=offers||[],main=list.find(o=>o.kind!=='first')||list[0],rest=main?list.filter(o=>o.id!==main.id):[];
 if(main){percent=main.percent;title=main.title;message=main.message}
 const [open,setOpen]=useState(false),[mounted,setMounted]=useState(false);
 useEffect(()=>{setMounted(true);if(preview){setOpen(true);return}setOpen(false);if(percent<=0&&!(offers&&offers.length))return;const t=setTimeout(()=>setOpen(true),2500);return()=>clearTimeout(t)},[percent,homeId,preview,offers?.length]);
 const close=()=>{setOpen(false);onClose?.()};
 const words=offerWords(percent,title,message);
 const claim=()=>{if(preview){close();return}try{localStorage.setItem('gomzo-offer-claimed','1')}catch{}window.dispatchEvent(new Event('gomzo-offer-claimed'));setOpen(false);document.querySelector('form.reservation')?.scrollIntoView({behavior:'smooth',block:'center'})};
 if(!mounted||!open)return null;
 return createPortal(<div className={'offer-pop'+(preview?' offer-pop-preview':'')} role="dialog" aria-modal="false" aria-labelledby="offer-pop-title">
  <button type="button" className="offer-pop-x" aria-label="Close offer" onClick={close}><X size={20}/></button>
  <div className="offer-pop-body"><span className="offer-pop-tag" aria-hidden="true"><svg viewBox="0 0 48 48"><path d="M6 24 24 6h14a4 4 0 0 1 4 4v14L24 42a3 3 0 0 1-4.2 0L6 28.2a3 3 0 0 1 0-4.2Z" fill="#DD643F"/><path d="M6 24 24 6h7L10 27Z" fill="#fff" opacity=".18"/><circle cx="33.5" cy="14.5" r="3.2" fill="#fff"/><text x="21" y="30" fill="#fff" fontSize="9.5" fontWeight="800" fontFamily="Arial" transform="rotate(-45 21 30)">{percent}%</text></svg></span>
  <div><h2 id="offer-pop-title">{main?main.title:words.title}</h2><p>{main?main.message:words.message} <span>Terms apply.</span></p>{rest.length>0&&<ul className="offer-pop-more">{rest.map(o=><li key={o.id}><b>{o.percent}% off</b> · {o.kind==='first'?'your first stay':o.kind==='weekend'?'weekend nights':o.name} · till {till(o.end)}</li>)}</ul>}</div></div>
  <button type="button" className="offer-pop-claim" onClick={main&&main.kind!=='first'&&!list.some(o=>o.kind==='first')?()=>{setOpen(false);document.querySelector('form.reservation')?.scrollIntoView({behavior:'smooth',block:'center'})}:claim}>{main&&main.kind!=='first'&&!list.some(o=>o.kind==='first')?'Choose dates':'Claim'}</button>
 </div>,document.body)}
