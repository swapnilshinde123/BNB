'use client';
import {useEffect,useState} from 'react';
import {Copy,Check,KeyRound,RefreshCw,ExternalLink,MailCheck} from 'lucide-react';
import {AIRBNB_SYNC_MANIFEST,airbnbSyncScript} from '@/lib/airbnb-sync-script';

type KeyInfo={created_at:number;last_used_at:number|null;last_count:number}|null;
const when=(t:number)=>{const m=Math.round((Date.now()-t)/60000);return m<2?'just now':m<60?`${m} min ago`:m<1440?`${Math.round(m/60)} h ago`:`${Math.round(m/1440)} days ago`};

// Host card: turns on automatic Airbnb guest names. Airbnb's calendar never includes names, but Airbnb emails the host
// "Reservation confirmed - <name> arrives <date>". A tiny script in the host's own Gmail forwards just the first name.
export function AirbnbSync(){
 const [info,setInfo]=useState<KeyInfo|undefined>(undefined),[key,setKey]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[copied,setCopied]=useState('');
 useEffect(()=>{fetch('/api/tv/sync-key',{cache:'no-store'}).then(r=>r.json()).then((d:any)=>setInfo(d.key||null)).catch(()=>setInfo(null))},[]);
 async function create(){setBusy(true);setError('');try{const r=await fetch('/api/tv/sync-key',{method:'POST'}),d:any=await r.json();if(!r.ok)throw Error(d.error);setKey(d.key);setInfo({created_at:d.created_at,last_used_at:null,last_count:0})}catch(e){setError(e instanceof Error?e.message:'Please try again.')}finally{setBusy(false)}}
 async function copy(id:string,text:string){try{await navigator.clipboard.writeText(text);setCopied(id);setTimeout(()=>setCopied(''),2000)}catch{setError('Copy did not work. Select the text and copy it by hand.')}}
 const script=key?airbnbSyncScript(key,typeof location==='undefined'?undefined:location.origin.replace('://admin.','://www.')):'';
 return <section className="panel tv-sync"><h3><MailCheck size={18}/>Airbnb guest names, automatically</h3>
  <p className="muted">Airbnb’s calendar never shares names, but Airbnb emails you “Reservation confirmed – <i>name</i> arrives …”. A small script in <b>your own Gmail</b> reads only those emails and sends Gomzo the guest’s first name, booking code and check-in date. Takes 2 minutes, once.</p>
  {info===undefined?<p className="muted">Checking…</p>:info&&!key?<div className="tv-sync-status"><KeyRound size={16}/><span>{info.last_used_at?<>On · last checked {when(info.last_used_at)} · {info.last_count} name{info.last_count===1?'':'s'} updated</>:<>Key created {when(info.created_at)}. Waiting for the script’s first run.</>}</span></div>:null}
  {!key&&<button className={info?'outline':'primary'} disabled={busy} onClick={create}>{info?<><RefreshCw size={16}/>Get the script again (new key)</>:<><KeyRound size={16}/>Turn on Airbnb guest names</>}</button>}
  {info&&!key&&<small className="muted">A new key stops the old script. Paste the new one in its place.</small>}
  {error&&<p className="error" role="alert">{error}</p>}
  {key&&<ol className="tv-steps tv-sync-steps">
   <li>Open <a href="https://script.google.com/home/projects/create" target="_blank" rel="noreferrer">script.google.com <ExternalLink size={12}/></a> signed in with the Gmail that gets your <b>Airbnb emails</b>.</li>
   <li>Delete what is there, paste this script, and press Save.<button className="outline" onClick={()=>copy('code',script)}>{copied==='code'?<Check size={15}/>:<Copy size={15}/>}{copied==='code'?'Copied':'Copy script'}</button><textarea readOnly rows={4} value={script} onFocus={e=>e.currentTarget.select()}/></li>
   <li>Left menu ⚙ <b>Project Settings</b> → tick “Show appsscript.json”. Open that file, replace everything with this, and Save. It keeps Gmail access read-only.<button className="outline" onClick={()=>copy('manifest',AIRBNB_SYNC_MANIFEST)}>{copied==='manifest'?<Check size={15}/>:<Copy size={15}/>}{copied==='manifest'?'Copied':'Copy settings'}</button></li>
   <li>Back in Code.gs, choose <b>setup</b> at the top and press <b>Run</b>. Allow access (Advanced → Go to project, since it’s your own script). Names appear here and on the TV within a minute, then it checks every 30 minutes.</li>
  </ol>}
  {key&&<small className="muted">This key is shown once. Keep the script private: it can only add guest first names to your own homes.</small>}
 </section>;
}
