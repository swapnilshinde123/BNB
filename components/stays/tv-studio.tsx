'use client';
import {useEffect,useMemo,useState} from 'react';
import {Tv,Wifi,ListChecks,Palette,Plus,Trash2,Save,MonitorSmartphone,UserRound,ExternalLink,Download} from 'lucide-react';
import {FancySelect} from './controls';
import {QRCodeSVG} from 'qrcode.react';
import {FluidPreview} from './tv-welcome';
import {AirbnbSync} from './tv-airbnb-sync';
import {COLOR_SETS,LAYOUTS,type ScreenPayload,type TvSettings} from '@/lib/tv-themes';
import {TV_BRANDS,TV_GUIDES,MIN_ANDROID,apkFor} from '@/lib/tv-guides';
import './tv-studio.css';

type Device={id:string;name:string;last_seen_at:number|null;created_at:number};
type Stay={checkIn:string;checkOut:string;guestName:string|null;source:string;blocked?:boolean};
const fmt=(d:string)=>new Date(d+'T00:00:00Z').toLocaleDateString('en-IN',{day:'numeric',month:'short',timeZone:'UTC'});
const ago=(t:number|null)=>{if(!t)return 'Not connected yet';const m=Math.round((Date.now()-t)/60000);return m<2?'Online now':m<60?`Seen ${m} min ago`:m<1440?`Seen ${Math.round(m/60)} h ago`:`Seen ${Math.round(m/1440)} days ago`};
const lines=(v:string)=>v.split('\n').map(x=>x.trim()).filter(Boolean);

