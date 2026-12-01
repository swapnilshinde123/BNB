'use client';
import {useEffect,useState} from 'react';
import {createPortal} from 'react-dom';
import {X} from 'lucide-react';
import './offer-popup.css';
// First-stay coupon popup: shows every time a home is opened until the guest claims it. The % comes from the host's pricing.
export function OfferPopup({percent,homeId}:{percent:number;homeId:string}){
 const [open,setOpen]=useState(false),[mounted,setMounted]=useState(false);
 useEffect(()=>{setMounted(true);setOpen(false);if(percent<=0)return;const t=setTimeout(()=>setOpen(true),2500);return()=>clearTimeout(t)},[percent,homeId]);
 const close=()=>setOpen(false);
 const claim=()=>{try{localStorage.setItem('gomzo-offer-claimed','1')}catch{}window.dispatchEvent(new Event('gomzo-offer-claimed'));setOpen(false);document.querySelector('form.reservation')?.scrollIntoView({behavior:'smooth',block:'center'})};
 if(!mounted||!open)return null;
 return createPortal(<div className="offer-pop" role="dialog" aria-modal="false" aria-labelledby="offer-pop-title">
  <button type="button" className="offer-pop-x" aria-label="Close offer" onClick={close}><X size={20}/></button>
  <div className="offer-pop-body"><span className="offer-pop-tag" aria-hidden="true"><svg viewBox="0 0 48 48"><path d="M6 24 24 6h14a4 4 0 0 1 4 4v14L24 42a3 3 0 0 1-4.2 0L6 28.2a3 3 0 0 1 0-4.2Z" fill="#DD643F"/><path d="M6 24 24 6h7L10 27Z" fill="#fff" opacity=".18"/><circle cx="33.5" cy="14.5" r="3.2" fill="#fff"/><text x="21" y="30" fill="#fff" fontSize="9.5" fontWeight="800" fontFamily="Arial" transform="rotate(-45 21 30)">{percent}%</text></svg></span>
  <div><h2 id="offer-pop-title">Take {percent}% off your first stay</h2><p>Claim it and {percent}% comes off the nightly price of your first booking on Gomzo. <span>Terms apply.</span></p></div></div>
  <button type="button" className="offer-pop-claim" onClick={claim}>Claim</button>
 </div>,document.body)}
