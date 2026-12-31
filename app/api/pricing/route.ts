import {canManageProperty} from "@/lib/tenancy";
import {isAdmin,json,identity} from '@/lib/server';
import {quoteWithCoupons,homeCoupons,checkCoupons} from '@/lib/offer';
import {findProperty} from '@/lib/property-data';
import {dateQuote,validateRatePlan} from '@/lib/date-pricing';
import {readRatePlan,saveRatePlan} from '@/lib/rate-store';
import {paymentSettingsForProperty} from '@/lib/payments';
import {idReady} from '@/lib/guest-id';
export async function GET(req:Request){
 const q=new URL(req.url).searchParams,admin=q.get('admin')==='1';
 if(admin&&!await isAdmin())return json({error:'Owner access required.'},403);
 const owned=await canManageProperty(q.get('propertyId')||'');if(admin&&!owned)return json({error:"Home not found."},404);const home=await findProperty(q.get('propertyId')||'',owned);if(!home)return json({error:'Home not found.'},404);
 try{if(admin){const stored=await readRatePlan(home.id);return json({...stored,plan:{...stored.plan,coupons:homeCoupons(stored.plan)},base:home.price})}
 // The rate plan, the guest and the payment setup are read together, not one after another.
 const [stored,user,payable]=await Promise.all([readRatePlan(home.id),identity(),paymentSettingsForProperty(home.id).then(x=>!!x,()=>false)]);const start=q.get('start')||'',end=q.get('end')||'';let quote;try{quote=dateQuote(home.price,start,end,stored.plan)}catch{return json({error:'Choose valid check-in and check-out dates.'},400)}if(quote.nights.length>90)return json({error:'Choose up to 90 nights.'},400);quote=await quoteWithCoupons(quote,stored.plan,{coupon:q.get('coupon'),claimed:q.get('offer')==='1',user});return json({...quote,version:stored.version,payable,idRequired:idReady()})}catch{return json({error:'Rates could not be loaded. Please retry.'},503)}
}
export async function PUT(req:Request){
 if(!await isAdmin())return json({error:'Owner access required.'},403);
 if(req.headers.get('origin')!==new URL(req.url).origin)return json({error:'Please save from the host dashboard.'},403);
 let body:any,plan;try{body=await req.json();plan=validateRatePlan(body.plan);plan={...plan,coupons:checkCoupons(body.plan?.coupons)};if(!Number.isInteger(body.version)||body.version<0)throw Error('Reload pricing first.')}catch(e){return json({error:e instanceof Error?e.message:'Invalid pricing.'},400)}
 if(typeof body.propertyId!=='string'||!await canManageProperty(body.propertyId)||!await findProperty(body.propertyId,true))return json({error:'Home not found.'},404);
 try{if(!await saveRatePlan(body.propertyId,plan,body.version))return json({error:'Rates changed in another tab. Reload this property before saving.'},409);return json({plan,version:body.version+1})}catch{return json({error:'Could not save rates. Please retry.'},503)}
}
