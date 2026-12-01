'use client';
import {ArrowRight,ArrowUpRight,CalendarDays,BellRing,ShieldCheck,HousePlus,CheckCircle2} from 'lucide-react';
import {openHostEnquiry} from './host-enquiry';
import './host-plan.css';
// Host plan inside the app: no monthly or platform fee, ₹100 per Gomzo booking, multiple homes free for 6 months, ₹2 lakh insurance.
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
     <li><CheckCircle2 size={18}/>Bookings from every platform in one calendar</li>
    </ul>
    <div className="hplan-cta"><button type="button" className="primary" onClick={join}>List my home <ArrowRight size={16}/></button><a className="outline" href="/how-it-works">How it works</a></div>
   </div>
   <aside className="hplan-receipt" aria-label="Example booking">
    <span className="hplan-tag">₹100<small>per booking</small></span>
    <h2>Booking receipt</h2><p className="muted">Example · 3 nights</p>
    <div className="hr-line"><span>Guest pays you</span><b>₹7,500</b></div>
    <div className="hr-line"><span>Monthly fee</span><b>₹0</b></div>
    <div className="hr-line"><span>Platform fee</span><b>₹0</b></div>
    <div className="hr-line fee"><span>Gomzo booking fee</span><b>− ₹100</b></div>
    <div className="hr-line keep"><span>You keep</span><b>₹7,400</b></div>
   </aside>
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
    <div className="hplan-feat"><CalendarDays size={24}/><h3>Every platform, one calendar</h3><p>Airbnb and other bookings sync here — free to manage.</p></div>
    <div className="hplan-feat"><BellRing size={24}/><h3>Alerts, IDs & UPI</h3><p>Phone alerts, verified guest IDs, payment straight to you.</p></div>
   </div>
  </section>

  <section className="hplan-sec">
   <h2>Start in 3 steps.</h2>
   <ol className="hplan-steps">
    <li><b>Send your details</b><span>Tell us about your homes. Takes a minute.</span></li>
    <li><b>Add your homes</b><span>Photos, price and rules. Already on Airbnb? Paste the link.</span></li>
    <li><b>Accept your first guest</b><span>The guest pays you by UPI. Only then is ₹100 due.</span></li>
   </ol>
  </section>

  <section className="hplan-final"><div><h2>No booking, no payment.</h2><p>Join Gomzo as a founding host in Pune.</p></div><button type="button" className="primary" onClick={join}>List my home <ArrowUpRight size={16}/></button></section>
  <p className="hplan-fine">*Insurance is subject to the policy terms shared before you sign up.</p>
 </div>}
