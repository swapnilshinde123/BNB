'use client';
import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {Share,SquarePlus,X} from 'lucide-react';
import './install-prompt.css';

// "Install Gomzo" card for the guest site on phones: Gomzo on the home screen like an app (no app store).
// Shown up to 5 times a day until it is installed; "Not now" hides it for 3 hours. Never shown inside the installed app.
type InstallEvent=Event&{prompt:()=>Promise<void>;userChoice:Promise<{outcome:'accepted'|'dismissed'}>};
const DISMISS_KEY='gomzo-install-dismissed-at',INSTALLED_KEY='gomzo-installed',COUNT_KEY='gomzo-install-shown',GAP=3*3600000,PER_DAY=5;
const today=()=>new Date().toDateString();
function shownToday(){try{const v=JSON.parse(localStorage.getItem(COUNT_KEY)||'{}');return v.day===today()?Number(v.n)||0:0}catch{return 0}}
function countShow(){try{localStorage.setItem(COUNT_KEY,JSON.stringify({day:today(),n:shownToday()+1}))}catch{}}

// Phones and tablets only: no install card on desktop / laptop browsers.
function mobileDevice(){if(typeof navigator==='undefined')return false;const ua=navigator.userAgent;return /Android|iPhone|iPad|iPod|Mobile/i.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)}
function standalone(){return typeof window!=='undefined'&&(matchMedia('(display-mode: standalone)').matches||(navigator as any).standalone===true)}
function snoozed(){try{if(localStorage.getItem(INSTALLED_KEY)==='1')return true;return Date.now()-Number(localStorage.getItem(DISMISS_KEY)||0)<GAP||shownToday()>=PER_DAY}catch{return false}}
// iPhone / iPad Safari can't install from a button: show the two Share-menu steps instead.
function iosSafari(){if(typeof navigator==='undefined')return false;const ua=navigator.userAgent,ios=/iPhone|iPad|iPod/.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);return ios&&/Safari/.test(ua)&&!/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua)}

export function InstallPrompt(){
 const [mode,setMode]=useState<null|'button'|'ios'>(null);
 const [show,setShow]=useState(false);
 const deferred=useRef<InstallEvent|null>(null);

 useEffect(()=>{
  if(standalone()||!mobileDevice())return;
  const onPrompt=(e:Event)=>{e.preventDefault();deferred.current=e as InstallEvent;if(!snoozed())setMode('button')};
  const onInstalled=()=>{try{localStorage.setItem(INSTALLED_KEY,'1')}catch{}deferred.current=null;setShow(false);setMode(null)};
  addEventListener('beforeinstallprompt',onPrompt);
  addEventListener('appinstalled',onInstalled);
  if(iosSafari()&&!snoozed())setMode('ios');
  return()=>{removeEventListener('beforeinstallprompt',onPrompt);removeEventListener('appinstalled',onInstalled)};
 },[]);

 // Appear a few seconds in, and only once the first-stay offer (if any) has been closed.
 useEffect(()=>{
  if(!mode||show)return;
  const start=Date.now();
  const t=setInterval(()=>{if(Date.now()-start>=5000&&!document.querySelector('.home-offer-backdrop')){clearInterval(t);if(snoozed())return;countShow();setShow(true)}},700);
  return()=>clearInterval(t);
 },[mode,show]);

 const later=()=>{try{localStorage.setItem(DISMISS_KEY,String(Date.now()))}catch{}setShow(false)};
 const install=async()=>{
  const e=deferred.current;if(!e){later();return}
  try{await e.prompt();const {outcome}=await e.userChoice;deferred.current=null;if(outcome==='accepted'){try{localStorage.setItem(INSTALLED_KEY,'1')}catch{}setShow(false);setMode(null)}else later()}catch{later()}
 };

 if(!show||!mode)return null;
 return createPortal(<div className="install-card" role="dialog" aria-labelledby="install-title" aria-describedby="install-text">
  <button type="button" className="install-x" aria-label="Not now" onClick={later}><X size={18}/></button>
  <div className="install-top">
   <img src="/brand/favicon-192.png?v=gomzo-g3" alt="" width={52} height={52}/>
   <div><h2 id="install-title">Get the Gomzo app</h2><p id="install-text">{mode==='ios'?'Add Gomzo to your Home Screen. It opens like an app, with no App Store needed.':'Add Gomzo to your home screen. It opens like an app, faster, with no app store needed.'}</p></div>
  </div>
  {mode==='ios'?<ol className="install-steps">
   <li><span><Share size={16}/></span>Tap <b>Share</b> in Safari’s toolbar</li>
   <li><span><SquarePlus size={16}/></span>Choose <b>Add to Home Screen</b></li>
  </ol>:null}
  <div className="install-actions">
   <button type="button" className="install-later" onClick={later}>Not now</button>
   {mode==='button'?<button type="button" className="install-go" onClick={install}>Install</button>:<button type="button" className="install-go" onClick={later}>Got it</button>}
  </div>
 </div>,document.body);
}
