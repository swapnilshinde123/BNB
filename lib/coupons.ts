// Per-home coupons, set by the host in Pricing → Coupons & offers.
//  first    — a guest's first Gomzo booking; the guest claims it from the home's popup.
//  weekend  — Saturday and Sunday nights between the dates; applied automatically.
//  festival — every night between the dates; applied automatically.
// Two date offers may never cover the same night of the same home (the host is told which offer is
// already on those dates). A first-stay offer can run alongside them; on a night where a guest
// qualifies for both, the bigger discount applies. Discounts never stack.

export type CouponKind='first'|'weekend'|'festival';
export type Coupon={id:string;kind:CouponKind;name:string;percent:number;start:string;end:string;enabled:boolean;title?:string;message?:string};
export const KIND_LABEL:Record<CouponKind,string>={first:'First stay',weekend:'Weekend',festival:'Festival / special dates'};
export const MAX_COUPON_PERCENT=50;

const isDate=(v:unknown):v is string=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;
/** YYYY-MM-DD plus n days. */
export const addDays=(d:string,n:number)=>new Date(Date.parse(d+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
export const isWeekendNight=(d:string)=>[0,6].includes(new Date(d+'T00:00:00Z').getUTCDay());
export const shortDate=(d:string)=>new Date(d+'T12:00:00Z').toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});

/** Does this coupon cover this night (ignoring who the guest is)? */
export function covers(c:Coupon,night:string){
 if(!c.enabled||night<c.start||night>c.end)return false;
 return c.kind==='weekend'?isWeekendNight(night):true;
}

/** The nights two coupons would both discount; empty when they can run together. */
export function overlapNights(a:Coupon,b:Coupon,limit=400){
 if(a.id===b.id||!a.enabled||!b.enabled)return [];
 if((a.kind==='first')!==(b.kind==='first'))return [];// first-stay runs alongside date offers
 const from=a.start>b.start?a.start:b.start,to=a.end<b.end?a.end:b.end;const out:string[]=[];
 for(let d=from,i=0;d<=to&&i<limit;d=addDays(d,1),i++)if(covers(a,d)&&covers(b,d))out.push(d);
 return out;
}
/** Every other enabled coupon this one would clash with, and the first clashing nights. */
export function couponConflicts(coupon:Coupon,others:Coupon[]){
 return others.map(o=>({coupon:o,nights:overlapNights(coupon,o)})).filter(x=>x.nights.length);
}
export function conflictMessage(coupon:Coupon,others:Coupon[]){
 const c=couponConflicts(coupon,others)[0];if(!c)return '';
 return `${c.coupon.name} (${c.coupon.percent}% off, ${shortDate(c.coupon.start)} – ${shortDate(c.coupon.end)}) is already on ${shortDate(c.nights[0])}${c.nights.length>1?` and ${c.nights.length-1} more night${c.nights.length>2?'s':''}`:''}. Change the dates or turn that offer off first.`;
}

export function validateCoupons(input:unknown):Coupon[]{
 if(input===undefined)return [];
 if(!Array.isArray(input)||input.length>40)throw Error('Up to 40 coupons are allowed per home.');
 const ids=new Set<string>(),out:Coupon[]=[];
 for(const c of input as Coupon[]){
  if(!c||typeof c.id!=='string'||!/^[a-zA-Z0-9-]{1,64}$/.test(c.id)||ids.has(c.id))throw Error('A coupon is missing its id.');ids.add(c.id);
  if(!['first','weekend','festival'].includes(c.kind))throw Error('Choose a coupon type.');
  const name=typeof c.name==='string'?c.name.trim().replace(/\s+/g,' ').slice(0,60):'';if(name.length<2)throw Error('Give every coupon a name.');
  if(!Number.isInteger(c.percent)||c.percent<1||c.percent>MAX_COUPON_PERCENT)throw Error(`Discount must be a whole number from 1 to ${MAX_COUPON_PERCENT}%.`);
  if(!isDate(c.start)||!isDate(c.end)||c.end<c.start)throw Error(`Check the dates of ${name}: the last night must be on or after the first.`);
  if((Date.parse(c.end)-Date.parse(c.start))/86400000>730)throw Error(`${name} can run for up to 2 years.`);
  const title=typeof c.title==='string'&&c.title.trim()?c.title.trim().slice(0,80):undefined,message=typeof c.message==='string'&&c.message.trim()?c.message.trim().slice(0,220):undefined;
  out.push({id:c.id,kind:c.kind,name,percent:c.percent,start:c.start,end:c.end,enabled:c.enabled!==false,...(title?{title}:{}),...(message?{message}:{})});
 }
 for(let i=0;i<out.length;i++){const msg=conflictMessage(out[i],out.slice(i+1));if(msg)throw Error(`${out[i].name} overlaps: ${msg}`)}
 return out;
}

