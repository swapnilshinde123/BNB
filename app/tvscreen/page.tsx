import {cookies,headers} from 'next/headers';
import {QRCodeSVG} from '@/components/stays/qr-client';
import {buildScreen,deviceFromToken,COLOR_SETS} from '@/lib/tv';
import {liteCss,fmtDay,to12,nightsBetween} from '@/lib/tv-lite';
import {privateMetadata} from '@/lib/seo';
export const metadata={...privateMetadata,title:'Welcome | Gomzo TV'};
export const dynamic='force-dynamic';

// The welcome screen as server-rendered HTML that needs no JavaScript (basic AOSP TVs, old WebViews). Refreshes every minute.
export default async function TvScreenLite(){
 const token=(await cookies()).get('gomzo_tv')?.value||'',h=await headers();
 const device=await deviceFromToken(token,new Request('https://www.gomzo.co/tvscreen',{headers:{'user-agent':h.get('user-agent')||''}}));
 const s=device?await buildScreen(device.property_id):null;
 if(!s)return <><meta httpEquiv="refresh" content="0;url=/tv/lite"/><p style={{padding:40}}>Connecting this TV… <a href="/tv/lite">Continue</a></p></>;
 const p=s.property,c=COLOR_SETS.find(x=>x.id===p.colorSet)||COLOR_SETS[0],st=s.stay,guest=st?.guestName?.split(' ')[0],photo=p.photoUrls[0];
 const rules=[...p.houseRules.slice(0,3),...(p.maxGuests?[`Max ${p.maxGuests} guests`]:[]),...(p.quietHours?[`Quiet ${p.quietHours}`]:[])];
 const sub=[p.type,p.tag].filter(Boolean).join(' · ');
 return <>
  <meta httpEquiv="refresh" content="60"/>
  <style dangerouslySetInnerHTML={{__html:liteCss(c.bg)+'#gomzo-splash{display:none!important}'}}/>
  <div className="wrap">
   {photo&&<div className="ph" style={{backgroundImage:`url('${photo}')`}}/>}
   <div className="main"><div className="col">
    <div className="name">{p.name}</div>{sub&&<div className="cap">{sub}</div>}<div className="cap" style={{color:c.accent}}>{p.address}</div>
    <h1 style={{fontSize:Math.max(3,Math.min(4.5,77/Math.max(10,(st?('Welcome, '+(guest||'')+'!'):('Welcome to '+p.name)).length)))+'vw'}}>{st?<>Welcome{guest?', ':''}<span style={{color:c.accent}}>{guest?guest+'!':'!'}</span></>:<>Welcome to <span style={{color:c.accent}}>{p.name}</span></>}</h1>
    <p>{st?.isCheckoutDay?`We hope you loved your stay. Check-out is at ${to12(p.checkOutTime)} today.`:p.tagline||'Make yourself at home.'}</p>
    {st&&<div className="box"><div><div className="cap">Your stay</div><div className="big">{fmtDay(st.checkIn)} → {fmtDay(st.checkOut)}</div><div className="cap">{nightsBetween(st.checkIn,st.checkOut)} night{nightsBetween(st.checkIn,st.checkOut)===1?'':'s'}</div></div><div><div className="cap">Checkout</div><div className="big">{fmtDay(st.checkOut)}, {to12(p.checkOutTime)}</div></div></div>}
    {st?.isCheckoutDay&&p.checkoutSteps.length?<div className="chips">{p.checkoutSteps.slice(0,5).map((x,i)=><span className="chip" key={x}>{i+1}. {x}</span>)}</div>
     :<><div className="chips">{p.amenities.slice(0,5).map(a=><span className="chip" key={a}>{a}</span>)}</div><div>{rules.map(r=><span className="chip" key={r}>{r}</span>)}</div></>}
   </div><div className="side">
    {s.wifi&&<div className="wifi"><div style={{fontSize:'1.8vw',fontWeight:'bold'}}>Connect to Wi-Fi</div><div className="cap">Scan the QR code with your phone</div><div className="qr"><QRCodeSVG value={s.wifi.qr} size={240} level="M"/></div><div className="cap" style={{marginTop:'1.6vw'}}>Network</div><div className="big">{s.wifi.ssid}</div>{s.wifi.password&&<><div className="cap" style={{marginTop:'1vw'}}>Password</div><div className="big">{s.wifi.password}</div></>}</div>}
    <div className="need"><b>Need anything?</b>{p.hostWhatsapp?`WhatsApp ${p.hostName||'your host'} on ${p.hostWhatsapp.replace(/^91(?=\d{10}$)/,'+91 ')}`:`Message ${p.hostName||'your host'} on Gomzo`}</div>
   </div></div>
  </div>
 </>;
}
