import type {Booking} from './booking-feed';
import {describe,inRanges,type Selection} from './dashboard-periods';
// Host dashboard figures across Gomzo and the platforms whose calendars are linked (Airbnb, Booking.com…).
// Platform calendars carry dates but no prices, so booking value counts Gomzo stays only.
export type PlatformStay={id:string;platform:string;property_id:string;check_in:string;check_out:string;cancelled:boolean;company_id?:string};
export const PLATFORM_LOOK:Record<string,{name:string;color:string}>={gomzo:{name:'Gomzo',color:'#2f6b45'},airbnb:{name:'Airbnb',color:'#e8705a'},booking:{name:'Booking.com',color:'#3d6fb8'},vrbo:{name:'Vrbo',color:'#8a63c9'},google:{name:'Google Calendar',color:'#b0a37a'},other:{name:'Other',color:'#8f978b'}};
const ORDER=Object.keys(PLATFORM_LOOK);
// Pay-now checkouts the guest never finished are not bookings: leave them out of every count.
const ABANDONED=new Set(['Payment was not completed within 3 minutes.','Payment was not completed in time.','Guest cancelled before paying.','Online payment could not start.']);
export const countsAsBooking=(b:Booking)=>b.status!=='external'&&!(b.status==='cancelled'&&ABANDONED.has((b.resolution_reason||'').trim()));
export function growth(current:number,previous:number):number|null{return previous?Math.round((current-previous)/previous*100):current?null:0}

export type PlatformRow={key:string;name:string;color:string;total:number;confirmed:number;awaiting:number|null;cancelled:number;rejected:number;value:number|null;share:number};

// "Bookings" means confirmed stays: Gomzo bookings the host confirmed, and platform reservations still on
// that calendar. Requests waiting for approval, cancellations and rejections are counted on their own.
export function dashboardAnalytics(bookings:Booking[],stays:PlatformStay[],sel:Selection){
 const d=describe(sel);
 const own=bookings.filter(countsAsBooking),cur=(x:{check_in:string})=>inRanges(x.check_in,d.ranges),prev=(x:{check_in:string})=>inRanges(x.check_in,d.previous);
 const mine=own.filter(cur),theirs=stays.filter(cur);
 const keys=['gomzo',...ORDER.filter(k=>k!=='gomzo'&&stays.some(s=>s.platform===k)),...[...new Set(stays.map(s=>s.platform))].filter(k=>!ORDER.includes(k))];
 const look=(k:string)=>PLATFORM_LOOK[k]||{name:k,color:PLATFORM_LOOK.other.color};
 const isBooked=(k:string,x:any)=>k==='gomzo'?x.status==='confirmed':!x.cancelled;
 const ofKey=(k:string,list:any[])=>k==='gomzo'?list.filter(x=>'status' in x):list.filter(x=>x.platform===k);
 const newRequests=mine.filter(b=>b.status==='pending').length,paymentPending=mine.filter(b=>b.status==='payment_pending');
 const paymentCheck=paymentPending.filter(b=>(b as any).payment_submitted_at).length;
 const confirmedOwn=mine.filter(b=>b.status==='confirmed'),value=confirmedOwn.reduce((s,b)=>s+b.total,0);
 const rows:PlatformRow[]=keys.map(k=>{
  if(k==='gomzo'){const cancelled=mine.filter(b=>b.status==='cancelled').length,rejected=mine.filter(b=>b.status==='rejected').length;return {key:k,...look(k),total:confirmedOwn.length,confirmed:confirmedOwn.length,awaiting:newRequests+paymentPending.length,cancelled,rejected,value,share:0}}
  const list=theirs.filter(s=>s.platform===k),cancelled=list.filter(s=>s.cancelled).length;
  return {key:k,...look(k),total:list.length-cancelled,confirmed:list.length-cancelled,awaiting:null,cancelled,rejected:0,value:null,share:0};
 });
 const total=rows.reduce((s,r)=>s+r.total,0);rows.forEach(r=>{r.share=total?Math.round(r.total/total*100):0});
 const previousTotal=own.filter(b=>prev(b)&&b.status==='confirmed').length+stays.filter(s=>prev(s)&&!s.cancelled).length,previousValue=own.filter(b=>prev(b)&&b.status==='confirmed').reduce((s,b)=>s+b.total,0);
 const inBucket=(x:{check_in:string},b:{start:string;end:string})=>x.check_in>=b.start&&x.check_in<b.end;
 const bars=d.buckets.map(b=>{const segs=rows.map(r=>({key:r.key,color:r.color,count:ofKey(r.key,r.key==='gomzo'?mine:theirs).filter(x=>isBooked(r.key,x)&&inBucket(x,b)).length}));return {label:b.label,start:b.start,total:segs.reduce((s,x)=>s+x.count,0),segs}});
 const reasons=(list:Booking[])=>Object.entries(list.reduce<Record<string,number>>((all,b)=>{const r=b.resolution_reason?.trim()||'Reason not recorded';all[r]=(all[r]||0)+1;return all},{})).map(([reason,count])=>({reason,count})).sort((a,b)=>b.count-a.count||a.reason.localeCompare(b.reason));
 const gomzo=rows[0],others=rows.slice(1);
 return {
  label:d.label,compare:d.compare,hasPrevious:d.previous.length>0,rows,total,
  confirmed:total,confirmedOwn:gomzo.total,confirmedOthers:others.reduce((s,r)=>s+r.total,0),
  awaiting:gomzo.awaiting||0,newRequests,paymentPending:paymentPending.length-paymentCheck,paymentCheck,
  cancelled:rows.reduce((s,r)=>s+r.cancelled,0),cancelledOwn:gomzo.cancelled,cancelledOthers:others.reduce((s,r)=>s+r.cancelled,0),rejected:gomzo.rejected,
  value,averageValue:confirmedOwn.length?Math.round(value/confirmedOwn.length):0,
  growth:d.previous.length?growth(total,previousTotal):null,valueGrowth:d.previous.length?growth(value,previousValue):null,previousTotal,
  bars,peak:Math.max(1,...bars.map(b=>b.total)),
  cancellationReasons:reasons(mine.filter(b=>b.status==='cancelled')),rejectionReasons:reasons(mine.filter(b=>b.status==='rejected')),
 };
}