// Host section: set up the welcome screen that runs on the TV in each home, preview it, and connect TVs by code.
export function TvStudio({homes}:{homes:{id:string;name:string;area:string}[]}){
 const [property,setProperty]=useState(homes[0]?.id||''),[settings,setSettings]=useState<TvSettings|null>(null),[preview,setPreview]=useState<ScreenPayload|null>(null),[devices,setDevices]=useState<Device[]>([]),[stays,setStays]=useState<Stay[]>([]);
 const [rules,setRules]=useState(''),[steps,setSteps]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[code,setCode]=useState(''),[tvName,setTvName]=useState('Living room TV'),[names,setNames]=useState<Record<string,string>>({});
 const [brand,setBrand]=useState(''),[model,setModel]=useState('');const brandInfo=TV_BRANDS.find(b=>b.id===brand),modelInfo=brandInfo?.models.find(m=>m.id===model),guide=modelInfo?TV_GUIDES[modelInfo.platform]:null,apk=apkFor(modelInfo?.platform);
 useEffect(()=>{if(modelInfo)setTvName(brandInfo!.name.split(' /')[0]+' TV')},[model]);
 useEffect(()=>{if(!property&&homes[0])setProperty(homes[0].id)},[homes,property]);
 async function load(id:string){setError('');setNotice('');setSettings(null);try{const r=await fetch('/api/tv?property='+encodeURIComponent(id),{cache:'no-store'}),d:any=await r.json();if(!r.ok)throw Error(d.error);setSettings(d.settings);setRules(d.settings.houseRules.join('\n'));setSteps(d.settings.checkoutSteps.join('\n'));setPreview(d.preview);setDevices(d.devices);setStays(d.stays);setNames({})}catch(e){setError(e instanceof Error?e.message:'Could not load the TV screen.')}}
 useEffect(()=>{if(property)void load(property)},[property]);
 const draft=useMemo<TvSettings|null>(()=>settings&&{...settings,houseRules:lines(rules),checkoutSteps:lines(steps)},[settings,rules,steps]);
 // The preview reflects unsaved edits straight away.
 const live=useMemo<ScreenPayload|null>(()=>{if(!preview||!draft)return preview;return {...preview,property:{...preview.property,tagline:draft.tagline,checkInTime:draft.checkInTime,checkOutTime:draft.checkOutTime,hostName:draft.hostName,hostWhatsapp:draft.hostWhatsapp||preview.property.hostWhatsapp,quietHours:draft.quietHours,houseRules:draft.houseRules,checkoutSteps:draft.checkoutSteps,colorSet:draft.colorSet,layout:draft.layout},wifi:draft.wifiSsid?{ssid:draft.wifiSsid,password:draft.wifiSecurity==='nopass'?'':draft.wifiPassword,qr:`WIFI:T:${draft.wifiSecurity};S:${draft.wifiSsid};P:${draft.wifiPassword};;`}:null,weather:draft.showWeather?preview.weather:null}},[preview,draft]);
 const set=<K extends keyof TvSettings>(k:K,v:TvSettings[K])=>setSettings(s=>s&&{...s,[k]:v});
 async function call(method:string,body:object){setBusy(true);setError('');setNotice('');try{const r=await fetch('/api/tv',{method,headers:{'Content-Type':'application/json'},body:JSON.stringify({property,...body})}),d:any=await r.json();if(!r.ok)throw Error(d.error);return d}catch(e){setError(e instanceof Error?e.message:'Please try again.');return null}finally{setBusy(false)}}
 async function save(){if(!draft)return;const d=await call('PUT',{settings:draft});if(d){setSettings(d.settings);setPreview(d.preview);setNotice('Saved. Connected TVs update within a minute.')}}
 async function pair(){const d=await call('POST',{code,name:tvName});if(d){setDevices(x=>[...x,d.device]);setCode('');setNotice(`${d.device.name} is connected. The TV switches to the welcome screen in a few seconds.`)}}
 async function remove(id:string){const d=await call('DELETE',{device:id});if(d)setDevices(x=>x.filter(t=>t.id!==id))}
 async function saveName(s:Stay){const d=await call('PUT',{guestName:{checkIn:s.checkIn,name:names[s.checkIn]??s.guestName??''}});if(d){setStays(d.stays);setPreview(d.preview);setNotice('Guest name saved.')}}
 if(!homes.length)return <section className="panel"><h2>TV screen</h2><p className="muted">Add a home first. Then you can set up its TV welcome screen here.</p></section>;
 return <div className="tv-studio">
  <section className="panel tv-head"><div><span className="eyebrow">GOMZO TV</span><h2>A welcome screen on every TV</h2><p>Guests see their name, stay dates, a Wi-Fi QR code, house rules and checkout steps the moment they switch on the TV.</p></div><label className="tv-home-pick"><span>Home</span><FancySelect aria-label="Home for TV screen" menuClassName="host-admin-select-menu" value={property} onChange={e=>setProperty(e.target.value)}>{homes.map(h=><option key={h.id} value={h.id}>{h.name} · {h.area}</option>)}</FancySelect></label></section>
  {error&&<p className="error" role="alert">{error}</p>}{notice&&<p className="property-notice" role="status">{notice}</p>}
  {!settings||!live?<section className="panel"><p className="muted">Loading the TV screen…</p></section>:<>
  <section className="panel tv-preview"><div className="tv-preview-top"><h3><MonitorSmartphone size={18}/>Live preview</h3><span>{live.stay?`Showing ${live.stay.guestName?live.stay.guestName.split(' ')[0]+'’s':'the current'} stay`:'No guest today, so the screen shows a general welcome'}</span></div><div className="tv-frame"><FluidPreview data={live}/></div></section>
  <div className="tv-grid">
   <section className="panel tv-form"><h3><Wifi size={18}/>Wi-Fi & contact</h3>
    <div className="tv-row"><label>Wi-Fi name<input value={settings.wifiSsid} maxLength={64} placeholder="e.g. CasaVisava_5G" onChange={e=>set('wifiSsid',e.target.value)}/></label><label>Password<input value={settings.wifiPassword} maxLength={64} disabled={settings.wifiSecurity==='nopass'} onChange={e=>set('wifiPassword',e.target.value)}/></label></div>
    <div className="tv-row"><label>Security<FancySelect aria-label="Wi-Fi security" menuClassName="host-admin-select-menu" value={settings.wifiSecurity} onChange={e=>set('wifiSecurity',e.target.value as TvSettings['wifiSecurity'])}><option value="WPA">WPA / WPA2</option><option value="WEP">WEP</option><option value="nopass">No password</option></FancySelect></label><label>Welcome line<input value={settings.tagline} maxLength={120} placeholder="Your little escape above the city" onChange={e=>set('tagline',e.target.value)}/></label></div>
    <div className="tv-row"><label>Host name on screen<input value={settings.hostName} maxLength={60} placeholder="e.g. Harsh" onChange={e=>set('hostName',e.target.value)}/></label><label>Host WhatsApp<input value={settings.hostWhatsapp} maxLength={20} placeholder="Uses the home’s WhatsApp if empty" onChange={e=>set('hostWhatsapp',e.target.value)}/></label></div>
    <div className="tv-row"><label>Check-in time<input type="time" value={settings.checkInTime} onChange={e=>set('checkInTime',e.target.value)}/></label><label>Check-out time<input type="time" value={settings.checkOutTime} onChange={e=>set('checkOutTime',e.target.value)}/></label></div>
    <h3><ListChecks size={18}/>Rules & checkout</h3>
    <label>Quiet hours<input value={settings.quietHours} maxLength={40} placeholder="10 PM – 7 AM" onChange={e=>set('quietHours',e.target.value)}/></label>
    <label>House rules <small>One per line, up to 8</small><textarea rows={4} value={rules} onChange={e=>setRules(e.target.value)}/></label>
    <label>Before you leave <small>Shown on checkout day, one per line</small><textarea rows={4} value={steps} onChange={e=>setSteps(e.target.value)}/></label>
    <h3><Palette size={18}/>Look</h3>
    <div className="tv-swatches" role="radiogroup" aria-label="Colours">{COLOR_SETS.map(c=><button type="button" key={c.id} role="radio" aria-checked={settings.colorSet===c.id} title={c.name} onClick={()=>set('colorSet',c.id)} style={{background:`linear-gradient(135deg,${c.bg} 55%,${c.accent} 55%)`}}><span>{c.name}</span></button>)}</div>
    <div className="tv-layouts" role="radiogroup" aria-label="Layout">{LAYOUTS.map(l=><button type="button" key={l.id} role="radio" aria-checked={settings.layout===l.id} onClick={()=>set('layout',l.id)}><b>{l.name}</b><small>{l.hint}</small></button>)}</div>
    <label className="tv-check"><input type="checkbox" checked={settings.showWeather} onChange={e=>set('showWeather',e.target.checked)}/>Show today’s weather and forecast</label>
    <button className="primary" disabled={busy} onClick={save}><Save size={17}/>{busy?'Saving…':'Save TV screen'}</button>
   </section>
   <div className="tv-side">
    <section className="panel tv-app"><h3><Download size={18}/>Set up the TV in this home</h3><p className="muted">Easiest: on the TV’s browser open <b>gomzo.co/tv-app</b>. It recognises the TV and shows the right download. Or choose the TV here:</p>
     <div className="tv-row"><label>TV brand<FancySelect aria-label="TV brand" menuClassName="host-admin-select-menu" value={brand} onChange={e=>{setBrand(e.target.value);const b=TV_BRANDS.find(x=>x.id===e.target.value);setModel(b?.models[0]?.id||'')}}><option value="">Choose brand</option>{TV_BRANDS.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</FancySelect></label>{brandInfo&&<label>Model / type<FancySelect aria-label="TV model" menuClassName="host-admin-select-menu" value={model} onChange={e=>setModel(e.target.value)}>{brandInfo.models.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</FancySelect></label>}</div>
     {guide&&modelInfo&&<div className="tv-guide"><div className={'tv-guide-badge '+(guide.app?'app':'web')}>{guide.app?'Gomzo TV app works on this TV · '+MIN_ANDROID:modelInfo.platform==='unsupported'?'Needs a streaming stick':'Browser only: this TV cannot install Android apps'}</div><h4>{guide.title}</h4>
      {guide.app&&<div className="tv-app-row"><QRCodeSVG value={apk.url} size={96} level="M"/><div><b>Download address for the TV</b><code>{apk.short}</code><a className="primary tv-download" href={apk.url} download onClick={()=>setTvName(brandInfo!.name+' TV')}><Download size={16}/>{modelInfo.platform==='aosp'?'Download Gomzo TV app (AOSP)':'Download Gomzo TV app'}</a><small>Or copy the APK to a pen drive and open it on the TV.</small></div></div>}
      <ol className="tv-steps">{guide.steps.map(x=><li key={x}>{x}</li>)}</ol>
      <h4>Screensaver</h4><ul className="tv-steps">{guide.screensaver.map(x=><li key={x}>{x}</li>)}</ul>{guide.note&&<p className="muted tv-tip">{guide.note}</p>}</div>}
    </section>
    <section className="panel"><h3><Tv size={18}/>Connect a TV</h3><ol className="tv-steps"><li>Open the <b>Gomzo TV</b> app, or go to <b>www.gomzo.co/tv</b> in the TV browser</li><li>A 6-letter code appears on the TV</li><li>Type it here and press Connect</li></ol>
     <div className="tv-row"><label>Code on the TV<input value={code} maxLength={7} placeholder="ABC234" className="tv-code" onChange={e=>setCode(e.target.value.toUpperCase())}/></label><label>TV name<input value={tvName} maxLength={40} onChange={e=>setTvName(e.target.value)}/></label></div>
     <button className="primary" disabled={busy||code.replace(/\W/g,'').length!==6} onClick={pair}><Plus size={17}/>Connect TV</button>
     <p className="muted tv-tip">Tip: on Android TV / Fire TV, a kiosk browser such as Fully Kiosk can open this page on start-up and keep the screen on. <a href="/tv" target="_blank" rel="noreferrer">Open the TV page <ExternalLink size={12}/></a></p>
     {devices.length>0&&<ul className="tv-devices">{devices.map(d=><li key={d.id}><Tv size={18}/><span><b>{d.name}</b><small className={d.last_seen_at&&Date.now()-d.last_seen_at<180000?'on':''}>{ago(d.last_seen_at)}</small></span><button className="text-button" disabled={busy} aria-label={'Disconnect '+d.name} onClick={()=>remove(d.id)}><Trash2 size={16}/></button></li>)}</ul>}
    </section>
    <section className="panel"><h3><UserRound size={18}/>Guest names & stays</h3><p className="muted">Gomzo bookings show the guest’s name on their own. For Airbnb, turn on the automatic sync below, or type a first name here.</p>
     {stays.length?<ul className="tv-stays">{stays.map(s=><li key={s.checkIn+s.source+(s.blocked?'b':'')} className={s.blocked&&!s.guestName?'blocked':''}><span><b>{fmt(s.checkIn)} → {fmt(s.checkOut)}</b><small>{s.blocked?`${s.source==='airbnb'?'Airbnb':s.source} · marked not available${s.guestName?'':'. Add a name if a guest is staying'}`:s.source==='airbnb'?'Airbnb':s.source}</small></span>{s.source==='Gomzo'||s.source==='Direct'?<em>{s.guestName}</em>:<span className="tv-name"><input aria-label={'Guest name for '+fmt(s.checkIn)} placeholder="First name" maxLength={40} value={names[s.checkIn]??s.guestName??''} onChange={e=>setNames(n=>({...n,[s.checkIn]:e.target.value}))}/><button className="outline" disabled={busy||(names[s.checkIn]??s.guestName??'')===(s.guestName??'')} onClick={()=>saveName(s)}>Save</button></span>}</li>)}</ul>:<p className="muted">No upcoming stays.</p>}
    </section>
    <AirbnbSync/>
   </div>
  </div></>}
 </div>;
}