/** Older homes kept one first-stay coupon in separate fields; turn an explicit one into a coupon. */
export function couponsOf(plan:{coupons?:Coupon[];firstStayPercent?:number;firstStayEnabled?:boolean;firstStayName?:string;firstStayTitle?:string;firstStayMessage?:string},today:string){
 if(Array.isArray(plan.coupons))return plan.coupons;
 if(plan.firstStayPercent===undefined&&plan.firstStayEnabled===undefined)return [];
 const pct=plan.firstStayPercent??20;if(!pct)return [];
 return [{id:'first-stay',kind:'first' as const,name:plan.firstStayName||'First-stay offer',percent:Math.min(MAX_COUPON_PERCENT,pct),start:today,end:addDays(today,365),enabled:plan.firstStayEnabled!==false,...(plan.firstStayTitle?{title:plan.firstStayTitle}:{}),...(plan.firstStayMessage?{message:plan.firstStayMessage}:{})}];
}

/** Offers a guest can see on a home now (enabled and not yet over), soonest-ending first. */
export function liveOffers(coupons:Coupon[],today:string){
 return coupons.filter(c=>c.enabled&&c.end>=today).sort((a,b)=>a.start.localeCompare(b.start)||b.percent-a.percent);
}

/** Words for a home's offer popup. */
export function offerText(c:Coupon){
 const till=shortDate(c.end),from=shortDate(c.start);
 const fill=(s:string)=>s.replaceAll('{percent}',String(c.percent));
 const title=c.title?fill(c.title):c.kind==='first'?`Take ${c.percent}% off your first stay`:c.kind==='weekend'?`${c.percent}% off weekend nights`:`${c.name}: ${c.percent}% off`;
 const message=c.message?fill(c.message):c.kind==='first'?`Claim it and ${c.percent}% comes off the nightly price of your first booking on Gomzo. Valid for stays till ${till}.`:c.kind==='weekend'?`Saturday and Sunday nights from ${from} to ${till} are ${c.percent}% off. Applied automatically when you book.`:`Stay any night from ${from} to ${till} and get ${c.percent}% off. Applied automatically when you book.`;
 return {title,message};
}

type Night={date:string;amount:number};
type Quote={nights:Night[];subtotal:number;gst:number;total:number};
export type AppliedOffer={id:string;kind:CouponKind;name:string;percent:number;nights:number;discount:number};
/**
 * Applies the one coupon the guest chose (by tapping Apply) to the nights it covers. Nothing comes off
 * on its own. The first-stay coupon only when the guest qualifies. GST is worked out again.
 */
export function applyCoupons<T extends Quote>(q:T,coupons:Coupon[],{coupon,firstStay}:{coupon:string|null;firstStay:boolean}){
 const used=new Map<string,AppliedOffer>();let discountPaise=0;
 for(const n of q.nights){
  const best=coupons.filter(c=>c.id===coupon&&covers(c,n.date)&&(c.kind!=='first'||firstStay)).sort((a,b)=>b.percent-a.percent)[0];
  if(!best)continue;
  const d=Math.round(Math.round(n.amount*100)*best.percent/100);discountPaise+=d;
  const u=used.get(best.id)||{id:best.id,kind:best.kind,name:best.name,percent:best.percent,nights:0,discount:0};u.nights++;u.discount+=d/100;used.set(best.id,u);
 }
 if(!discountPaise)return q;
 const sub=Math.round(q.subtotal*100),net=sub-discountPaise,gst=Math.round(net*5/100);
 const items=[...used.values()].map(i=>({...i,discount:Math.round(i.discount*100)/100}));
 return {...q,offer:{percent:Math.max(...items.map(i=>i.percent)),discount:discountPaise/100,original:sub/100,items},subtotal:net/100,gst:gst/100,total:(net+gst)/100};
}
