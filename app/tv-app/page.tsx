import {headers} from 'next/headers';
import {QRCodeSVG} from '@/components/stays/qr-client';
import {Download,Tv,MonitorSmartphone,Check,Smartphone} from 'lucide-react';
import {TV_BRANDS,TV_GUIDES,SCREEN_URL,MIN_ANDROID,apkFor} from '@/lib/tv-guides';
import {detectDevice} from '@/lib/tv-detect';
import './tv-app.css';

// gomzo.co/tv-app: rendered on the server so slow TV browsers see it at once, without waiting for any JavaScript.
// Detects the TV it is opened on and offers the right download; ?mode=manual&brand=&model= lets the host pick the TV.
type Props={searchParams:Promise<Record<string,string|undefined>>};
export default async function TvAppPage({searchParams}:Props){
 const q=await searchParams,found=detectDevice((await headers()).get('user-agent')||''),onTv=found.kind==='tv';
 const mode=q.mode==='manual'||!onTv?'manual':'auto';
 const brand=mode==='auto'?found.brand||'':q.brand||'',b=TV_BRANDS.find(x=>x.id===brand);
 const model=mode==='auto'?found.model||'':(b?.models.find(x=>x.id===q.model)?.id||b?.models[0]?.id||''),m=b?.models.find(x=>x.id===model);
 const platform=mode==='auto'?found.platform:m?.platform,guide=platform?TV_GUIDES[platform]:null,apk=apkFor(platform);
 return <div className="tva">
  <header className="tva-top"><a href="https://www.gomzo.co" aria-label="Gomzo home"><img src="/brand/gomzo-wordmark.png" alt="Gomzo" width={150} height={39}/></a></header>
  <main className="tva-main">
   <section className="tva-hero"><span className="tva-eyebrow">GOMZO TV</span><h1>Welcome your guests <em>on the big screen.</em></h1><p>Guest name, stay dates, a Wi-Fi QR code and house rules on the TV, and as the TV’s screensaver.</p></section>
   <section className="tva-card">
    <nav className="tva-tabs" aria-label="How to find your TV"><a href="/tv-app" aria-current={mode==='auto'?'page':undefined}><MonitorSmartphone size={18}/>This device</a><a href="/tv-app?mode=manual" aria-current={mode==='manual'?'page':undefined}><Tv size={18}/>Choose my TV</a></nav>
    {mode==='auto'&&onTv&&<div className="tva-detect ok"><Check size={22}/><div><b>This looks like {found.label}</b><small>We picked the right steps for it. Not right? Use “Choose my TV”.</small></div></div>}
    {mode==='manual'&&!onTv&&!brand&&<div className="tva-detect"><Smartphone size={22}/><div><b>You’re on {found.label}, not a TV</b><small>Open <b>gomzo.co/tv-app</b> on the TV itself and it finds the TV for you, or choose your TV below.</small></div></div>}
    {mode==='manual'&&<form className="tva-pick" method="get" action="/tv-app"><input type="hidden" name="mode" value="manual"/>
     <label>TV brand<select name="brand" defaultValue={brand}><option value="">Choose brand</option>{TV_BRANDS.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
     {b&&<label>Model / type<select name="model" defaultValue={model}>{b.models.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>}
     <button className="tva-btn ghost" type="submit">Show steps</button>
     <script dangerouslySetInnerHTML={{__html:"document.currentScript.parentNode.addEventListener('change',function(e){if(e.target.name==='brand'){var m=this.querySelector('[name=model]');if(m)m.disabled=true}this.submit()})"}}/>
    </form>}
    {guide&&<div className="tva-guide">
     <span className={'tva-badge '+(guide.app?'app':'web')}>{guide.app?'✓ Gomzo TV app works on this TV · needs '+MIN_ANDROID:platform==='unsupported'?'Needs a streaming stick':'Browser only: this TV can’t install Android apps'}</span>
     {guide.app?<div className="tva-download"><a className="tva-btn" href={apk.url} download autoFocus={onTv}><Download size={20}/>{platform==='aosp'?'Download Gomzo TV app (AOSP)':'Download Gomzo TV app'}</a>{!onTv&&<div className="tva-qr"><QRCodeSVG value={apk.url} size={110} level="M"/><small>Or type <b>{apk.short}</b> in the Downloader app on the TV</small></div>}</div>
     :platform==='unsupported'?null:<div className="tva-download"><a className="tva-btn" href={'https://'+SCREEN_URL} autoFocus={onTv}><Tv size={20}/>Open the welcome screen</a><small className="tva-muted">Address for the TV browser: <b>{SCREEN_URL}</b></small></div>}
     <h2>{guide.title}</h2><ol>{guide.steps.map(x=><li key={x}>{x}</li>)}</ol>
     <h2>Screensaver</h2><ul>{guide.screensaver.map(x=><li key={x}>{x}</li>)}</ul>{guide.note&&<p className="tva-muted">{guide.note}</p>}
    </div>}
   </section>
  </main>
  <footer className="tva-foot">Host on Gomzo? Connect the TV from <a href="https://admin.gomzo.co/host?section=tv">your host panel → TV screen</a>.</footer>
 </div>
}
