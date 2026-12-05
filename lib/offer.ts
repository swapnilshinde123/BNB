import {database} from './server';
import type {DateQuote} from './date-pricing';
// First-stay offer: 20% off the nightly subtotal of a guest's first booking. Checked again on the server when the request is sent.
export const OFFER_PERCENT=20;
// A host can set their own first-stay coupon (0 turns it off); homes without a setting use 20%.
export const offerPercentOf=(plan:{firstStayPercent?:number;firstStayEnabled?:boolean})=>plan.firstStayEnabled===false?0:plan.firstStayPercent??OFFER_PERCENT;
export async function offerEligible(user:{userId:string;email:string}){
 const r=await database().prepare("SELECT 1 FROM bookings WHERE (user_id=? OR lower(email)=lower(?)) AND source<>'admin' AND status IN ('pending','payment_pending','confirmed') LIMIT 1").bind(user.userId,user.email).first();
 return !r;
}
export function withOffer<T extends DateQuote>(q:T,percent=OFFER_PERCENT){
 const sub=Math.round(q.subtotal*100),discount=Math.round(sub*percent/10000)*100,net=sub-discount,gst=Math.round(net*5/100);
 return {...q,offer:{percent,discount:discount/100,original:sub/100},subtotal:net/100,gst:gst/100,total:(net+gst)/100};
}

// Per-home coupons (lib/coupons.ts): date offers always apply, the first-stay offer when claimed and the guest qualifies.
import {applyCoupons,couponsOf,validateCoupons,type Coupon} from './coupons';
import {indiaToday} from './date-pricing';
export const homeCoupons=(plan:Parameters<typeof couponsOf>[0])=>couponsOf(plan,indiaToday());
export const checkCoupons=(input:unknown):Coupon[]=>validateCoupons(input);
// Only the coupon the guest applied counts. `claimed` is the older first-stay flag from pages opened before this change.
export async function quoteWithCoupons<T extends DateQuote>(q:T,plan:Parameters<typeof couponsOf>[0],{coupon,claimed,user}:{coupon?:string|null;claimed?:boolean;user:{userId:string;email:string}|null}){
 const coupons=homeCoupons(plan);if(!coupons.length)return q;
 const chosen=coupons.find(c=>c.id===coupon)||(claimed?coupons.find(c=>c.kind==='first'):undefined);if(!chosen)return q;
 const firstStay=chosen.kind==='first'&&(!user||await offerEligible(user));
 return applyCoupons(q,coupons,{coupon:chosen.id,firstStay});
}
