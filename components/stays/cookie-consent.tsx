'use client';
import {useEffect,useState} from 'react';
import {createPortal} from 'react-dom';
import './cookie-consent.css';
const KEY='gomzo-cookie-consent';
function syncMetrics(value:string){
  const enabled=value==='accepted' && navigator.doNotTrack!=='1' && (window as any).doNotTrack!=='1';
  document.cookie='gomzo_metrics=yes; Path=/; SameSite=None; Secure; Max-Age='+(enabled?2592000:0);
}
// Asks once before analytics cookies are used. Necessary sign-in cookies need no consent.
export function CookieConsent({privateHost}:{privateHost:boolean}){
 const [open,setOpen]=useState(false),[host,setHost]=useState<HTMLElement|null>(null);
 // Own container: the splash script edits <body>, so React must not render straight into it.
 useEffect(()=>{const el=document.createElement('div');el.id='gomzo-cookie-root';document.body.appendChild(el);setHost(el);return()=>{el.remove()}},[]);
 useEffect(()=>{
  if(privateHost||/^\/(tv|tvapp|tvlite|tvscreen|tv-app)(\/|$)/.test(location.pathname))return;
  let saved='';try{saved=localStorage.getItem(KEY)||''}catch{}
  syncMetrics(saved);if(!saved){const t=setTimeout(()=>setOpen(true),1200);return()=>clearTimeout(t)}
 },[privateHost]);
 useEffect(()=>{const show=()=>setOpen(true);window.addEventListener('gomzo-cookie-settings',show);return()=>window.removeEventListener('gomzo-cookie-settings',show)},[]);
 if(!open||privateHost||!host)return null;
 const choose=(v:'accepted'|'declined')=>{try{localStorage.setItem(KEY,v);syncMetrics(v)}catch{};setOpen(false);if(v==='declined')(window as any)['ga-disable-G-DTHV6T81QK']=true;window.dispatchEvent(new Event('gomzo-cookie-consent'))};
 return createPortal(<div className="cookie-note" role="dialog" aria-live="polite" aria-label="Cookie choice">
  <p><b>A quick cookie check</b>We use necessary cookies to keep you signed in. With your OK, we also use Google Analytics and count page views, clicks, sign-ups and logins by approximate city and, in Pune, postal area when available. <a href="/privacy">Privacy</a></p>
  <div><button type="button" className="outline" onClick={()=>choose('declined')}>Only necessary</button><button type="button" className="primary" onClick={()=>choose('accepted')}>Accept</button></div>
 </div>,host);
}
