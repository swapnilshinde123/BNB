'use client';
import {ArrowRight,ArrowUpRight,CalendarDays,BellRing,ShieldCheck,HousePlus,CheckCircle2,Tv} from 'lucide-react';
import {openHostEnquiry} from './host-enquiry';
import './host-plan.css';
// Host plan inside the app: no monthly or platform fee, ₹100 per Gomzo booking, multiple homes free for 6 months, ₹2 lakh insurance, free unlimited TV units, free calendar sync with every booking platform.
const examples:[string,number][]=[['1 night',3000],['3 nights',7500],['1 week',17500]];
const inr=(n:number)=>'₹'+n.toLocaleString('en-IN');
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
     <li><CheckCircle2 size={18}/>₹2 lakh insurance included*</li>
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

  <section className="hplan-sec">
   <h2>Small booking or big, the fee is ₹100.</h2><p className="muted">No booking in a month? You pay nothing that month.</p>
   <div className="hplan-ex">
    {examples.map(([label,v],i)=><div key={label} className={'hplan-excard'+(i===1?' hot':'')}><small>{label}</small><div className="hr-line"><span>Guest pays</span><b>{inr(v)}</b></div><div className="hr-line fee"><span>Gomzo fee</span><b>− ₹100</b></div><div className="hr-line keep"><span>You keep</span><b>{inr(v-100)}</b></div></div>)}
    <div className="hplan-excard zero"><small>No booking this month</small><b className="zero-big">₹0</b><p>Nothing to pay. No monthly or platform fee.</p></div>
   </div>
  </section>

  <section className="hplan-sec">
   <h2>Everything included.</h2><p className="muted">One simple plan, no add-ons.</p>
   <div className="hplan-grid">
    <div className="hplan-feat"><span className="hplan-badge">6 MONTHS FREE</span><HousePlus size={24}/><h3>Multiple homes</h3><p>List every flat and studio you run under one account.</p></div>
    <div className="hplan-feat"><ShieldCheck size={24}/><h3>₹2 lakh insurance*</h3><p>Your home is covered during Gomzo stays.</p></div>
    <div className="hplan-feat"><CalendarDays size={24}/><h3>Every platform, one calendar</h3><p>Sync bookings from Airbnb, Booking.com, Vrbo, Google Calendar and other sites into one calendar. Free, for every home.</p></div>
    <div className="hplan-feat"><BellRing size={24}/><h3>Alerts, IDs & UPI</h3><p>Phone alerts, verified guest IDs, payment straight to you.</p></div>
    <div className="hplan-feat"><span className="hplan-badge">FREE</span><Tv size={24}/><h3>Gomzo TV app</h3><p>Welcome guests with their name, stay dates, Wi-Fi QR code and house rules on the TV. Free for unlimited TV units.</p></div>
   </div>
  </section>

  <section className="hplan-sec"><div className="hplan-shield-band">
   <svg className="hplan-shield" viewBox="0 0 200 230" aria-hidden="true"><defs><linearGradient id="hpsg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#F4A588"/><stop offset="1" stopColor="#DD643F"/></linearGradient></defs><path d="M100 8 18 38v62c0 58 36 100 82 122 46-22 82-64 82-122V38Z" fill="url(#hpsg)"/><path d="M100 30 38 53v47c0 45 27 78 62 96 35-18 62-51 62-96V53Z" fill="#ffffff1f"/><text x="100" y="118" textAnchor="middle" fill="#fff" fontFamily="Plus Jakarta Sans,sans-serif" fontSize="26" fontWeight="800">₹2,00,000</text><text x="100" y="146" textAnchor="middle" fill="#fff" fontFamily="Plus Jakarta Sans,sans-serif" fontSize="15" fontWeight="700">INSURANCE</text></svg>
   <div><span className="hplan-kick">PEACE OF MIND, INCLUDED</span><h2>Open your home without the worry.</h2><p>If a Gomzo guest damages your home, eligible repairs are covered up to ₹2,00,000 — included in your plan at no extra cost.</p><small>*Insurance is subject to the policy terms shared before you sign up.</small></div>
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
