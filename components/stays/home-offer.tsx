'use client';
import {useEffect,useState} from 'react';
import {createPortal} from 'react-dom';
import {X} from 'lucide-react';
import './home-offer.css';
// Homepage first-stay offer: a centred card shown once per visit until the guest claims it.
export function HomeOffer({percent,varies}:{percent:number;varies:boolean}){
 const [open,setOpen]=useState(false);
 useEffect(()=>{
  if(percent<=0)return;
  try{if(localStorage.getItem('gomzo-offer-claimed')==='1'||sessionStorage.getItem('gomzo-home-offer-seen')==='1')return}catch{}
  const t=setTimeout(()=>{setOpen(true);try{sessionStorage.setItem('gomzo-home-offer-seen','1')}catch{}},2500);return()=>clearTimeout(t);
 },[percent]);
 useEffect(()=>{if(!open)return;const k=(e:KeyboardEvent)=>{if(e.key==='Escape')setOpen(false)};addEventListener('keydown',k);return()=>removeEventListener('keydown',k)},[open]);
 const claim=()=>{try{localStorage.setItem('gomzo-offer-claimed','1')}catch{}window.dispatchEvent(new Event('gomzo-offer-claimed'));setOpen(false);document.getElementById('stays')?.scrollIntoView({behavior:'smooth',block:'start'})};
 if(!open)return null;
 const pct=(varies?'up to ':'')+percent+'%';
 return createPortal(<div className="home-offer-backdrop" onClick={e=>{if(e.target===e.currentTarget)setOpen(false)}}>
  <div className="home-offer" role="dialog" aria-modal="true" aria-labelledby="home-offer-title">
   <button type="button" className="home-offer-x" aria-label="Close offer" onClick={()=>setOpen(false)}><X size={20}/></button>
   <div className="home-offer-art" aria-hidden="true"><svg viewBox="0 0 420 300">
    <defs><linearGradient id="hoDeck" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#E7C79E"/><stop offset="1" stopColor="#C99A67"/></linearGradient><linearGradient id="hoWall" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#FFF6E8"/><stop offset="1" stopColor="#F1E2C9"/></linearGradient><linearGradient id="hoPool" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#9FE0E4"/><stop offset="1" stopColor="#4FB6C2"/></linearGradient></defs>
    <ellipse cx="214" cy="262" rx="160" ry="22" fill="#2b3d33" opacity=".12"/>
    <path d="M60 205 210 140 360 205 210 270Z" fill="url(#hoDeck)"/><path d="M60 205v14l150 65v-14Z" fill="#B5844F"/><path d="M360 205v14l-150 65v-14Z" fill="#A27443"/>
    <g stroke="#B88A58" strokeWidth="1" opacity=".55"><path d="M90 192 240 257M120 179 270 244M150 166 300 231M180 153 330 218"/></g>
    <path d="M92 214 140 193 186 213 138 234Z" fill="url(#hoPool)"/><path d="M106 214 140 199 172 213" stroke="#fff" strokeWidth="2" fill="none" opacity=".7"/>
    <path d="M210 92 300 131v66l-90-39Z" fill="url(#hoWall)"/><path d="M210 92 150 118v66l60-26Z" fill="#E8D5B5"/>
    <path d="M150 118 210 92 300 131 240 157Z" fill="#E9DCC6"/><path d="M240 157v66l60-26v-66Z" fill="#F6EAD6"/><path d="M150 184 240 223v-66l-90-39Z" fill="#FFF3E2"/>
    <path d="M232 170 262 183v28l-30-13Z" fill="#2b3d33"/><path d="M234 173 260 184v10l-26-11Z" fill="#F7C96B" opacity=".85"/>
    <path d="M168 150 198 163v22l-30-13Z" fill="#8FB7C4"/><path d="M270 168l18-8v20l-18 8Z" fill="#8FB7C4"/>
    <path d="M140 122 210 70 312 130 240 164Z" fill="#DD643F"/><path d="M140 122 210 70 213 74 146 124Z" fill="#F08A64"/><path d="M240 164 312 130 312 138 240 172Z" fill="#B84E2F"/><path d="M140 122 240 164 240 172 140 130Z" fill="#C7562F"/>
    <path d="M196 92h14v-22l-14 6Z" fill="#2b3d33"/><circle cx="246" cy="124" r="10" fill="#FFF3E2"/><path d="M241 124h10M246 119v10" stroke="#2b3d33" strokeWidth="2.4"/>
    <g transform="translate(318 150)"><path d="M0 70V8" stroke="#7a5a3a" strokeWidth="4"/><path d="M0 10c-18-12-34-6-40 4 14-6 26-4 40-4Zm0 0c16-14 34-10 42 0-14-4-28-4-42 0Zm0 0c-6-16-2-30 8-38-2 14-4 26-8 38Zm0 0c-14 2-24 14-26 26 8-12 16-20 26-26Zm0 0c12 4 22 14 24 26-8-10-16-18-24-26Z" fill="#3f6b4a"/></g>
    <g transform="translate(270 236)"><rect x="0" y="0" width="34" height="8" rx="3" fill="#fff" transform="skewY(-24)"/><rect x="12" y="8" width="28" height="7" rx="3" fill="#fff" transform="skewY(-24)"/></g>
    <circle cx="96" cy="190" r="9" fill="#5f8a5f"/><circle cx="104" cy="184" r="7" fill="#79a374"/><circle cx="356" cy="58" r="16" fill="#FFE3B0" opacity=".9"/>
    <g fill="#fff" opacity=".85"><ellipse cx="78" cy="62" rx="26" ry="8"/><ellipse cx="96" cy="56" rx="16" ry="9"/></g>
   </svg></div>
   <div className="home-offer-copy"><h2 id="home-offer-title">Take {pct} off your first stay</h2><p>A little welcome from Gomzo. Claim it now and {pct} comes off the nightly price of your first booking. <span>Terms apply.</span></p></div>
   <button type="button" className="home-offer-claim" onClick={claim}>Claim now</button>
  </div>
 </div>,document.body);
}
