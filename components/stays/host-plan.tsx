'use client';
import {useEffect,useRef,useState} from 'react';
import {ArrowRight,ArrowUpRight,CalendarDays,BellRing,ShieldCheck,HousePlus,CheckCircle2,Tv,Info,X} from 'lucide-react';
import {openHostEnquiry} from './host-enquiry';
import './host-plan.css';
// Host plan inside the app: no monthly or platform fee, ₹100 per Gomzo booking, multiple homes free for 6 months, ₹2 lakh insurance, free unlimited TV units, free calendar sync with every booking platform.
// Insurance terms in a small pop-up: cover applies only to bookings made through Gomzo.
function InsuranceInfo(){
 const [open,setOpen]=useState(false),box=useRef<HTMLDivElement>(null);
 useEffect(()=>{if(!open)return;const away=(e:PointerEvent)=>{if(box.current&&!box.current.contains(e.target as Node))setOpen(false)};const esc=(e:KeyboardEvent)=>{if(e.key==='Escape')setOpen(false)};document.addEventListener('pointerdown',away);document.addEventListener('keydown',esc);return()=>{document.removeEventListener('pointerdown',away);document.removeEventListener('keydown',esc)}},[open]);
 return <div className="hplan-info" ref={box}>
  <button type="button" className="hplan-info-btn" aria-label="Insurance details" aria-expanded={open} onClick={()=>setOpen(o=>!o)}><Info size={18}/></button>
  {open&&<div className="hplan-info-pop" role="dialog" aria-label="Insurance details">
   <button type="button" className="hplan-info-close" aria-label="Close" onClick={()=>setOpen(false)}><X size={16}/></button>
   <strong>How the ₹2 lakh cover works</strong>
   <ul>
    <li><b>Only Gomzo bookings are covered.</b> Damage is recovered only when the guest booked through Gomzo (gomzo.co or the Gomzo app).</li>
    <li><b>Other platforms are not covered.</b> Stays from Airbnb, Booking.com, Vrbo, direct or offline bookings are not covered, even if they show in your Gomzo calendar.</li>
    <li><b>Up to ₹2 lakh, for 1 year.</b> The cover runs for 1 year and pays up to ₹2 lakh for damage during a Gomzo stay.</li>
    <li><b>Tell us quickly.</b> Report any damage to Gomzo support with photos soon after the guest checks out.</li>
   </ul>
   <small>*Claims are checked case by case and follow the insurer’s terms.</small>
  </div>}
 </div>
}
const examples:[string,number][]=[['1 night',3000],['3 nights',7500],['1 week',17500]];
const inr=(n:number)=>'₹'+n.toLocaleString('en-IN');
// Calendar picture: [first day, length in days, source]. Illustrative only.
const calBands:[number,number,string][]=[[1,3,'airbnb'],[6,2,'gomzo'],[9,4,'booking'],[15,3,'vrbo'],[19,2,'gomzo'],[22,4,'airbnb'],[27,2,'booking']];
const calNames:Record<string,string>={airbnb:'Airbnb',booking:'Booking.com',vrbo:'Vrbo',gomzo:'Gomzo'};
// Sample QR picture: three finder squares plus filler. Not a real code.
const QN=17,qr=Array.from({length:QN*QN},(_,i)=>{const x=i%QN,y=Math.floor(i/QN);const fin=(a:number,b:number)=>{const dx=x-a,dy=y-b;if(dx<0||dy<0||dx>6||dy>6)return null;const r=Math.max(Math.abs(dx-3),Math.abs(dy-3));return r!==2};for(const [a,b] of [[0,0],[QN-7,0],[0,QN-7]]){const f=fin(a,b);if(f!==null)return f}if((x===7||y===7||x===QN-8||y===QN-8)&&(x<8||y<8||(x>QN-9&&y<8)||(y>QN-9&&x<8)))return false;return (x*5+y*11+x*y)%3!==0});
const ribbon=['₹0 monthly fee','₹0 platform fee','₹100 only per Gomzo booking','Unlimited TV units free','Every platform in one calendar','₹2 lakh insurance for 1 year*','6 months multiple homes free'];
function Earnings(){
 const [n,setN]=useState(8),[v,setV]=useState(7500);
 const total=n*v,fee=n*100;
 return <div className="hplan-calc">
  <div className="hplan-calc-in">
   <label><span>Gomzo bookings this month <b>{n}</b></span><input type="range" min="0" max="30" value={n} onChange={e=>setN(+e.target.value)} aria-label="Gomzo bookings this month"/></label>
   <label><span>Average booking value <b>{inr(v)}</b></span><input type="range" min="2000" max="30000" step="500" value={v} onChange={e=>setV(+e.target.value)} aria-label="Average booking value"/></label>
   <p className="muted">Slide to see your month. Only bookings made through Gomzo carry the ₹100 fee.</p>
  </div>
  <div className="hplan-calc-out" aria-live="polite">
   <div><small>Guests pay you</small><b>{inr(total)}</b></div>
   <div><small>Gomzo fee ({n} × ₹100)</small><b className="fee">− {inr(fee)}</b></div>
   <div className="keep"><small>You keep</small><b>{inr(total-fee)}</b></div>
   <div className="bar" aria-hidden="true"><i style={{width:total?Math.max(1.5,fee/total*100)+'%':'0%'}}/></div>
   <small className="bar-note">{total?`Gomzo takes ${(fee/total*100).toFixed(1)}% of your bookings.`:'No bookings, nothing to pay.'}</small>
  </div>
 </div>}
