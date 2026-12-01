import {database} from './server';
import type {DateQuote} from './date-pricing';
// First-stay offer: 20% off the nightly subtotal of a guest's first booking. Checked again on the server when the request is sent.
export const OFFER_PERCENT=20;
export async function offerEligible(user:{userId:string;email:string}){
 const r=await database().prepare("SELECT 1 FROM bookings WHERE (user_id=? OR lower(email)=lower(?)) AND source<>'admin' AND status IN ('pending','payment_pending','confirmed') LIMIT 1").bind(user.userId,user.email).first();
 return !r;
}
export function withOffer<T extends DateQuote>(q:T){
 const sub=Math.round(q.subtotal*100),discount=Math.round(sub*OFFER_PERCENT/10000)*100,net=sub-discount,gst=Math.round(net*5/100);
 return {...q,offer:{percent:OFFER_PERCENT,discount:discount/100,original:sub/100},subtotal:net/100,gst:gst/100,total:(net+gst)/100};
}
