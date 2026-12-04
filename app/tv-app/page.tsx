'use client';
import {useEffect,useState} from 'react';
import {QRCodeSVG} from 'qrcode.react';
import {Download,Tv,MonitorSmartphone,ArrowRight,Check,Smartphone} from 'lucide-react';
import {TV_BRANDS,TV_GUIDES,APP_URL,SHORT_APP,SCREEN_URL,MIN_ANDROID} from '@/lib/tv-guides';
import {detectDevice,type Detected} from '@/lib/tv-detect';
import './tv-app.css';

// gomzo.co/tv-app: detects the TV it is opened on and offers the right download, or lets the host pick the TV by hand.
export default function TvAppPage(){
 const [found,setFound]=useState<Detected|null>(null),[mode,setMode]=useState<'auto'|'manual'>('auto'),[brand,setBrand]=useState(''),[model,setModel]=useState('');
 useEffect(()=>{const d=detectDevice(navigator.userAgent);setFound(d);if(d.kind==='tv'&&d.brand){setBrand(d.brand);setModel(d.model||'')}else setMode('manual')},[]);
 const b=TV_BRANDS.find(x=>x.id===brand),m=b?.models.find(x=>x.id===model),platform=mode==='auto'&&found?.kind==='tv'?found.platform:m?.platform,guide=platform?TV_GUIDES[platform]:null;
 const onTv=found?.kind==='tv';
 return <div className="tva">
  <header className="tva-top"><a href="https://www.gomzo.co" aria-label="Gomzo home"><img src="/brand/gomzo-wordmark.png" alt="Gomzo" width={150} height={39}/></a></header>
  <main className="tva-main">
   <section className="tva-hero"><span className="tva-eyebrow">GOMZO TV</span><h1>Welcome your guests <em>on the big screen.</em></h1><p>Guest name, stay dates, a Wi-Fi QR code and house rules on the TV, and as the TV’s screensaver.</p></section>
   {found&&<section className="tva-card">
    <div className="tva-tabs" role="tablist"><button role="tab" aria-selected={mode==='auto'} onClick={()=>setMode('auto')}><MonitorSmartphone size={18}/>This device</button><button role="tab" aria-selected={mode==='manual'} onClick={()=>setMode('manual')}><Tv size={18}/>Choose my TV</button></div>
    {mode==='auto'?(onTv?<div className="tva-detect ok"><Check size={22}/><div><b>This looks like {found.label}</b><small>We picked the right steps for it. Not right? Use “Choose my TV”.</small></div></div>
     :<div className="tva-detect"><Smartphone size={22}/><div><b>You’re on {found.label}, not a TV</b><small>Open <b>{SHORT_APP.replace('tvapp','tv-app')}</b> on the TV itself, or choose your TV below to see its steps.</small><button className="tva-btn ghost" onClick={()=>setMode('manual')}>Choose my TV <ArrowRight size={16}/></button></div></div>)
    :<div className="tva-pick"><label>TV brand<select value={brand} onChange={e=>{setBrand(e.target.value);setModel(TV_BRANDS.find(x=>x.id===e.target.value)?.models[0]?.id||'')}}><option value="">Choose brand</option>{TV_BRANDS.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>{b&&<label>Model / type<select value={model} onChange={e=>setModel(e.target.value)}>{b.models.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>}</div>}
    {guide&&(mode==='manual'||onTv)&&<div className="tva-guide">
     <span className={'tva-badge '+(guide.app?'app':'web')}>{guide.app?'Gomzo TV app works here · '+MIN_ANDROID:'Browser only: this TV can’t install Android apps'}</span>
     {guide.app?<div className="tva-download"><a className="tva-btn" href={APP_URL} download autoFocus={onTv}><Download size={20}/>Download Gomzo TV app</a>{!onTv&&<div className="tva-qr"><QRCodeSVG value={APP_URL} size={110} level="M"/><small>Or type <b>{SHORT_APP}</b> in the Downloader app on the TV</small></div>}</div>
     :<div className="tva-download"><a className="tva-btn" href={'https://'+SCREEN_URL} autoFocus={onTv}><Tv size={20}/>Open the welcome screen</a><small className="tva-muted">Address for the TV browser: <b>{SCREEN_URL}</b></small></div>}
     <h2>{guide.title}</h2><ol>{guide.steps.map(x=><li key={x}>{x}</li>)}</ol>
     <h2>Screensaver</h2><ul>{guide.screensaver.map(x=><li key={x}>{x}</li>)}</ul>{guide.note&&<p className="tva-muted">{guide.note}</p>}
    </div>}
   </section>}
  </main>
  <footer className="tva-foot">Host on Gomzo? Connect the TV from <a href="https://admin.gomzo.co/host?section=tv">your host panel → TV screen</a>.</footer>
 </div>
}
