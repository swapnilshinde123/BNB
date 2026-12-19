'use client';
import {useEffect,useRef,useState} from 'react';
import {AlertCircle,X} from 'lucide-react';
import './error-spotlight.css';

// Whenever an error message appears anywhere on the page (role="alert" or .error), scroll it into view,
// make it shake once, and show the same message as a popup at the top that leads back to it.
const SELECTOR='[role="alert"],.error,.upi-error';
function flash(el:Element){el.classList.remove('gz-error-flash');void (el as HTMLElement).offsetWidth;el.classList.add('gz-error-flash');setTimeout(()=>el.classList.remove('gz-error-flash'),1600)}
export function ErrorSpotlight(){
 const [toast,setToast]=useState<{text:string;el:Element}|null>(null);
 const seen=useRef(new WeakMap<Element,string>());
 const timer=useRef<ReturnType<typeof setTimeout>>(undefined);
 const current=useRef<Element|null>(null);
 useEffect(()=>{
  const check=()=>{
   // The message it points to is gone (fixed, or the next step opened): drop the popup too.
   if(current.current&&(!document.contains(current.current)||!(current.current.textContent||'').trim())){current.current=null;setToast(null)}
   const found=[...document.querySelectorAll(SELECTOR)].filter(el=>{const t=(el.textContent||'').trim();if(!t||(el as HTMLElement).offsetParent===null&&getComputedStyle(el).position!=='fixed')return false;if(seen.current.get(el)===t)return false;seen.current.set(el,t);return !el.closest('.gz-error-toast')});
   const el=found[0];if(!el)return;
   const r=el.getBoundingClientRect();
   if(r.top<70||r.bottom>window.innerHeight-90)el.scrollIntoView({behavior:'smooth',block:'center'});
   flash(el);
   current.current=el;setToast({text:(el.textContent||'').trim().slice(0,220),el});
   clearTimeout(timer.current);timer.current=setTimeout(()=>setToast(null),5000);
  };
  let frame=0;const observer=new MutationObserver(()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(check)});
  observer.observe(document.body,{childList:true,subtree:true,characterData:true});
  return()=>{observer.disconnect();cancelAnimationFrame(frame);clearTimeout(timer.current)};
 },[]);
 if(!toast)return null;
 return <div className="gz-error-toast" role="status">
  <button type="button" className="gz-error-go" onClick={()=>{toast.el.scrollIntoView({behavior:'smooth',block:'center'});flash(toast.el)}}><AlertCircle size={18} aria-hidden="true"/><span>{toast.text}</span></button>
  <button type="button" className="gz-error-x" aria-label="Close message" onClick={()=>setToast(null)}><X size={16}/></button>
 </div>;
}

/** Scroll to a form field that still needs filling, focus it and make it shake once. */
export function spotlight(el:Element|null){
 if(!el)return;el.scrollIntoView({behavior:'smooth',block:'center'});
 flash(el);
 const focusable=el.matches('input,select,textarea,button')?el:el.querySelector('input,select,textarea,button');
 setTimeout(()=>(focusable as HTMLElement|null)?.focus({preventScroll:true}),350);
}
