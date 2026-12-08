'use client';
import {useState} from 'react';
import {ArrowLeftRight} from 'lucide-react';

// Which Gomzo site this page is on, as seen in the browser (null on local previews).
export function currentSite():'guest'|'admin'|null{
 if(typeof window==='undefined')return null;
 const h=window.location.hostname;
 if(h==='admin.gomzo.co'||h==='aangan-stays-admin.aangan-pune.workers.dev')return 'admin';
 if(h==='www.gomzo.co'||h==='gomzo.co'||h==='aangan-stays.aangan-pune.workers.dev')return 'guest';
 return null;
}

// Signs the same person in on the other Gomzo site (guest ↔ admin) with a one-time link, then goes there.
export async function switchSite(path?:string){
 const r=await fetch('/api/auth/switch',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({path:path||'/'})});
 const d=await r.json().catch(()=>({})) as {url?:string;error?:string};
 if(!r.ok||!d.url)throw new Error(d.error||'Could not switch. Please try again.');
 window.location.assign(d.url);
}

/** "Switch to admin" / "Switch to guest site" button; renders nothing where switching isn't possible. */
export function SiteSwitchButton({to,className,children}:{to:'guest'|'admin';className?:string;children?:React.ReactNode}){
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const here=currentSite();
 if(!here||here===to)return null;
 return <><button type="button" className={className} disabled={busy} onClick={async()=>{setBusy(true);setError('');try{await switchSite('/')}catch(e){setError(e instanceof Error?e.message:'Could not switch.');setBusy(false)}}}>
  {children||<><ArrowLeftRight size={16} aria-hidden="true"/><span>{busy?'Switching…':to==='admin'?'Switch to admin':'Switch to guest site'}</span></>}
 </button>{error&&<small className="site-switch-error" role="alert">{error}</small>}</>;
}
