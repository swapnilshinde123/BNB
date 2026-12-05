'use client';
import {useEffect,useState} from 'react';
import {createPortal} from 'react-dom';
import {X} from 'lucide-react';
import './offer-popup.css';
// First-stay coupon popup: shows every time a home is opened until the guest claims it. The % comes from the host's pricing.
// Host-written title/message may use {percent}; empty ones fall back to the standard words.
export const offerWords=(percent:number,title?:string,message?:string)=>({title:(title||'Take {percent}% off your first stay').replaceAll('{percent}',String(percent)),message:(message||'Claim it and {percent}% comes off the nightly price of your first booking on Gomzo.').replaceAll('{percent}',String(percent))});
export function OfferPopup({percent,homeId,title,message,preview,onClose}:{percent:number;homeId:string;title?:string;message?:string;preview?:boolean;onClose?:()=>void}){
 const [open,setOpen]=useState(false),[mounted,setMounted]=useState(false);
 useEffect(()=>{setMounted(true);if(preview){setOpen(true);return}setOpen(false);if(percent<=0)return;const t=setTimeout(()=>setOpen(true),2500);return()=>clearTimeout(t)},[percent,homeId,preview]);
 const close=()=>{setOpen(false);onClose?.()};
 const words=offerWords(percent,title,message);
 const claim=()=>{if(preview){close();return}try{localStorage.setItem('gomzo-offer-claimed','1')}catch{}window.dispatchEvent(new Event('gomzo-offer-claimed'));setOpen(false);document.querySelector('form.reservation')?.scrollIntoView({behavior:'smooth',block:'center'})};
 if(!mounted||!open)return null;
 return createPortal(<div className={'offer-pop'+(preview?' offer-pop-preview':'')} role="dialog" aria-modal="false" aria-labelledby="offer-pop-title">
  <button type="button" className="offer-pop-x" aria-label="Close offer" onClick={close}><X size={20}/></button>
  <div className="offer-pop-body"><span className="offer-pop-tag" aria-hidden="true"><svg viewBox="0 0 48 48"><path d="M6 24 24 6h14a4 4 0 0 1 4 4v14L24 42a3 3 0 0 1-4.2 0L6 28.2a3 3 0 0 1 0-4.2Z" fill="#DD643F"/><path d="M6 24 24 6h7L10 27Z" fill="#fff" opacity=".18"/><circle cx="33.5" cy="14.5" r="3.2" fill="#fff"/><text x="21" y="30" fill="#fff" fontSize="9.5" fontWeight="800" fontFamily="Arial" transform="rotate(-45 21 30)">{percent}%</text></svg></span>
  <div><h2 id="offer-pop-title">{words.title}</h2><p>{words.message} <span>Terms apply.</span></p></div></div>
  <button type="button" className="offer-pop-claim" onClick={claim}>Claim</button>
 </div>,document.body)}