export function HostPlan(){
 const join=()=>openHostEnquiry();
 return <div className="hplan">
  <section className="hplan-hero">
   <div>
    <span className="eyebrow">GOMZO HOST PLAN</span>
    <h1>Pay only when you get a booking.</h1>
    <p className="hplan-lead">No monthly fee. No platform fee. Just <b>₹100</b> when a guest books your home through Gomzo — you keep the rest.</p>
    <ul className="hplan-ticks">
     <li><CheckCircle2 size={18}/>Multiple homes free for your first 6 months</li>
     <li><CheckCircle2 size={18}/>₹2 lakh insurance included for 1 year*</li>
     <li><CheckCircle2 size={18}/>Airbnb, Booking.com, Vrbo and more in one calendar, free</li>
     <li><CheckCircle2 size={18}/>Gomzo TV app free for unlimited TVs</li>
    </ul>
    <div className="hplan-cta"><button type="button" className="primary" onClick={join}>List my home <ArrowRight size={16}/></button><a className="outline" href="/how-it-works">How it works</a></div>
   </div>
   <div className="hplan-night"><div className="hplan-receipt-box">
    <span className="hplan-tag2" aria-hidden="true"><svg viewBox="0 0 120 150"><path d="M60 6v24" stroke="#EFE9DC" strokeWidth="2.5"/><path d="M22 34h76a8 8 0 0 1 8 8v86a8 8 0 0 1-8 8H22a8 8 0 0 1-8-8V42a8 8 0 0 1 8-8Z" fill="#DD643F"/><circle cx="60" cy="48" r="6" fill="#152219"/><text x="60" y="96" textAnchor="middle" fill="#fff" fontFamily="DM Serif Display,Georgia,serif" fontSize="34">₹100</text><text x="60" y="118" textAnchor="middle" fill="#FFE6DC" fontFamily="Plus Jakarta Sans,sans-serif" fontWeight="800" fontSize="10.5" letterSpacing="1">PER BOOKING</text></svg></span>
    <aside className="hplan-receipt" aria-label="Example booking receipt">
     <span className="hplan-stamp">98.7% YOURS</span>
     <h2>Gomzo · Booking receipt</h2><p className="muted">Example · 3 nights</p>
     <div className="hr-line"><span>Guest pays you</span><b>₹7,500</b></div>
     <div className="hr-line"><span>Monthly fee</span><b>₹0</b></div>
     <div className="hr-line"><span>Platform fee</span><b>₹0</b></div>
     <div className="hr-line fee"><span>Gomzo booking fee</span><b>− ₹100</b></div>
     <div className="hr-line keep"><span>You keep</span><b>₹7,400</b></div>
    </aside></div></div>
  </section>

  <div className="hplan-ribbon" aria-hidden="true"><div>{[...ribbon,...ribbon].map((t,i)=><span key={i}>{t}</span>)}</div></div>

  <section className="hplan-sec">
   <h2>Small booking or big, the fee is ₹100.</h2><p className="muted">No booking in a month? You pay nothing that month.</p>
   <div className="hplan-ex">
    {examples.map(([label,v],i)=><div key={label} className={'hplan-excard'+(i===1?' hot':'')}><small>{label}</small><div className="hr-line"><span>Guest pays</span><b>{inr(v)}</b></div><div className="hr-line fee"><span>Gomzo fee</span><b>− ₹100</b></div><div className="hr-line keep"><span>You keep</span><b>{inr(v-100)}</b></div></div>)}
    <div className="hplan-excard zero"><small>No booking this month</small><b className="zero-big">₹0</b><p>Nothing to pay. No monthly or platform fee.</p></div>
   </div>
  </section>

  <section className="hplan-sec">
   <h2>Try your own month.</h2><p className="muted">Move the sliders. The only fee is ₹100 for each booking that comes through Gomzo.</p>
   <Earnings/>
  </section>

  <section className="hplan-sec">
   <h2>Everything included.</h2><p className="muted">One simple plan, no add-ons.</p>
   <div className="hplan-grid">
    <div className="hplan-feat"><span className="hplan-badge">6 MONTHS FREE</span><HousePlus size={24}/><h3>Multiple homes</h3><p>List every flat and studio you run under one account.</p></div>
    <div className="hplan-feat"><ShieldCheck size={24}/><InsuranceInfo/><h3>₹2 lakh insurance*</h3><p>Your home is covered during Gomzo stays, for 1 year.</p></div>
    <div className="hplan-feat"><CalendarDays size={24}/><h3>Every platform, one calendar</h3><p>Sync bookings from Airbnb, Booking.com, Vrbo, Google Calendar and other sites into one calendar. Free, for every home.</p></div>
    <div className="hplan-feat"><BellRing size={24}/><h3>Alerts, IDs & UPI</h3><p>Phone alerts, verified guest IDs, payment straight to you.</p></div>
    <div className="hplan-feat"><span className="hplan-badge">FREE</span><Tv size={24}/><h3>Gomzo TV app</h3><p>Welcome guests with their name, stay dates, Wi-Fi QR code and house rules on the TV. Free for unlimited TV units.</p></div>
   </div>
  </section>

  <section className="hplan-sec"><div className="hplan-duo">
   <div className="hplan-cal">
    <span className="hplan-kick">ONE CALENDAR, FREE</span>
    <h2>Every platform, one view.</h2>
    <p>Add each platform's calendar link once. Airbnb, Booking.com, Vrbo, Google Calendar or any site that shares a calendar link, all in one calendar, so a double booking cannot happen. No charge, for every home.</p>
    <div className="hplan-chips">{['Airbnb','Booking.com','Vrbo','Google Calendar','Other sites'].map(c=><span key={c}>{c}</span>)}</div>
    <div className="hplan-calgrid" role="img" aria-label="Example month calendar with bookings from Airbnb, Booking.com, Vrbo and Gomzo">
     {['M','T','W','T','F','S','S'].map((d,i)=><em key={i}>{d}</em>)}
     {Array.from({length:30},(_,i)=>{const day=i+1,b=calBands.find(([a,l])=>day>=a&&day<a+l);return <span key={day} className={b?'on '+b[2]+(day===b[0]?' first':'')+(day===b[0]+b[1]-1?' last':''):''}>{day}{b&&day===b[0]?<i>{calNames[b[2]]}</i>:null}</span>})}
    </div>
    <small className="hplan-cap">Example only. Your own bookings appear here.</small>
   </div>
   <div className="hplan-tvbox">
    <span className="hplan-kick">GOMZO TV APP</span>
    <h2>Greet every guest on the TV.</h2>
    <p>Guest name, stay dates, Wi-Fi QR code and house rules, on the TV and as its screensaver. Free for unlimited TV units. Sample screen shown; Wi-Fi details here are examples.</p>
    <div className="hplan-tv" role="img" aria-label="Example TV screen showing a welcome, stay dates, Wi-Fi QR code with network and password, and the host's contact">
     <div className="hplan-tv-screen">
      <div className="tv-top"><img src="/brand/gomzo-wordmark.png" alt="" width={90} height={23}/><i/><div><b>Casa Visava</b><small>Wakad, Pune</small></div><div className="tv-clock"><span>☀ 33°</span><div><b>2:45 pm</b><small>Thursday, 10 December</small></div></div></div>
      <div className="tv-welcome"><h3>Welcome!</h3><p>We're so glad you're here. Make yourself at home.</p><div className="tv-stay"><div><small>CHECK-IN</small><b>Mon, 14 Dec</b><span>12:00 PM</span></div><div><small>CHECK-OUT</small><b>Thu, 17 Dec</b><span>10:00 AM</span></div><div><small>STAY</small><b>3 nights</b></div></div></div>
      <div className="tv-wifi"><div className="hplan-qr"><div style={{gridTemplateColumns:`repeat(${QN},1fr)`}}>{qr.map((on,i)=><i key={i} className={on?'on':''}/>)}</div></div><div><small>WI-FI · SCAN TO JOIN</small><span>Network</span><b>Guest_WiFi</b><span>Password</span><code>welcome@123</code></div></div>
      <div className="tv-help">Need anything? <b>Your host</b> · +91 98XXX XXXXX</div>
     </div>
     <span className="hplan-tv-free">FREE<small>unlimited TVs</small></span>
    </div>
    <div className="hplan-tv-stand" aria-hidden="true"/>
   </div>
  </div></section>

  <section className="hplan-sec"><div className="hplan-shield-band">
   <svg className="hplan-shield" viewBox="0 0 200 230" aria-hidden="true"><defs><linearGradient id="hpsg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#F4A588"/><stop offset="1" stopColor="#DD643F"/></linearGradient></defs><path d="M100 8 18 38v62c0 58 36 100 82 122 46-22 82-64 82-122V38Z" fill="url(#hpsg)"/><path d="M100 30 38 53v47c0 45 27 78 62 96 35-18 62-51 62-96V53Z" fill="#ffffff1f"/><text x="100" y="118" textAnchor="middle" fill="#fff" fontFamily="Plus Jakarta Sans,sans-serif" fontSize="26" fontWeight="800">₹2,00,000</text><text x="100" y="146" textAnchor="middle" fill="#fff" fontFamily="Plus Jakarta Sans,sans-serif" fontSize="15" fontWeight="700">INSURANCE</text><text x="100" y="168" textAnchor="middle" fill="#FFE6DC" fontFamily="Plus Jakarta Sans,sans-serif" fontSize="12" fontWeight="700" letterSpacing="1">1 YEAR</text></svg>
   <div><span className="hplan-kick">PEACE OF MIND, INCLUDED</span><h2>Open your home without the worry.</h2><p>If a Gomzo guest damages your home, eligible repairs are covered up to ₹2,00,000 for 1 year — included in your plan at no extra cost.</p><small>*Insurance is subject to the policy terms shared before you sign up.</small></div>
  </div></section>

  <section className="hplan-sec">
   <h2>Start in 3 steps.</h2>
   <ol className="hplan-steps">
    <li><b>Send your details</b><span>Tell us about your homes. Takes a minute.</span></li>
    <li><b>Add your homes</b><span>Photos, price and rules. Already on Airbnb? Paste the link.</span></li>
    <li><b>Accept your first guest</b><span>The guest pays you by UPI. Only then is ₹100 due.</span></li>
   </ol>
  </section>

  <section className="hplan-final"><div><h2>No booking, no payment.</h2><p>Join Gomzo as a founding host in Pune.</p></div><button type="button" className="primary" onClick={join}>List my home <ArrowUpRight size={16}/></button></section>
 </div>}
