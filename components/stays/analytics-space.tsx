'use client';
import {useCallback,useEffect,useState} from 'react';
import {GoogleSignIn} from './google-signin';
import {Accounts} from './accounts';
import {InvestorSpace} from './investor-space';

/** admin.gomzo.co/analitic: hosts and the super admin get the workspace, investors get their own read-only page. */
export function AnalyticsSpace(){
 const [auth,setAuth]=useState<any>(null),[failed,setFailed]=useState(false);
 const load=useCallback(async()=>{setFailed(false);try{const r=await fetch('/api/status',{cache:'no-store'});if(!r.ok)throw new Error();setAuth(await r.json())}catch{setFailed(true)}},[]);
 useEffect(()=>{void load()},[load]);
 if(auth?.user)return auth.admin?<Accounts view="manage"/>:<InvestorSpace/>;
 return <div className="host-shell investor-page"><header className="ac-top"><a href="https://www.gomzo.co" aria-label="Gomzo home"><img src="/brand/gomzo-wordmark.png" alt="Gomzo" width={150} height={39}/></a></header><main className="host-layout ac-investor-main">{failed?<div className="panel ac-signin"><h1>This page did not load</h1><p>Check your internet connection and try again.</p><button type="button" className="primary" onClick={()=>void load()}>Try again</button></div>:!auth?<p role="status" className="ac-muted">Opening analytics…</p>:<div className="panel ac-signin"><h1>Property analytics</h1><p>Income, expenses and investors for every property. Sign in with your Gomzo host or investor account.</p><GoogleSignIn clientId={auth.googleClientId} returnTo="/analitic"/></div>}</main></div>
}
