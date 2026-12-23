'use client';
import {useCallback,useEffect,useState} from 'react';
import {LogOut} from 'lucide-react';
import {GoogleSignIn} from './google-signin';
import {Accounts} from './accounts';

type Home={id:string;name:string;area:string;image?:string};
type Info={homes:Home[];invites:{share:number;home:Home}[];open:Home[];requests:{id:string;home:string}[]};
/** The page investors open: accept invitations from their host and read the accounts of their own properties. */
export function InvestorSpace(){
 const [auth,setAuth]=useState<any>(null),[info,setInfo]=useState<Info|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[version,setVersion]=useState(0);
 const load=useCallback(async()=>{try{const a:any=await (await fetch('/api/status',{cache:'no-store'})).json();setAuth(a);if(!a.user)return;const r=await fetch('/api/accounts?view=investor',{cache:'no-store'}),d:any=await r.json();if(!r.ok)throw new Error(d.error);setInfo(d);setError('')}catch(e){setError(e instanceof Error&&e.message?e.message:'Could not load this page.')}},[]);
 useEffect(()=>{void load()},[load]);
 async function act(body:object,done?:string){setBusy(true);setError('');try{const r=await fetch('/api/accounts',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}),d:any=await r.json();if(!r.ok)throw new Error(d.error);await load();setVersion(v=>v+1);return true}catch(e){setError(e instanceof Error?e.message:'Please try again.');return false}finally{setBusy(false)}}
 const [open,setOpen]=useState(false);
 // Once they have accepted, investors work in the same accounts workspace as their host.
 if(info&&info.homes.length&&(open||!info.invites.length))return <Accounts key={version} view="manage"/>;
 return <div className="host-shell investor-page"><header className="ac-top"><a href="https://www.gomzo.co" aria-label="Gomzo home"><img src="/brand/gomzo-wordmark.png" alt="Gomzo" width={150} height={39}/></a>{auth?.user&&<span><b>{auth.user.name}</b><a className="outline" href="/api/auth/google/logout?return_to=%2Finvestor"><LogOut size={15}/>Sign out</a></span>}</header>
  <main className="host-layout ac-investor-main">
   {error&&<p className="error" role="alert">{error} {!info&&<button type="button" className="text-button" onClick={()=>void load()}>Try again</button>}</p>}
   {!auth?<p role="status" className="ac-muted">Opening your accounts…</p>:!auth.user?<div className="panel ac-signin"><h1>Your property accounts</h1><p>Sign in with the Google account your host invited to see income, expenses and your share.</p><GoogleSignIn clientId={auth.googleClientId} returnTo="/investor"/><p className="ac-muted">Do you own a home? <a href="/list-your-property">Ask to list it on Gomzo</a></p></div>:info&&<>
    <h1>Your property accounts</h1>
    {info.invites.map(i=><section className="panel ac-invite" key={i.home.id}><div><h2>{i.home.name}</h2><p>You’re invited as an investor with a {+(i.share/100).toFixed(2)}% share. {i.home.area}.</p></div><div className="ac-buttons"><button type="button" className="outline" disabled={busy} onClick={()=>void act({action:'invite.answer',propertyId:i.home.id,accept:false})}>Decline</button><button type="button" className="primary" disabled={busy} onClick={()=>void act({action:'invite.answer',propertyId:i.home.id,accept:true})}>Accept invitation</button></div></section>)}
    {info.homes.length>0&&<button type="button" className="primary" onClick={()=>setOpen(true)}>Open my property accounts</button>}
    {!info.homes.length&&!info.invites.length&&<section className="panel ac-request"><h2>No invitation yet</h2><p className="ac-muted">Only the host can give you access. Ask them to invite <b>{auth.user.email}</b> from Gomzo Analytics. The invitation will show here, and you also get an email.</p></section>}
   </>}
  </main></div>
}
